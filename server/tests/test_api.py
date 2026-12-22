"""API tests: accounts, isolation between users, streaming a question, files, approvals, limits."""
import json, sqlite3, threading
import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage
from langgraph.checkpoint.memory import InMemorySaver
from api.main import create_app
from api.runner import Approvals
from api.settings import Settings


class MockDB:
    def __init__(self, path):
        self.conn = sqlite3.connect(path, check_same_thread=False)
        self.conn.row_factory = sqlite3.Row
        self.lock = threading.Lock()
        self.conn.executescript("""
        CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE COLLATE NOCASE NOT NULL, pw_hash TEXT NOT NULL, created REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS conversations(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, title TEXT NOT NULL, created REAL NOT NULL, updated REAL NOT NULL, project_id TEXT, pinned INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, name TEXT NOT NULL, system_prompt TEXT NOT NULL DEFAULT '', created REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS user_settings(user_id INTEGER PRIMARY KEY, custom_instructions TEXT NOT NULL DEFAULT '', memory TEXT NOT NULL DEFAULT '');
        CREATE TABLE IF NOT EXISTS usage_logs(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, conv_id TEXT NOT NULL, model TEXT NOT NULL, input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0, created REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS run_metrics(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, conv_id TEXT NOT NULL, model TEXT NOT NULL, iterations INTEGER NOT NULL DEFAULT 0, tool_calls INTEGER NOT NULL DEFAULT 0, tool_errors_json TEXT NOT NULL DEFAULT '{}', stop_reason TEXT NOT NULL DEFAULT 'completed', loop_hit INTEGER NOT NULL DEFAULT 0, input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0, latency_s REAL NOT NULL DEFAULT 0, created REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS tool_idempotency(conv_id TEXT NOT NULL, tool_call_id TEXT NOT NULL, result TEXT NOT NULL, created REAL NOT NULL, PRIMARY KEY(conv_id, tool_call_id));
        CREATE TABLE IF NOT EXISTS files(conv_id TEXT NOT NULL, name TEXT NOT NULL, announced INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(conv_id, name));
        CREATE TABLE IF NOT EXISTS file_blobs(conv_id TEXT NOT NULL, kind TEXT NOT NULL, path TEXT NOT NULL, content BLOB NOT NULL, size INTEGER NOT NULL DEFAULT 0, modified REAL NOT NULL, PRIMARY KEY(conv_id, kind, path));
        CREATE TABLE IF NOT EXISTS artifacts(id TEXT NOT NULL, conv_id TEXT NOT NULL, title TEXT NOT NULL, type TEXT NOT NULL, language TEXT NOT NULL DEFAULT '', content TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, created REAL NOT NULL, PRIMARY KEY(conv_id, id, version));
        CREATE TABLE IF NOT EXISTS chat_messages(conv_id TEXT NOT NULL, item_index INTEGER NOT NULL, kind TEXT NOT NULL, item_key TEXT NOT NULL DEFAULT '', payload_json TEXT NOT NULL, created REAL NOT NULL, PRIMARY KEY(conv_id, item_index));
        CREATE INDEX IF NOT EXISTS chat_messages_conv_idx ON chat_messages(conv_id, item_index);
        """)

    def exec(self, sql, args=()):
        with self.lock:
            cur = self.conn.execute(sql, args)
            self.conn.commit()
            return cur.lastrowid

    def one(self, sql, args=()):
        with self.lock:
            return self.conn.execute(sql, args).fetchone()

    def all(self, sql, args=()):
        with self.lock:
            return self.conn.execute(sql, args).fetchall()


class FakeLLM:
    def __init__(self, script): self.script = list(script)
    def bind_tools(self, tools): return self
    def invoke(self, messages): return self.script.pop(0)


def call(id, name, **args): return AIMessage(content="", tool_calls=[{"name": name, "args": args, "id": id}])


