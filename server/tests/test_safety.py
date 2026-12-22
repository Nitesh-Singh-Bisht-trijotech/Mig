"""Tests for safety controls, retry/backoff, durable compaction, loop detection, and evals."""
import json
from types import SimpleNamespace as NS
import pytest
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from langgraph.checkpoint.memory import InMemorySaver
from core import agent
from api.db import DB, _pg_sql
from api.runner import Runner
from api.settings import Settings
from tests.test_api import MockDB as TestDB
from core.evals import _DryRunLLM, DEFAULT_TASKS, run_eval
from core.graph import build_graph, compact_messages, invoke_with_retry, synthesize_partial_answer
from sandboxes import Sandbox


class _HttpError(Exception):
    def __init__(self, status_code, msg="err"):
        super().__init__(msg)
        self.status_code = status_code


class FakeLLM:
    def __init__(self, script):
        self.script = list(script)
        self.calls = 0

    def bind_tools(self, tools):
        return self

    def invoke(self, messages):
        self.calls += 1
        item = self.script.pop(0)
        if callable(item):
            return item(messages)
        return item


def _tc(id, name, **args):
    return AIMessage(content="", tool_calls=[{"name": name, "args": args, "id": id}])


def test_settings_safety_defaults(monkeypatch):
    for k in ("MAX_STEPS_CAP", "RUN_TIMEOUT_SECONDS", "MAX_RUN_TOKENS", "LOOP_REPEAT_THRESHOLD"):
        monkeypatch.delenv(k, raising=False)
    s = Settings.from_env()
    assert s.max_steps_cap == 25
    assert s.run_timeout_seconds == 300
    assert s.max_run_tokens == 200000
    assert s.loop_repeat_threshold == 3


def test_invoke_with_retry_handles_transient_and_fatal():
    attempts = {"n": 0}
    sleeps = []

    def flaky():
        attempts["n"] += 1
        if attempts["n"] < 3:
            raise _HttpError(429, "rate limit")
        return "ok"

    assert invoke_with_retry(flaky, max_retries=3, base_delay=0.1, sleep_fn=sleeps.append) == "ok"
    assert len(sleeps) == 2

    def fatal():
        raise _HttpError(401, "bad key")

    with pytest.raises(_HttpError):
        invoke_with_retry(fatal, max_retries=3, sleep_fn=sleeps.append)
    assert len(sleeps) == 2  # no retry on 401


def test_durable_compaction_stage1_and_stage2(tmp_path):
    # Stage 1: clearing old verbose ToolMessages brings size under budget without calling LLM
    msgs = [
        HumanMessage("hi", id="m1"),
        _tc("t1", "bash", command="cat big"),
        ToolMessage(content="x" * 1000, tool_call_id="t1", id="m3"),
        AIMessage("step 1", id="m4"),
        HumanMessage("next", id="m5"),
        AIMessage("step 2", id="m6"),
        HumanMessage("last", id="m7"),
    ]
    llm = FakeLLM([AIMessage("should not be called")])
    compacted, ops = compact_messages(msgs, llm, max_chars=700, return_ops=True)
    assert llm.calls == 0
    assert any("[cleared tool output:" in str(m.content) for m in compacted)
    assert len(ops) == 1

    # Stage 2: when still over budget, summarizes via LLM and persists RemoveMessage ops in checkpointer
    sb = Sandbox(tmp_path / "ws", backend="local", timeout=5)
    saver = InMemorySaver()
    scripted = FakeLLM([
        _tc("c1", "write_file", path="a.txt", content="A" * 500),
        AIMessage("wrote a"),
        _tc("c2", "read_file", path="a.txt"),
        AIMessage("Summary of earlier work."),
        AIMessage("final answer"),
    ])
    graph = build_graph(scripted, sb, saver, max_context_chars=250)
    cfg = {"configurable": {"thread_id": "t-compact"}}
    graph.invoke({"messages": [HumanMessage("step 1")]}, cfg)
    graph.invoke({"messages": [HumanMessage("step 2")]}, cfg)
    saved_msgs = graph.get_state(cfg).values["messages"]
    assert saved_msgs[0].type == "system"
    assert "[Earlier conversation summary]" in str(saved_msgs[0].content)

    # Second consecutive compaction must keep the summary pinned at index 0
    scripted.script.extend([
        AIMessage("Updated summary of earlier work."),
        AIMessage("step 3 reply " + ("B" * 200)),
    ])
    graph.invoke({"messages": [HumanMessage("step 3 " + ("C" * 200))]}, cfg)
    saved_msgs_2 = graph.get_state(cfg).values["messages"]
    assert saved_msgs_2[0].type == "system"
    assert "[Earlier conversation summary]" in str(saved_msgs_2[0].content)
    assert sum(1 for m in saved_msgs_2 if m.type == "system" and "[Earlier conversation summary]" in str(m.content)) == 1


