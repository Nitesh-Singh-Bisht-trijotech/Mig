"""FastAPI app: accounts, conversations, file upload/download, and streamed (SSE) question answering."""
import asyncio, io, json, mimetypes, re, shutil, time, uuid, zipfile
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import quote
from fastapi import Body, Depends, FastAPI, File, HTTPException, Request, Response, UploadFile
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from langgraph.checkpoint.postgres import PostgresSaver
from pydantic import BaseModel, Field
from .auth import Throttle, create_session, end_session, hash_password, user_for_token, verify_password
from .db import DB, delete_chat_messages, delete_conv_files, get_file_blob, iter_file_blobs, list_file_blobs, make_pg_pool, save_file_blob
from .runner import Busy, Runner, default_llm_factory
from .settings import Settings
from core.skills_loader import get_skill_registry
from core.tracing import configure_tracing

COOKIE = "session"
BAD_NAME = re.compile(r"[^A-Za-z0-9._() -]")
ROOT = Path(__file__).resolve().parent.parent


class Creds(BaseModel):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=200)


class MessageIn(BaseModel):
    text: str = ""
    approve: bool = True
    max_steps: int = 0
    images: list[str] = Field(default_factory=list, max_length=5)
    model: str | None = None
    thinking: bool = False


class ApprovalIn(BaseModel):
    approve: bool
    scope: str = "once"


class ConvCreateIn(BaseModel):
    project_id: str | None = None


class RenameIn(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=80)
    pinned: bool | None = None
    project_id: str | None = None


class ForkIn(BaseModel):
    up_to_index: int | None = None


class ProjectIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    system_prompt: str = Field(default="", max_length=50000)