def make(tmp_path, script=(), **kw):
    opts = dict(data_dir=str(tmp_path / "data"), backend="local", allow_local=True, approval_timeout=3)
    opts.update(kw)
    (tmp_path / "data").mkdir(parents=True, exist_ok=True)
    llm = FakeLLM(script)
    return TestClient(create_app(
        Settings(**opts),
        llm_factory=lambda: llm,
        db=MockDB(str(tmp_path / "data" / "app.db")),
        saver=InMemorySaver(),
    ))


def signup(c, name="alice"):
    r = c.post("/api/auth/register", json={"username": name, "password": "password123"})
    assert r.status_code == 200
    return r.json()


def new_conv(c): return c.post("/api/conversations").json()["id"]


def ask(c, cid, text="hi", **body):
    events = []
    with c.stream("POST", f"/api/conversations/{cid}/messages", json={"text": text, **body}) as r:
        assert r.status_code == 200, r.read()
        name = None
        for line in r.iter_lines():
            if line.startswith("event:"): name = line[6:].strip()
            elif line.startswith("data:"): events.append((name, json.loads(line[5:])))
    return events


# ---------- accounts ----------
def test_register_login_logout_me(tmp_path):
    c = make(tmp_path)
    assert c.get("/api/auth/me").status_code == 401
    signup(c)
    assert c.get("/api/auth/me").json()["username"] == "alice"
    c.post("/api/auth/logout")
    assert c.get("/api/auth/me").status_code == 401
    assert c.post("/api/auth/login", json={"username": "ALICE", "password": "password123"}).status_code == 200
    assert c.get("/api/auth/me").status_code == 200


def test_bad_credentials_and_validation(tmp_path):
    c = make(tmp_path); signup(c)
    assert c.post("/api/auth/register", json={"username": "alice", "password": "password123"}).status_code == 409
    assert c.post("/api/auth/register", json={"username": "bob", "password": "short"}).status_code == 422
    assert c.post("/api/auth/login", json={"username": "alice", "password": "wrongpass1"}).status_code == 401


def test_login_throttle(tmp_path):
    c = make(tmp_path); signup(c)
    codes = [c.post("/api/auth/login", json={"username": "alice", "password": "nope-nope-1"}).status_code for _ in range(6)]
    assert codes[:5] == [401] * 5 and codes[5] == 429


def test_registration_can_be_disabled(tmp_path):
    c = make(tmp_path, allow_registration=False)
    assert c.post("/api/auth/register", json={"username": "bob", "password": "password123"}).status_code == 403


def test_passwords_are_not_stored_in_plain_text(tmp_path):
    c = make(tmp_path); signup(c)
    assert "password123" not in c.app.state.db.one("SELECT pw_hash FROM users")["pw_hash"]


# ---------- the main flow ----------
def test_question_streams_tools_answer_and_saves_outputs(tmp_path):
    script = [call("1", "bash", command="mkdir -p outputs && echo hello > outputs/r.txt"), AIMessage("Saved r.txt")]
    c = make(tmp_path, script); signup(c); cid = new_conv(c)
    ev = ask(c, cid, "make a report", approve=False, max_steps=10)
    names = [n for n, _ in ev]
    for needed in ("status", "tool_call", "tool_result", "answer", "files", "done"):
        assert needed in names
    assert names[-1] == "done"
    assert dict(ev)["answer"]["text"] == "Saved r.txt"
    assert "notice" not in names                      # no server paths leak to the browser
    assert [f["path"] for f in c.get(f"/api/conversations/{cid}/files").json()["outputs"]] == ["r.txt"]
    dl = c.get(f"/api/conversations/{cid}/files/outputs/r.txt")
    assert dl.text.strip() == "hello" and "attachment" in dl.headers["content-disposition"]
    hist = c.get(f"/api/conversations/{cid}/messages").json()
    assert [h["kind"] for h in hist] == ["user", "tool", "assistant"] and "hello" not in hist[0]["text"]
    assert c.get("/api/conversations").json()[0]["title"] == "make a report"


def test_memory_resumes_in_same_conversation(tmp_path):
    c = make(tmp_path, [AIMessage("one"), AIMessage("two")]); signup(c); cid = new_conv(c)
    ask(c, cid, "first"); ask(c, cid, "second")
    assert [h["text"] for h in c.get(f"/api/conversations/{cid}/messages").json()] == ["first", "one", "second", "two"]