def test_runner_loop_detection_and_synthesis(tmp_path):
    db = TestDB(str(tmp_path / "app.db"))
    db.exec("INSERT INTO users(id, username, pw_hash, created) VALUES (1, 'alice', 'x', 0)")
    db.exec("INSERT INTO conversations(id, user_id, title, created, updated) VALUES ('c1', 1, 'New chat', 0, 0)")
    s = Settings(data_dir=str(tmp_path), backend="local", allow_local=True, max_steps_cap=25, loop_repeat_threshold=3)

    # LLM repeats the exact same bash command forever, then synthesizes when asked without tools
    def make_llm(model=None, thinking=False):
        return FakeLLM([
            _tc("1", "bash", command="echo same"),
            _tc("2", "bash", command="echo same"),
            _tc("3", "bash", command="echo same"),
            AIMessage("Synthesized partial answer after loop."),
        ])

    events = []
    saver = InMemorySaver()
    runner = Runner(s, db, saver, make_llm)
    conv = dict(db.one("SELECT * FROM conversations WHERE id='c1'"))
    import threading
    runner._work(conv, 1, "do thing", False, 25, threading.Event(), lambda n, p: events.append((n, p)))

    notices = [p["text"] for n, p in events if n == "notice"]
    answers = [p["text"] for n, p in events if n == "answer"]
    assert any("repeated identical" in t for t in notices)
    assert answers == ["Synthesized partial answer after loop."]


def test_runner_token_budget_and_timeout(tmp_path):
    db = TestDB(str(tmp_path / "app.db"))
    db.exec("INSERT INTO users(id, username, pw_hash, created) VALUES (1, 'alice', 'x', 0)")
    db.exec("INSERT INTO conversations(id, user_id, title, created, updated) VALUES ('c1', 1, 'New chat', 0, 0)")
    s = Settings(data_dir=str(tmp_path), backend="local", allow_local=True, max_run_tokens=100, loop_repeat_threshold=0)

    def make_llm(model=None, thinking=False):
        return FakeLLM([
            AIMessage(content="", tool_calls=[{"name": "bash", "args": {"command": "echo hi"}, "id": "1"}],
                      usage_metadata={"input_tokens": 80, "output_tokens": 40, "total_tokens": 120}),
            AIMessage("Synthesized after token budget."),
        ])

    events = []
    saver = InMemorySaver()
    runner = Runner(s, db, saver, make_llm)
    conv = dict(db.one("SELECT * FROM conversations WHERE id='c1'"))
    import threading
    runner._work(conv, 1, "do thing", False, 25, threading.Event(), lambda n, p: events.append((n, p)))

    notices = [p["text"] for n, p in events if n == "notice"]
    answers = [p["text"] for n, p in events if n == "answer"]
    assert any("token budget exceeded" in t for t in notices)
    assert answers == ["Synthesized after token budget."]


def test_agent_loop_idempotency_and_loop_detection(tmp_path):
    sb = Sandbox(tmp_path, backend="local", timeout=3)
    calls = {"n": 0}
    orig_dispatch = agent.dispatch

    def counting_dispatch(sb_, name, args, approve):
        calls["n"] += 1
        return orig_dispatch(sb_, name, args, approve)

    # Same tool_call_id twice -> only dispatched once; 3 identical results -> loop_detected
    def mk_msg(tc_id, cmd):
        tc = NS(id=tc_id, function=NS(name="bash", arguments=json.dumps({"command": cmd})))
        return NS(
            content=None,
            tool_calls=[tc],
            model_dump=lambda **kw: {
                "role": "assistant",
                "content": None,
                "tool_calls": [{"id": tc_id, "type": "function", "function": {"name": "bash", "arguments": tc.function.arguments}}],
            },
        )

    client = NS(chat=NS(completions=NS(create=lambda **kw: NS(choices=[NS(message=script.pop(0), finish_reason="tool_calls")]))))
    script = [
        mk_msg("dup-id", "echo ok"),
        mk_msg("dup-id", "echo ok"),
        mk_msg("new-id", "echo ok"),
    ]
    agent.dispatch = counting_dispatch
    try:
        reason, _ = agent.agent_loop(client, sb, "test", max_turns=10, loop_threshold=3, log=lambda *_: None)
    finally:
        agent.dispatch = orig_dispatch

    assert reason == "loop_detected"
    assert calls["n"] == 2  # dup-id was deduplicated


