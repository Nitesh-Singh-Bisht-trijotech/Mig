"""Tests the loop and sandbox with a scripted fake model (no API key needed)."""
import json
from types import SimpleNamespace as NS
import pytest
from sandboxes import Sandbox
from core.agent import agent_loop, dispatch


class Msg:
    def __init__(self, content=None, calls=()):
        self.content = content
        self.tool_calls = [NS(id=i, function=NS(name=n, arguments=a if isinstance(a, str) else json.dumps(a)))
                           for i, n, a in calls] or None
    def model_dump(self, **kw):
        d = {"role": "assistant", "content": self.content}
        if self.tool_calls:
            d["tool_calls"] = [{"id": c.id, "type": "function",
                                "function": {"name": c.function.name, "arguments": c.function.arguments}}
                               for c in self.tool_calls]
        return d


class FakeClient:
    def __init__(self, script):
        self.script, self.calls = list(script), 0
        self.chat = NS(completions=self)
    def create(self, **kw):
        self.calls += 1
        msg, finish = self.script.pop(0)
        return NS(choices=[NS(message=msg, finish_reason=finish)])


@pytest.fixture
def sb(tmp_path): return Sandbox(tmp_path, backend="local", timeout=3)
quiet = lambda *_: None


def test_full_loop_writes_runs_and_finishes(sb):
    client = FakeClient([
        (Msg(calls=[("1", "write_file", {"path": "hi.py", "content": "print('hello sandbox')"})]), "tool_calls"),
        (Msg(calls=[("2", "bash", {"command": "python3 hi.py"})]), "tool_calls"),
        (Msg("done"), "stop"),
    ])
    reason, msgs = agent_loop(client, sb, "make hello", log=quiet)
    assert reason == "stop" and client.calls == 3
    tool_msgs = [m for m in msgs if m["role"] == "tool"]
    assert "hello sandbox" in tool_msgs[-1]["content"] and tool_msgs[-1]["tool_call_id"] == "2"


def test_bad_json_arguments_are_reported_to_model(sb):
    client = FakeClient([(Msg(calls=[("1", "bash", "{not json")]), "tool_calls"), (Msg("ok"), "stop")])
    _, msgs = agent_loop(client, sb, "x", log=quiet)
    assert "not valid JSON" in [m for m in msgs if m["role"] == "tool"][0]["content"]


def test_path_escape_blocked(sb):
    assert "escapes workspace" in dispatch(sb, "write_file", {"path": "../evil.txt", "content": "x"}, False)


def test_timeout(sb):
    assert "Timed out" in sb.run("sleep 10")


def test_unknown_tool_returned_not_raised(sb):
    assert "unknown tool" in dispatch(sb, "nope", {}, False)


def test_max_turns_stops_runaway_loop(sb):
    loop = [(Msg(calls=[(str(i), "bash", {"command": "true"})]), "tool_calls") for i in range(5)]
    reason, _ = agent_loop(FakeClient(loop), sb, "x", max_turns=3, log=quiet)
    assert reason == "max_turns"


def test_zero_max_turns_means_no_limit(sb):
    script = [(Msg(calls=[(str(i), "bash", {"command": "true"})]), "tool_calls") for i in range(30)] + [(Msg("all done"), "stop")]
    reason, _ = agent_loop(FakeClient(script), sb, "x", max_turns=0, log=quiet)
    assert reason == "stop"


def test_local_backend_refuses_on_windows(tmp_path, monkeypatch):
    import sandboxes.local as sandbox
    monkeypatch.setattr(sandbox, "_is_windows", lambda: True)
    with pytest.raises(RuntimeError, match="daytona"):
        Sandbox(tmp_path, backend="local")


def test_approval_callable_allows_or_denies(sb):
    assert "denied" in dispatch(sb, "bash", {"command": "echo hi"}, lambda cmd: False)
    assert "hi" in dispatch(sb, "bash", {"command": "echo hi"}, lambda cmd: True)