def test_upload_is_announced_to_model_once_and_name_sanitised(tmp_path):
    c = make(tmp_path, [AIMessage("a"), AIMessage("b")]); signup(c); cid = new_conv(c)
    r = c.post(f"/api/conversations/{cid}/files", files=[("files", ("../evil/data.json", b'{"a":1}'))])
    assert r.json()["saved"] == ["data.json"]
    llm = c.app.state.runner.llm_factory()
    seen = []
    llm.invoke = (lambda orig: lambda msgs: (seen.append(msgs[-1].content), orig(msgs))[1])(llm.invoke)
    ask(c, cid, "what is in it?"); ask(c, cid, "again")
    assert "uploads/data.json" in seen[0] and "uploads/data.json" not in seen[1]
    assert c.get(f"/api/conversations/{cid}/messages").json()[0]["text"] == "what is in it?"


def test_upload_size_limit(tmp_path):
    c = make(tmp_path, max_upload_mb=1); signup(c); cid = new_conv(c)
    r = c.post(f"/api/conversations/{cid}/files", files=[("files", ("big.bin", b"x" * (2 * 1024 * 1024)))])
    assert r.status_code == 413 and c.get(f"/api/conversations/{cid}/files").json()["uploads"] == []


# ---------- isolation ----------
def test_users_cannot_see_each_others_conversations_or_files(tmp_path):
    a = make(tmp_path, [call("1", "bash", command="mkdir -p outputs && echo s > outputs/x.txt"), AIMessage("ok")])
    signup(a, "alice"); cid = new_conv(a); ask(a, cid, "go", approve=False)
    b = TestClient(a.app); signup(b, "bob")
    assert b.get("/api/conversations").json() == []
    for url in (f"/api/conversations/{cid}/messages", f"/api/conversations/{cid}/files",
                f"/api/conversations/{cid}/files/outputs/x.txt"):
        assert b.get(url).status_code == 404
    assert b.post(f"/api/conversations/{cid}/messages", json={"text": "hi"}).status_code == 404
    assert b.delete(f"/api/conversations/{cid}").status_code == 404
    assert a.get(f"/api/conversations/{cid}/files/outputs/x.txt").status_code == 200


def test_path_traversal_blocked_on_download(tmp_path):
    c = make(tmp_path); signup(c); cid = new_conv(c)
    (tmp_path / "data" / "secret.txt").write_text("top secret")
    assert c.get(f"/api/conversations/{cid}/files/outputs/..%2F..%2Fsecret.txt").status_code == 404
    assert c.get(f"/api/conversations/{cid}/files/other/x").status_code == 404


def test_delete_conversation_removes_everything(tmp_path):
    c = make(tmp_path, [call("1", "bash", command="mkdir -p outputs && echo s > outputs/x.txt"), AIMessage("ok")])
    signup(c); cid = new_conv(c); ask(c, cid, "go", approve=False)
    assert len(c.app.state.db.all("SELECT * FROM chat_messages WHERE conv_id=?", (cid,))) > 0
    assert c.delete(f"/api/conversations/{cid}").status_code == 200
    assert c.get("/api/conversations").json() == []
    assert c.app.state.db.all("SELECT * FROM chat_messages WHERE conv_id=?", (cid,)) == []
    assert not (tmp_path / "data" / "outputs" / cid).exists()


# ---------- limits and safety ----------
def test_local_backend_blocked_unless_allowed(tmp_path):
    c = make(tmp_path, allow_local=False); signup(c); cid = new_conv(c)
    ev = ask(c, cid, "hi")
    assert dict(ev)["error"]["message"].startswith("The local sandbox is disabled") and ev[-1][0] == "done"


def test_step_cap_applies_even_when_user_asks_for_unlimited(tmp_path):
    script = [call(str(i), "bash", command="true") for i in range(30)]
    c = make(tmp_path, script, max_steps_cap=3); signup(c); cid = new_conv(c)
    ev = ask(c, cid, "loop", approve=False, max_steps=0)
    assert dict(ev)["answer"]["text"].startswith("Stopped")
    ask_again = c.get(f"/api/conversations/{cid}/messages").json()   # history stays valid after a stop
    assert all(h["kind"] != "tool" or "result" in h for h in ask_again)