def test_evals_dry_run():
    summary = run_eval(DEFAULT_TASKS, _DryRunLLM(), max_steps=10)
    assert summary["tasks"] == 5
    assert summary["pass_rate"] == 1.0
    assert summary["loop_rate"] == 0.0


def test_delegate_task_subagent_isolation(tmp_path):
    sb = Sandbox(tmp_path / "ws", backend="local", timeout=5)
    sb.write_file("secret.txt", "alpha-42")
    seen_tools_count = []

    class InspectLLM:
        def __init__(self, script):
            self.script = list(script)

        def bind_tools(self, tools):
            seen_tools_count.append(len(tools))
            return self

        def invoke(self, messages):
            return self.script.pop(0)

    llm = InspectLLM([
        _tc("parent-1", "delegate_task", task="read secret.txt and report it", max_steps=6),
        _tc("sub-1", "read_file", path="secret.txt"),
        AIMessage("Found alpha-42 in secret.txt."),
        AIMessage("The sub-agent reported alpha-42."),
    ])
    graph = build_graph(llm, sb, InMemorySaver())
    out = graph.invoke({"messages": [HumanMessage("find the secret")]}, {"configurable": {"thread_id": "p1"}})
    assert "alpha-42" in out["messages"][-1].content
    # Parent has 1 more tool (delegate_task) than the child (which has allow_subagents=False)
    assert seen_tools_count[0] == seen_tools_count[1] + 1


def test_graph_idempotency_via_injected_tool_call_id(tmp_path):
    sb = Sandbox(tmp_path / "ws", backend="local", timeout=5)
    store = {}
    llm = FakeLLM([
        _tc("same-id-1", "bash", command="echo hi >> count.txt"),
        AIMessage("done 1"),
        _tc("same-id-1", "bash", command="echo hi >> count.txt"),
        AIMessage("done 2"),
    ])
    graph = build_graph(llm, sb, InMemorySaver(), idempotency_store=store)
    cfg = {"configurable": {"thread_id": "idem"}}
    graph.invoke({"messages": [HumanMessage("run 1")]}, cfg)
    graph.invoke({"messages": [HumanMessage("run 2")]}, cfg)
    assert sb.read_file("count.txt").splitlines() == ["hi"]


def test_api_metrics_endpoint_and_alerts(tmp_path):
    from fastapi.testclient import TestClient
    from api.main import create_app
    s = Settings(data_dir=str(tmp_path), backend="local", allow_local=True)
    db = TestDB(str(tmp_path / "app.db"))
    app = create_app(s, llm_factory=lambda *a, **kw: FakeLLM([AIMessage("ok")]), db=db, saver=InMemorySaver())
    with TestClient(app) as client:
        r = client.post("/api/auth/register", json={"username": "metricsuser", "password": "password123"})
        assert r.status_code == 200
        uid = r.json()["id"]
        m0 = client.get("/api/metrics")
        assert m0.status_code == 200
        assert m0.json()["total_runs"] == 0
        db.exec(
            "INSERT INTO run_metrics(user_id, conv_id, model, iterations, tool_calls, tool_errors_json, "
            "stop_reason, loop_hit, input_tokens, output_tokens, latency_s, created) "
            "VALUES (?, 'c1', 'm', 3, 2, '{\"bash\": 1}', 'loop', 1, 100, 50, 1.5, 1)",
            (uid,),
        )
        m1 = client.get("/api/metrics")
        assert m1.status_code == 200
        data = m1.json()
        assert data["total_runs"] == 1
        assert data["loop_rate"] == 1.0
        assert data["tool_error_rate"] == {"bash": 0.5}
        assert len(data["alerts"]) == 2


def test_qa_ask_synthesizes_on_recursion_limit(tmp_path):
    from core.qa import ask
    sb = Sandbox(tmp_path / "ws", backend="local", timeout=5)
    llm = FakeLLM([
        _tc("1", "bash", command="echo step1"),
        AIMessage("Synthesized CLI answer."),
    ])
    graph = build_graph(llm, sb, InMemorySaver())
    cfg = {"configurable": {"thread_id": "cli-1"}, "recursion_limit": 2}
    ans = ask(graph, cfg, "do work", show=lambda *_: None, llm=llm)
    assert ans == "Synthesized CLI answer."