class ProjectPatchIn(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    system_prompt: str | None = Field(default=None, max_length=50000)


class PreferencesIn(BaseModel):
    custom_instructions: str = Field(default="", max_length=50000)
    memory: str = Field(default="", max_length=50000)


def _safe_rel_path(path: str) -> str | None:
    """Validate and normalize a relative file path inside uploads/outputs."""
    if not path or "\\" in path or "\x00" in path or path.startswith("/"):
        return None
    parts = path.split("/")
    if any(p in ("", ".", "..") for p in parts):
        return None
    return "/".join(parts)


def create_app(settings=None, llm_factory=None, db=None, saver=None):
    configure_tracing()
    s = settings or Settings.from_env()
    data = Path(s.data_dir)
    data.mkdir(parents=True, exist_ok=True)
    own_db = db is None
    if db is None:
        db = DB(s.database_url)
    pg_pool = None
    if saver is None:
        if not s.database_url:
            raise ValueError("DATABASE_URL is required for PostgreSQL checkpoints.")
        pg_pool = make_pg_pool(s.database_url, prepare_threshold=0)
        saver = PostgresSaver(pg_pool)
        saver.setup()
    runner = Runner(s, db, saver, llm_factory or default_llm_factory())
    throttle = Throttle()

    @asynccontextmanager
    async def lifespan(app):
        async def reaper():
            while True:
                await asyncio.sleep(60)
                await asyncio.to_thread(runner.registry.reap, s.idle_minutes * 60, runner.busy_ids())
        task = asyncio.create_task(reaper())
        yield
        task.cancel()
        runner.stop_all()
        await asyncio.to_thread(runner.registry.close_all)   # delete remote sandboxes on shutdown
        if pg_pool is not None:
            pg_pool.close()
        if own_db and hasattr(db, "close"):
            db.close()

    app = FastAPI(title="TrijoTech SAP BW-to-BDC Migration Agent", lifespan=lifespan)
    app.state.runner, app.state.db, app.state.settings = runner, db, s

    def current_user(request: Request):
        token = request.cookies.get(COOKIE)
        user = user_for_token(db, token) if token else None
        if not user:
            raise HTTPException(401, "Please sign in.")
        return user

    def owned(cid, user):
        row = db.one("SELECT * FROM conversations WHERE id=? AND user_id=?", (cid, user["id"]))
        if not row:
            raise HTTPException(404, "Conversation not found.")
        return dict(row)

    def login_cookie(response, user_id):
        response.set_cookie(COOKIE, create_session(db, user_id), httponly=True, samesite="lax",
                            secure=s.cookie_secure, max_age=14 * 86400, path="/")

    # ---- public ----
    @app.get("/api/config")
    def public_config():
        return {"backend": s.backend, "allow_registration": s.allow_registration,
                "max_steps_cap": s.max_steps_cap, "max_upload_mb": s.max_upload_mb,
                "models": s.available_models,
                "default_model": s.available_models[0] if s.available_models else ""}

    @app.get("/api/health")
    def health():
        return {"ok": True}

    @app.get("/api/skills")
    def list_migration_skills():
        return get_skill_registry().summary_data()

    @app.get("/api/metrics")
    def get_metrics(user=Depends(current_user)):
        import math
        rows = db.all(
            "SELECT iterations, tool_calls, tool_errors_json, loop_hit, input_tokens, output_tokens, latency_s "
            "FROM run_metrics WHERE user_id=? ORDER BY id DESC LIMIT 500",
            (user["id"],),
        )
        total_runs = len(rows)
        if total_runs == 0:
            return {"total_runs": 0, "loop_rate": 0.0, "avg_tokens": 0.0, "p95_latency_s": 0.0,
                    "tool_error_rate": {}, "alerts": []}
        loops = sum(int(r["loop_hit"] or 0) for r in rows)
        loop_rate = round(loops / total_runs, 3)
        avg_tokens = round(sum(int(r["input_tokens"] or 0) + int(r["output_tokens"] or 0) for r in rows) / total_runs, 1)
        latencies = sorted(float(r["latency_s"] or 0.0) for r in rows)
        p95_idx = max(0, math.ceil(0.95 * total_runs) - 1)
        p95_latency_s = round(latencies[p95_idx], 3)
        total_tools = sum(int(r["tool_calls"] or 0) for r in rows)
        err_by_tool = {}
        for r in rows:
            try:
                errs = json.loads(r["tool_errors_json"] or "{}")
                for k, v in errs.items():
                    err_by_tool[k] = err_by_tool.get(k, 0) + int(v)
            except Exception:
                pass
        denom = max(1, total_tools)
        tool_error_rate = {k: round(v / denom, 3) for k, v in err_by_tool.items()}
        alerts = []
        if loop_rate > 0.1:
            alerts.append(f"High loop rate: {loop_rate:.1%} (> 10%)")
        for tname, erate in tool_error_rate.items():
            if erate > 0.2:
                alerts.append(f"High tool error rate for '{tname}': {erate:.1%} (> 20%)")
        return {
            "total_runs": total_runs,
            "loop_rate": loop_rate,
            "avg_tokens": avg_tokens,
            "p95_latency_s": p95_latency_s,
            "tool_error_rate": tool_error_rate,
            "alerts": alerts,
        }

    # ---- accounts ----
    @app.post("/api/auth/register")
    def register(body: Creds, response: Response):
        if not s.allow_registration:
            raise HTTPException(403, "Sign-up is turned off on this server.")
        if db.one("SELECT 1 FROM users WHERE LOWER(username)=LOWER(?)", (body.username,)):
            raise HTTPException(409, "That username is taken.")
        uid = db.exec("INSERT INTO users(username, pw_hash, created) VALUES (?,?,?)",
                      (body.username, hash_password(body.password), time.time()))
        login_cookie(response, uid)
        return {"id": uid, "username": body.username}

    @app.post("/api/auth/login")
    def login(body: Creds, request: Request, response: Response):
        key = f"{request.client.host if request.client else '?'}|{body.username.lower()}"
        if throttle.blocked(key):
            raise HTTPException(429, "Too many attempts. Wait a minute and try again.")
        row = db.one("SELECT * FROM users WHERE LOWER(username)=LOWER(?)", (body.username,))
        if not row or not verify_password(body.password, row["pw_hash"]):
            throttle.fail(key)
            raise HTTPException(401, "Wrong username or password.")
        throttle.clear(key)
        login_cookie(response, row["id"])
        return {"id": row["id"], "username": row["username"]}

    @app.post("/api/auth/logout")
    def logout(request: Request, response: Response):
        token = request.cookies.get(COOKIE)
        if token:
            end_session(db, token)
        response.delete_cookie(COOKIE, path="/")
        return {"ok": True}

    @app.get("/api/auth/me")
    def me(user=Depends(current_user)):
        return user

    @app.get("/api/user/preferences")
    def get_preferences(user=Depends(current_user)):
        row = db.one("SELECT custom_instructions, memory FROM user_settings WHERE user_id=?", (user["id"],))
        return dict(row) if row else {"custom_instructions": "", "memory": ""}

    @app.put("/api/user/preferences")
    def save_preferences(body: PreferencesIn, user=Depends(current_user)):
        db.exec(
            "INSERT INTO user_settings(user_id, custom_instructions, memory) VALUES (?,?,?) "
            "ON CONFLICT(user_id) DO UPDATE SET custom_instructions=excluded.custom_instructions, memory=excluded.memory",
            (user["id"], body.custom_instructions, body.memory),
        )
        return {"ok": True}

    @app.get("/api/user/usage")
    def get_usage(user=Depends(current_user)):
        row = db.one(
            "SELECT COALESCE(SUM(input_tokens), 0) AS input_tokens, "
            "COALESCE(SUM(output_tokens), 0) AS output_tokens, COUNT(*) AS runs "
            "FROM usage_logs WHERE user_id=?",
            (user["id"],),
        )
        return dict(row) if row else {"input_tokens": 0, "output_tokens": 0, "runs": 0}

    # ---- projects ----
    @app.get("/api/projects")
    def list_projects(user=Depends(current_user)):
        rows = db.all("SELECT id, name, system_prompt, created FROM projects WHERE user_id=? ORDER BY created DESC", (user["id"],))
        return [dict(r) for r in rows]

    @app.post("/api/projects")
    def create_project(body: ProjectIn, user=Depends(current_user)):
        pid, now = uuid.uuid4().hex, time.time()
        db.exec("INSERT INTO projects(id, user_id, name, system_prompt, created) VALUES (?,?,?,?,?)",
                (pid, user["id"], body.name.strip(), body.system_prompt, now))
        return {"id": pid, "name": body.name.strip(), "system_prompt": body.system_prompt, "created": now}

    @app.patch("/api/projects/{pid}")
    def update_project(pid: str, body: ProjectPatchIn, user=Depends(current_user)):
        row = db.one("SELECT * FROM projects WHERE id=? AND user_id=?", (pid, user["id"]))
        if not row:
            raise HTTPException(404, "Project not found.")
        name = body.name.strip() if body.name is not None else row["name"]
        sp = body.system_prompt if body.system_prompt is not None else row["system_prompt"]
        db.exec("UPDATE projects SET name=?, system_prompt=? WHERE id=?", (name, sp, pid))
        return {"id": pid, "name": name, "system_prompt": sp, "created": row["created"]}

    @app.delete("/api/projects/{pid}")
    def delete_project(pid: str, user=Depends(current_user)):
        row = db.one("SELECT 1 FROM projects WHERE id=? AND user_id=?", (pid, user["id"]))
        if not row:
            raise HTTPException(404, "Project not found.")
        db.exec("UPDATE conversations SET project_id=NULL WHERE project_id=? AND user_id=?", (pid, user["id"]))
        db.exec("DELETE FROM projects WHERE id=?", (pid,))
        return {"ok": True}

    # ---- conversations ----
    @app.get("/api/conversations")
    def list_convs(user=Depends(current_user)):
        rows = db.all(
            "SELECT id, title, updated, project_id, pinned FROM conversations WHERE user_id=? ORDER BY pinned DESC, updated DESC",
            (user["id"],),
        )
        busy = runner.busy_ids()
        return [{**dict(r), "running": r["id"] in busy} for r in rows]

    @app.post("/api/conversations")
    def new_conv(body: ConvCreateIn | None = Body(default=None), user=Depends(current_user)):
        cid, now = uuid.uuid4().hex, time.time()
        pid = body.project_id if body else None
        if pid is not None and not db.one("SELECT 1 FROM projects WHERE id=? AND user_id=?", (pid, user["id"])):
            raise HTTPException(404, "Project not found.")
        db.exec("INSERT INTO conversations(id, user_id, title, created, updated, project_id, pinned) VALUES (?,?,?,?,?,?,0)",
                (cid, user["id"], "New chat", now, now, pid))
        return {"id": cid, "title": "New chat", "updated": now, "project_id": pid, "pinned": 0}

    @app.patch("/api/conversations/{cid}")
    def rename(cid: str, body: RenameIn, user=Depends(current_user)):
        conv = owned(cid, user)
        title = body.title.strip() if body.title is not None else conv["title"]
        pinned = (1 if body.pinned else 0) if body.pinned is not None else conv.get("pinned", 0)
        pid = body.project_id if "project_id" in body.model_fields_set else conv.get("project_id")
        db.exec("UPDATE conversations SET title=?, pinned=?, project_id=? WHERE id=?", (title, pinned, pid, cid))
        return {"ok": True}

    @app.post("/api/conversations/{cid}/fork")
    def fork_conv(cid: str, body: ForkIn | None = Body(default=None), user=Depends(current_user)):
        conv = owned(cid, user)
        new_cid, now = uuid.uuid4().hex, time.time()
        new_title = f"{conv['title']} (branch)"[:80]
        db.exec(
            "INSERT INTO conversations(id, user_id, title, created, updated, project_id, pinned) VALUES (?,?,?,?,?,?,0)",
            (new_cid, user["id"], new_title, now, now, conv.get("project_id")),
        )
        runner.fork(cid, new_cid, body.up_to_index if body else None)
        return {"id": new_cid, "title": new_title, "updated": now, "project_id": conv.get("project_id"), "pinned": 0}

    @app.delete("/api/conversations/{cid}")
    def delete_conv(cid: str, user=Depends(current_user)):
        owned(cid, user)
        if cid in runner.busy_ids():
            raise HTTPException(409, "Stop the running question first.")
        runner.registry.drop(cid)
        try:
            saver.delete_thread(cid)
        except Exception:
            pass
        for sub in ("uploads", "outputs", "workspaces"):
            shutil.rmtree(data / sub / cid, ignore_errors=True)
        delete_conv_files(db, cid)
        delete_chat_messages(db, cid)
        db.exec("DELETE FROM artifacts WHERE conv_id=?", (cid,))
        db.exec("DELETE FROM conversations WHERE id=?", (cid,))
        return {"ok": True}

    @app.get("/api/conversations/{cid}/messages")
    def history(cid: str, user=Depends(current_user)):
        owned(cid, user)
        return runner.history(cid)

    @app.get("/api/conversations/{cid}/artifacts")
    def list_artifacts(cid: str, user=Depends(current_user)):
        owned(cid, user)
        rows = db.all(
            "SELECT id, title, type, language, content, version, created FROM artifacts WHERE conv_id=? ORDER BY created ASC, version ASC",
            (cid,),
        )
        return [dict(r) for r in rows]

    # ---- files ----
    @app.post("/api/conversations/{cid}/files")
    async def upload(cid: str, files: list[UploadFile] = File(...), user=Depends(current_user)):
        owned(cid, user)
        up_dir = data / "uploads" / cid
        up_dir.mkdir(parents=True, exist_ok=True)
        limit, saved = s.max_upload_mb * 1024 * 1024, []
        for f in files:
            name = BAD_NAME.sub("_", Path(f.filename or "").name).strip(". ") or "upload"
            buf, size = bytearray(), 0
            while chunk := await f.read(1024 * 1024):
                size += len(chunk)
                if size > limit:
                    raise HTTPException(413, f"{name} is larger than {s.max_upload_mb} MB.")
                buf.extend(chunk)
            content = bytes(buf)
            (up_dir / name).write_bytes(content)
            save_file_blob(db, cid, "uploads", name, content)
            db.exec(
                "INSERT INTO files(conv_id, name, announced) VALUES (?,?,0) "
                "ON CONFLICT(conv_id, name) DO UPDATE SET announced=0",
                (cid, name),
            )
            runner.registry.forget_upload(cid, name)
            saved.append(name)
        return {"saved": saved}

    @app.get("/api/conversations/{cid}/files")
    def files(cid: str, user=Depends(current_user)):
        owned(cid, user)
        return {"uploads": list_file_blobs(db, cid, "uploads"), "outputs": list_file_blobs(db, cid, "outputs")}

    @app.get("/api/conversations/{cid}/files/{kind}.zip")
    def download_zip(cid: str, kind: str, user=Depends(current_user)):
        owned(cid, user)
        if kind not in ("uploads", "outputs"):
            raise HTTPException(404, "Not found.")
        blobs = iter_file_blobs(db, cid, kind)
        if not blobs:
            raise HTTPException(404, "No files found.")
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for rel_path, content in blobs:
                zf.writestr(rel_path, content)
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/zip",
            headers={
                "Content-Disposition": f'attachment; filename="{kind}-{cid[:8]}.zip"',
                "X-Content-Type-Options": "nosniff",
            },
        )

    @app.get("/api/conversations/{cid}/files/{kind}/{path:path}")
    def download(cid: str, kind: str, path: str, user=Depends(current_user)):
        owned(cid, user)
        if kind not in ("uploads", "outputs"):
            raise HTTPException(404, "Not found.")
        clean_path = _safe_rel_path(path)
        if clean_path is None:
            raise HTTPException(404, "File not found.")
        content = get_file_blob(db, cid, kind, clean_path)
        if content is None:
            raise HTTPException(404, "File not found.")
        filename = clean_path.rsplit("/", 1)[-1].replace('"', "_").replace("\r", "").replace("\n", "")
        ascii_name = filename.encode("ascii", "replace").decode("ascii")
        cd = f'attachment; filename="{ascii_name}"'
        if ascii_name != filename:
            cd += f"; filename*=UTF-8''{quote(filename)}"
        media_type = mimetypes.guess_type(filename)[0] or "application/octet-stream"
        # attachment + nosniff: generated HTML/SVG is downloaded, never rendered on this origin
        return Response(
            content=content,
            media_type=media_type,
            headers={"Content-Disposition": cd, "X-Content-Type-Options": "nosniff"},
        )

    # ---- asking questions (Server-Sent Events) ----
    async def _sse_response(cid: str, loop, queue, initial_events=()):
        async def stream():
            try:
                for name, payload in initial_events:
                    yield f"event: {name}\ndata: {json.dumps(payload)}\n\n"
                    if name == "done":
                        return
                while True:
                    try:
                        name, payload = await asyncio.wait_for(queue.get(), 15)
                    except asyncio.TimeoutError:
                        yield ": ping\n\n"      # keeps proxies from closing a quiet connection
                        continue
                    yield f"event: {name}\ndata: {json.dumps(payload)}\n\n"
                    if name == "done":
                        break
            finally:
                runner.unsubscribe(cid, loop, queue)

        return StreamingResponse(stream(), media_type="text/event-stream",
                                 headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})

    @app.post("/api/conversations/{cid}/messages")
    async def send(cid: str, body: MessageIn, user=Depends(current_user)):
        conv = owned(cid, user)
        text = body.text.strip()
        if not text and not body.images:
            raise HTTPException(422, "Message text or image is required.")
        if not text:
            text = "Analyze the attached image(s)."
        ms = body.max_steps
        if s.max_steps_cap > 0 and (ms <= 0 or ms > s.max_steps_cap):
            ms = s.max_steps_cap
        loop, queue = asyncio.get_running_loop(), asyncio.Queue()
        try:
            runner.start(conv, user["id"], text, body.approve, ms, loop, queue,
                         images=body.images, model=body.model, thinking=body.thinking)
        except Busy as e:
            raise HTTPException(e.status, str(e))
        return await _sse_response(cid, loop, queue)

    @app.get("/api/conversations/{cid}/status")
    def conv_status(cid: str, user=Depends(current_user)):
        owned(cid, user)
        return {"running": runner.is_running(cid, user["id"])}

    @app.get("/api/conversations/{cid}/stream")
    async def attach_stream(cid: str, user=Depends(current_user)):
        owned(cid, user)
        loop, queue = asyncio.get_running_loop(), asyncio.Queue()
        past = runner.subscribe(cid, user["id"], loop, queue)
        if past is None:
            raise HTTPException(404, "No active run for this conversation.")
        return await _sse_response(cid, loop, queue)

    @app.post("/api/conversations/{cid}/stop")
    def stop(cid: str, user=Depends(current_user)):
        owned(cid, user)
        return {"stopped": runner.stop(cid, user["id"])}

    @app.post("/api/approvals/{aid}")
    def approve(aid: str, body: ApprovalIn, user=Depends(current_user)):
        if not runner.approvals.resolve(aid, user["id"], body.approve, scope=body.scope):
            raise HTTPException(404, "That request is no longer waiting.")
        return {"ok": True}

    dist = ROOT.parent / "client" / "dist"
    if dist.is_dir():
        app.mount("/", StaticFiles(directory=str(dist), html=True), name="web")
    return app