def test_missing_api_key_is_reported_not_hung(tmp_path, monkeypatch):
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    from core import config
    monkeypatch.setattr(config, "load_dotenv", lambda *a, **k: None, raising=False)
    (tmp_path / "d").mkdir(parents=True, exist_ok=True)
    c = TestClient(create_app(
        Settings(data_dir=str(tmp_path / "d"), backend="local", allow_local=True),
        db=MockDB(str(tmp_path / "d" / "app.db")),
        saver=InMemorySaver(),
    ))
    signup(c); cid = new_conv(c)
    ev = ask(c, cid, "hi")
    assert "LLM_API_KEY" in dict(ev)["error"]["message"] and ev[-1][0] == "done"


# ---------- approvals ----------
def test_approval_unit_approve_deny_timeout_and_owner():
    ap, cancel, got = Approvals(timeout=2), threading.Event(), {}
    def worker(): got["ok"] = ap.request(1, lambda aid: got.setdefault("aid", aid), cancel)
    t = threading.Thread(target=worker); t.start()
    while "aid" not in got: pass
    assert ap.resolve(got["aid"], 2, True) is False          # another user cannot answer
    assert ap.resolve(got["aid"], 1, True) is True; t.join()
    assert got["ok"] is True
    assert Approvals(timeout=1).request(1, lambda a: None, threading.Event()) is False   # timeout denies
    stop = threading.Event(); stop.set()
    assert Approvals(timeout=5).request(1, lambda a: None, stop) is False                # stop denies


def test_approval_endpoint_unknown_id(tmp_path):
    c = make(tmp_path); signup(c)
    assert c.post("/api/approvals/nope", json={"approve": True}).status_code == 404


def test_end_to_end_approval_denied_blocks_command(tmp_path):
    script = [call("1", "bash", command="mkdir -p outputs && echo hi > outputs/z.txt"), AIMessage("done")]
    c = make(tmp_path, script); signup(c); cid = new_conv(c)
    cookies, stop = dict(c.cookies), threading.Event()

    def clicker():   # a second browser tab clicking Deny while the first stream is open
        other = TestClient(c.app); other.cookies.update(cookies)
        while not stop.is_set():
            for aid in list(c.app.state.runner.approvals.pending):
                other.post(f"/api/approvals/{aid}", json={"approve": False})
            stop.wait(0.1)
    t = threading.Thread(target=clicker, daemon=True); t.start()
    ev = ask(c, cid, "go", approve=True); stop.set()
    assert "approval_request" in [n for n, _ in ev]
    assert dict(ev)["tool_result"]["content"] == "denied by user"
    assert c.get(f"/api/conversations/{cid}/files").json()["outputs"] == []


def test_serves_built_client_next_to_server(tmp_path):
    from pathlib import Path
    if not (Path(__file__).resolve().parent.parent.parent / "client" / "dist" / "index.html").exists():
        pytest.skip("client is not built")
    html = make(tmp_path).get("/")
    assert html.status_code == 200 and 'id="root"' in html.text


def test_status_and_stream_endpoints(tmp_path):
    c = make(tmp_path, [AIMessage("ok")]); signup(c); cid = new_conv(c)
    assert c.get(f"/api/conversations/{cid}/status").json() == {"running": False}
    assert c.get(f"/api/conversations/{cid}/stream").status_code == 404
    ev = ask(c, cid, "hi")
    assert dict(ev)["answer"]["text"] == "ok"
    assert c.get(f"/api/conversations/{cid}/status").json() == {"running": False}