def test_db_idempotency_store_persists_across_restarts(tmp_path):
    from api.runner import DBIdempotencyStore
    db_path = str(tmp_path / "app.db")
    db1 = TestDB(db_path)
    store1 = DBIdempotencyStore(db1, "conv-1")
    sb = Sandbox(tmp_path / "ws", backend="local", timeout=5)
    graph1 = build_graph(
        FakeLLM([_tc("tc-persist", "bash", command="echo once >> log.txt"), AIMessage("done")]),
        sb,
        InMemorySaver(),
        idempotency_store=store1,
    )
    graph1.invoke({"messages": [HumanMessage("run")]}, {"configurable": {"thread_id": "t1"}})

    # Simulate server restart with new DB & Runner idempotency store
    db2 = TestDB(db_path)
    store2 = DBIdempotencyStore(db2, "conv-1")
    graph2 = build_graph(
        FakeLLM([_tc("tc-persist", "bash", command="echo once >> log.txt"), AIMessage("done 2")]),
        sb,
        InMemorySaver(),
        idempotency_store=store2,
    )
    graph2.invoke({"messages": [HumanMessage("retry")]}, {"configurable": {"thread_id": "t2"}})
    assert sb.read_file("log.txt").splitlines() == ["once"]


def test_proactive_alert_logging_on_loop(tmp_path, caplog):
    import logging
    db = TestDB(str(tmp_path / "app.db"))
    db.exec("INSERT INTO users(id, username, pw_hash, created) VALUES (1, 'bob', 'x', 0)")
    db.exec("INSERT INTO conversations(id, user_id, title, created, updated) VALUES ('c2', 1, 'New chat', 0, 0)")
    s = Settings(data_dir=str(tmp_path), backend="local", allow_local=True, max_steps_cap=25, loop_repeat_threshold=3)

    def make_llm(model=None, thinking=False):
        return FakeLLM([
            _tc("1", "bash", command="echo same"),
            _tc("2", "bash", command="echo same"),
            _tc("3", "bash", command="echo same"),
            AIMessage("Wrapped up."),
        ])

    with caplog.at_level(logging.WARNING, logger="agent.alerts"):
        saver = InMemorySaver()
        runner = Runner(s, db, saver, make_llm)
        conv = dict(db.one("SELECT * FROM conversations WHERE id='c2'"))
        import threading
        runner._work(conv, 1, "do thing", False, 25, threading.Event(), lambda *_: None)

    assert any("Agent run alert:" in rec.message and '"loop_hit": true' in rec.message for rec in caplog.records)


def test_postgres_db_requires_dsn():
    assert _pg_sql("SELECT * FROM users WHERE id=?") == "SELECT * FROM users WHERE id=%s"
    with pytest.raises(ValueError, match="DATABASE_URL"):
        DB("")


def test_compaction_preserves_skill_references():
    ref_body = "---\nsources:\n  - https://example.com\n---\n# CSN Schema\n" + ("S" * 300)
    msgs = [
        HumanMessage("hi", id="r1"),
        _tc("tr", "read_reference", skill="bdc/datasphere-csn-generation", reference="references/csn-object-schemas.md"),
        ToolMessage(content=ref_body, tool_call_id="tr", id="r2"),
        _tc("tb", "bash", command="cat big"),
        ToolMessage(content="x" * 1000, tool_call_id="tb", id="r3"),
        AIMessage("step 1", id="r4"),
        HumanMessage("next", id="r5"),
        AIMessage("step 2", id="r6"),
        HumanMessage("last", id="r7"),
    ]
    llm = FakeLLM([AIMessage("should not be called")])
    compacted, ops = compact_messages(msgs, llm, max_chars=900, return_ops=True)
    assert llm.calls == 0
    assert any("# CSN Schema" in str(m.content) for m in compacted)
    assert len(ops) == 1
    assert ops[0].tool_call_id == "tb"


def test_db_retries_once_on_stale_connection_operational_error():
    import psycopg
    from contextlib import contextmanager

    calls = {"exec": 0, "closed": 0}

    class StaleConn:
        def execute(self, sql, args=()):
            calls["exec"] += 1
            raise psycopg.OperationalError("server closed the connection unexpectedly")

        def close(self):
            calls["closed"] += 1

    class FreshResult:
        def fetchone(self):
            return {"ok": 1}

    class FreshConn:
        def execute(self, sql, args=()):
            calls["exec"] += 1
            return FreshResult()

        def close(self):
            pass

    class FakePool:
        def __init__(self):
            self.conns = [StaleConn(), FreshConn()]

        @contextmanager
        def connection(self):
            yield self.conns.pop(0)

    db = DB.__new__(DB)
    db.pool = FakePool()
    assert db.one("SELECT 1") == {"ok": 1}
    assert calls == {"exec": 2, "closed": 1}