def test_runner_emits_token_deltas_for_streaming_chunks(tmp_path):
    from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
    from langchain_core.messages import AIMessage as LC_AIMessage

    class StreamingFake(GenericFakeChatModel):
        def bind_tools(self, tools, **kwargs):
            return self

    fake = StreamingFake(messages=iter([LC_AIMessage(content="Hello world!")]))
    (tmp_path / "d").mkdir(parents=True, exist_ok=True)
    c = TestClient(create_app(
        Settings(data_dir=str(tmp_path / "d"), backend="local", allow_local=True),
        llm_factory=lambda: fake,
        db=MockDB(str(tmp_path / "d" / "app.db")),
        saver=InMemorySaver(),
    ))
    signup(c); cid = new_conv(c)
    ev = ask(c, cid, "say hi")
    names = [n for n, _ in ev]
    assert "answer_delta" in names
    deltas = "".join(p["text"] for n, p in ev if n == "answer_delta")
    assert deltas == "Hello world!"
    assert dict(ev)["answer"]["text"] == "Hello world!"
    assert dict(ev)["answer"]["streamed"] is True


def test_artifacts_creation_versioning_and_history(tmp_path):
    script = [
        AIMessage(content="", tool_calls=[{"name": "create_artifact", "args": {"id": "chart", "title": "Sales Chart", "type": "html", "content": "<h1>v1</h1>"}, "id": "1"}]),
        AIMessage("Created v1."),
        AIMessage(content="", tool_calls=[{"name": "create_artifact", "args": {"id": "chart", "title": "Sales Chart", "type": "html", "content": "<h1>v2</h1>"}, "id": "2"}]),
        AIMessage("Updated to v2."),
    ]
    c = make(tmp_path, script); signup(c); cid = new_conv(c)
    ev1 = ask(c, cid, "make a chart")
    ev2 = ask(c, cid, "update it")
    art1 = [p for n, p in ev1 if n == "artifact"]
    art2 = [p for n, p in ev2 if n == "artifact"]
    assert len(art1) == 1 and art1[0]["version"] == 1
    assert len(art2) == 1 and art2[0]["version"] == 2
    listed = c.get(f"/api/conversations/{cid}/artifacts").json()
    assert [(a["id"], a["version"], a["content"]) for a in listed] == [
        ("chart", 1, "<h1>v1</h1>"),
        ("chart", 2, "<h1>v2</h1>"),
    ]
    hist = c.get(f"/api/conversations/{cid}/messages").json()
    art_cards = [h for h in hist if h["kind"] == "artifact"]
    assert [a["version"] for a in art_cards] == [1, 2]


def test_session_scoped_approval_allows_subsequent_commands():
    ap, cancel, got = Approvals(timeout=2), threading.Event(), {}
    def worker():
        got["first"] = ap.request(1, lambda aid: got.setdefault("aid", aid), cancel, conv_id="c1")
        got["second"] = ap.request(1, lambda aid: got.setdefault("aid2", aid), cancel, conv_id="c1")
    t = threading.Thread(target=worker); t.start()
    while "aid" not in got: pass
    assert ap.resolve(got["aid"], 1, True, scope="session") is True
    t.join()
    assert got["first"] is True and got["second"] is True and "aid2" not in got


def test_web_fetch_rejects_invalid_scheme():
    from core.web_tools import web_fetch
    assert web_fetch("ftp://example.com").startswith("error:")


def test_projects_and_user_preferences_inject_system_prompt(tmp_path):
    c = make(tmp_path, [AIMessage("ok")]); signup(c)
    assert c.put("/api/user/preferences", json={"custom_instructions": "Be terse", "memory": "Likes Python"}).status_code == 200
    assert c.get("/api/user/preferences").json()["custom_instructions"] == "Be terse"
    proj = c.post("/api/projects", json={"name": "Alpha", "system_prompt": "Project Alpha rules"}).json()
    cid = c.post("/api/conversations", json={"project_id": proj["id"]}).json()["id"]
    seen_sys = []
    llm = c.app.state.runner.llm_factory()
    orig = llm.invoke
    llm.invoke = lambda msgs: (seen_sys.append(msgs[0].content), orig(msgs))[1]
    ask(c, cid, "hello")
    assert "Be terse" in seen_sys[0]
    assert "Likes Python" in seen_sys[0]
    assert "Project Alpha rules" in seen_sys[0]
    assert c.delete(f"/api/projects/{proj['id']}").status_code == 200


def test_multimodal_images_and_conversation_fork(tmp_path):
    c = make(tmp_path, [AIMessage("first reply"), AIMessage("second reply"), AIMessage("branched reply")])
    signup(c); cid = new_conv(c)
    ask(c, cid, "look at this", images=["data:image/png;base64,AAAA"])
    ask(c, cid, "follow up")
    hist = c.get(f"/api/conversations/{cid}/messages").json()
    assert hist[0]["images"] == ["data:image/png;base64,AAAA"]
    forked = c.post(f"/api/conversations/{cid}/fork", json={"up_to_index": 1}).json()
    fhist = c.get(f"/api/conversations/{forked['id']}/messages").json()
    assert [h["text"] for h in fhist] == ["look at this", "first reply"]
    assert c.patch(f"/api/conversations/{forked['id']}", json={"pinned": True, "title": "Pinned Branch"}).status_code == 200
    convs = c.get("/api/conversations").json()
    assert convs[0]["id"] == forked["id"] and convs[0]["pinned"] == 1


def test_model_selection_and_usage_tracking(tmp_path):
    seen_models = []
    def factory(model=None, thinking=False):
        seen_models.append((model, thinking))
        class UsageFake:
            def bind_tools(self, tools): return self
            def invoke(self, messages):
                return AIMessage(content="ok", usage_metadata={"input_tokens": 120, "output_tokens": 30, "total_tokens": 150})
        return UsageFake()

    (tmp_path / "d").mkdir(parents=True, exist_ok=True)
    c = TestClient(create_app(
        Settings(data_dir=str(tmp_path / "d"), backend="local", allow_local=True, available_models=["m1", "m2"]),
        llm_factory=factory,
        db=MockDB(str(tmp_path / "d" / "app.db")),
        saver=InMemorySaver(),
    ))
    signup(c); cid = new_conv(c)
    assert c.get("/api/config").json()["models"] == ["m1", "m2"]
    ev = ask(c, cid, "hi", model="m2", thinking=True)
    assert seen_models == [("m2", True)]
    assert dict(ev)["usage"] == {"model": "m2", "input_tokens": 120, "output_tokens": 30}
    assert c.get("/api/user/usage").json() == {"input_tokens": 120, "output_tokens": 30, "runs": 1}


def test_download_outputs_zip_preserves_paths(tmp_path):
    import io, zipfile
    script = [
        call("1", "write_file", path="outputs/app/src/index.js", content="console.log(1);"),
        call("2", "write_file", path="outputs/app/package.json", content="{}"),
        AIMessage("done"),
    ]
    c = make(tmp_path, script); signup(c); cid = new_conv(c)
    ask(c, cid, "make app", approve=False)
    r = c.get(f"/api/conversations/{cid}/files/outputs.zip")
    assert r.status_code == 200 and r.headers["content-type"] == "application/zip"
    with zipfile.ZipFile(io.BytesIO(r.content)) as zf:
        assert sorted(zf.namelist()) == ["app/package.json", "app/src/index.js"]
        assert zf.read("app/src/index.js") == b"console.log(1);"


def test_file_blobs_survive_ephemeral_disk_wipe_and_delete(tmp_path, monkeypatch):
    import io, shutil, zipfile
    from pathlib import Path
    import api.runner as runner_mod

    class MemSandbox:
        def __init__(self, ws):
            self.ws = Path(ws)
            self.ws.mkdir(parents=True, exist_ok=True)
            self.uploaded_files = []

        def upload(self, local_path):
            p = Path(local_path)
            dest = self.ws / "uploads" / p.name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(p.read_bytes())
            self.uploaded_files.append(p.name)

        def write_file(self, path, content):
            dest = self.ws / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(content.encode())
            return f"wrote {path}"

        def list_files(self, prefix="outputs"):
            root = self.ws / prefix
            if not root.is_dir():
                return {}
            return {
                f"{prefix}/{p.relative_to(root).as_posix()}": p.stat().st_size
                for p in root.rglob("*") if p.is_file()
            }

        def download(self, path, dest_dir):
            src = self.ws / path
            out_dir = Path(dest_dir)
            out_dir.mkdir(parents=True, exist_ok=True)
            out = out_dir / src.name
            out.write_bytes(src.read_bytes())
            return out

        def close(self):
            pass

    sandboxes = []
    monkeypatch.setattr(runner_mod, "make_sandbox", lambda s, cid: (sb := MemSandbox(tmp_path / "sb" / str(len(sandboxes))), sandboxes.append(sb))[0])

    c = make(tmp_path, [
        call("1", "write_file", path="outputs/sub/report.csv", content="col1,col2\n1,2\n"),
        AIMessage("done"),
    ])
    signup(c)
    cid = new_conv(c)

    up = c.post(f"/api/conversations/{cid}/files", files=[("files", ("input.csv", b"a,b\n3,4\n"))])
    assert up.status_code == 200 and up.json()["saved"] == ["input.csv"]

    # Wipe DATA_DIR on disk before running to simulate container restart
    shutil.rmtree(tmp_path / "data" / "uploads", ignore_errors=True)

    ev = ask(c, cid, "process", approve=False)
    assert dict(ev)["answer"]["text"] == "done"
    assert sandboxes[0].uploaded_files == ["input.csv"]
    assert (sandboxes[0].ws / "uploads" / "input.csv").read_bytes() == b"a,b\n3,4\n"

    # Wipe both uploads and outputs from DATA_DIR again; DB must still serve everything
    shutil.rmtree(tmp_path / "data" / "uploads", ignore_errors=True)
    shutil.rmtree(tmp_path / "data" / "outputs", ignore_errors=True)

    listed = c.get(f"/api/conversations/{cid}/files").json()
    assert [f["path"] for f in listed["uploads"]] == ["input.csv"]
    assert [f["path"] for f in listed["outputs"]] == ["sub/report.csv"]

    dl_up = c.get(f"/api/conversations/{cid}/files/uploads/input.csv")
    assert dl_up.status_code == 200 and dl_up.content == b"a,b\n3,4\n"
    assert "attachment" in dl_up.headers["content-disposition"]

    dl_out = c.get(f"/api/conversations/{cid}/files/outputs/sub/report.csv")
    assert dl_out.status_code == 200 and dl_out.text == "col1,col2\n1,2\n"

    dl_zip = c.get(f"/api/conversations/{cid}/files/outputs.zip")
    assert dl_zip.status_code == 200
    with zipfile.ZipFile(io.BytesIO(dl_zip.content)) as zf:
        assert zf.namelist() == ["sub/report.csv"]
        assert zf.read("sub/report.csv") == b"col1,col2\n1,2\n"

    # Deleting conversation removes file_blobs as well
    assert c.delete(f"/api/conversations/{cid}").status_code == 200
    assert c.app.state.db.all("SELECT * FROM file_blobs WHERE conv_id=?", (cid,)) == []


def _patch_mem_sandbox(monkeypatch, tmp_path):
    import api.runner as runner_mod
    from pathlib import Path

    class _MemSB:
        def __init__(self, ws):
            self.ws = Path(ws)
            self.ws.mkdir(parents=True, exist_ok=True)
        def upload(self, p): pass
        def write_file(self, path, content):
            dest = self.ws / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(content.encode())
            return f"wrote {path}"
        def list_files(self, prefix="outputs"): return {}
        def download(self, path, dest_dir): return Path(dest_dir) / path
        def close(self): pass

    monkeypatch.setattr(runner_mod, "make_sandbox", lambda s, cid: _MemSB(tmp_path / "sb" / cid))


def test_history_survives_checkpoint_compaction(tmp_path, monkeypatch):
    _patch_mem_sandbox(monkeypatch, tmp_path)
    monkeypatch.setenv("MAX_CONTEXT_CHARS", "300")
    monkeypatch.setenv("MAX_CONTEXT_TOKENS", "100000")
    script = [
        AIMessage("reply one " + ("a" * 200)),
        AIMessage("reply two " + ("b" * 200)),
        AIMessage("reply three " + ("c" * 200)),
        AIMessage("Summary of earlier turns."),
        AIMessage("reply four final"),
        AIMessage("Summary after turn four."),
        AIMessage("reply five final"),
    ]
    c = make(tmp_path, script)
    signup(c)
    cid = new_conv(c)
    ask(c, cid, "first question " + ("1" * 120), approve=False)
    ask(c, cid, "second question " + ("2" * 120), approve=False)
    ask(c, cid, "third question " + ("3" * 120), approve=False)
    ask(c, cid, "fourth question " + ("4" * 120), approve=False)
    ask(c, cid, "fifth question", approve=False)

    # Checkpoint itself WAS compacted (summary pinned at index 0, first human message removed from LLM context)
    tup = c.app.state.runner.saver.get_tuple({"configurable": {"thread_id": cid}})
    cp_msgs = tup.checkpoint["channel_values"]["messages"]
    assert cp_msgs[0].type == "system" and "[Earlier conversation summary]" in cp_msgs[0].content
    assert sum(1 for m in cp_msgs if m.type == "system" and "[Earlier conversation summary]" in str(m.content)) == 1
    assert not any(m.type == "human" and "first question" in str(m.content) for m in cp_msgs)

    # Yet GET /messages still returns every single user prompt and assistant reply in order
    hist = c.get(f"/api/conversations/{cid}/messages").json()
    users = [h["text"] for h in hist if h["kind"] == "user"]
    assistants = [h["text"] for h in hist if h["kind"] == "assistant"]
    assert len(users) == 5
    assert users[0].startswith("first question")
    assert users[4] == "fifth question"
    assert len(assistants) == 5
    assert assistants[0].startswith("reply one")
    assert assistants[4] == "reply five final"

    # Forking a compacted conversation at an early message still preserves the exact early transcript
    forked = c.post(f"/api/conversations/{cid}/fork", json={"up_to_index": 1}).json()
    fhist = c.get(f"/api/conversations/{forked['id']}/messages").json()
    assert [h["kind"] for h in fhist] == ["user", "assistant"]
    assert fhist[0]["text"].startswith("first question")
    assert fhist[1]["text"].startswith("reply one")


def test_legacy_conversation_notice_and_backfill(tmp_path, monkeypatch):
    from langchain_core.messages import HumanMessage, SystemMessage
    from core.graph import build_graph
    _patch_mem_sandbox(monkeypatch, tmp_path)
    monkeypatch.setenv("MAX_CONTEXT_CHARS", "300")
    monkeypatch.setenv("MAX_CONTEXT_TOKENS", "100000")
    c = make(tmp_path, [
        AIMessage("follow-up reply"),
    ])
    signup(c)
    cid = new_conv(c)
    # Seed a legacy compacted checkpoint with no chat_messages rows
    g = build_graph(c.app.state.runner.llm_factory(), None, c.app.state.runner.saver)
    g.update_state(
        {"configurable": {"thread_id": cid}},
        {
            "messages": [
                SystemMessage("[Earlier conversation summary]\nEarlier turns covered intake.", id="sum-1"),
                HumanMessage("existing prompt", id="h-1"),
                AIMessage("existing answer " + ("x" * 250), id="a-1"),
            ]
        },
    )
    assert c.app.state.db.all("SELECT * FROM chat_messages WHERE conv_id=?", (cid,)) == []
    hist_before = c.get(f"/api/conversations/{cid}/messages").json()
    assert hist_before[0]["kind"] == "notice"
    assert "compacted" in hist_before[0]["text"].lower()
    assert [h["text"] for h in hist_before[1:]] == ["existing prompt", "existing answer " + ("x" * 250)]

    # Next turn backfills the visible legacy items into chat_messages before compaction runs
    ask(c, cid, "new follow-up", approve=False)
    hist_after = c.get(f"/api/conversations/{cid}/messages").json()
    texts = [h["text"] for h in hist_after]
    assert "existing prompt" in texts
    assert "new follow-up" in texts
    assert "follow-up reply" in texts
