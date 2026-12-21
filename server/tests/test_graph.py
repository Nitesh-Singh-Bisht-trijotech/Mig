"""Tests the LangGraph QA flow with a scripted fake model (no API key needed)."""
import pytest
from langchain_core.messages import AIMessage
from langgraph.checkpoint.memory import InMemorySaver
from core.graph import build_graph
from core.qa import ask
from sandboxes import Sandbox


class FakeLLM:
    """Replays scripted AIMessages and records what it was shown."""
    def __init__(self, script): self.script, self.seen = list(script), []
    def bind_tools(self, tools): return self
    def invoke(self, messages):
        self.seen.append([getattr(m, "content", "") for m in messages])
        return self.script.pop(0)


def call(id, name, **args): return AIMessage(content="", tool_calls=[{"name": name, "args": args, "id": id}])


@pytest.fixture
def sb(tmp_path): return Sandbox(tmp_path / "ws", backend="local", timeout=5)
quiet = lambda *_: None


def test_upload_copies_file_into_sandbox(sb, tmp_path):
    f = tmp_path / "notes.txt"; f.write_text("hello")
    assert sb.upload(f) == "uploads/notes.txt"
    assert sb.read_file("uploads/notes.txt") == "hello"
    with pytest.raises(FileNotFoundError): sb.upload(tmp_path / "nope.txt")


def test_qa_reads_uploaded_file_through_tools(sb, tmp_path):
    f = tmp_path / "sales.csv"; f.write_text("region,total\nnorth,120\nsouth,95\n")
    path = sb.upload(f)
    llm = FakeLLM([call("1", "bash", command=f"grep north {path}"), AIMessage("North total is 120.")])
    graph = build_graph(llm, sb, InMemorySaver())
    cfg = {"configurable": {"thread_id": "t1"}}
    assert ask(graph, cfg, "What is the north total?", quiet) == "North total is 120."
    assert any("north,120" in str(x) for x in llm.seen[1])  # tool output reached the model


def test_checkpoint_memory_survives_restart_and_is_per_thread(sb, tmp_path):
    cp = InMemorySaver()
    llm1 = FakeLLM([AIMessage("A1")])
    ask(build_graph(llm1, sb, cp), {"configurable": {"thread_id": "A"}}, "first question", quiet)
    llm2 = FakeLLM([AIMessage("A2"), AIMessage("B1")])  # new graph, same checkpointer = resumed memory
    g = build_graph(llm2, sb, cp)
    ask(g, {"configurable": {"thread_id": "A"}}, "follow-up", quiet)
    ask(g, {"configurable": {"thread_id": "B"}}, "other thread", quiet)
    assert "first question" in llm2.seen[0]          # resumed thread A remembers
    assert "first question" not in llm2.seen[1]      # thread B does not


def test_recursion_limit_stops_runaway_tool_loop(sb):
    llm = FakeLLM([call(str(i), "bash", command="true") for i in range(50)])
    graph = build_graph(llm, sb, InMemorySaver())
    out = ask(graph, {"configurable": {"thread_id": "x"}, "recursion_limit": 6}, "loop", quiet)
    assert out.startswith("Stopped")


def _valid_history(graph, cfg):
    msgs = graph.get_state(cfg).values["messages"]
    answered = {m.tool_call_id for m in msgs if m.type == "tool"}
    return all(tc["id"] in answered for m in msgs if m.type == "ai" for tc in (m.tool_calls or []))


def test_thread_still_usable_after_step_limit(sb):
    llm = FakeLLM([call(str(i), "bash", command="true") for i in range(20)] + [AIMessage("recovered")])
    graph = build_graph(llm, sb, InMemorySaver())
    cfg = {"configurable": {"thread_id": "r"}, "recursion_limit": 6}
    assert ask(graph, cfg, "loop", quiet).startswith("Stopped")
    assert _valid_history(graph, cfg)                 # no unanswered tool calls left behind
    llm.script = [AIMessage("recovered")]
    assert ask(graph, {"configurable": {"thread_id": "r"}}, "next question", quiet) == "recovered"


def test_no_limit_lets_a_long_task_finish(sb):
    steps = [call(str(i), "bash", command="true") for i in range(40)] + [AIMessage("finished")]
    graph = build_graph(FakeLLM(steps), sb, InMemorySaver())
    cfg = {"configurable": {"thread_id": "u"}, "recursion_limit": 10**9}   # what MAX_STEPS=0 sets
    assert ask(graph, cfg, "long task", quiet) == "finished"


def test_auto_continues_when_model_asks_permission(sb):
    llm = FakeLLM([
        AIMessage("Would you like me to proceed with the next step?"),
        call("1", "write_file", path="outputs/done.txt", content="ok"),
        AIMessage("All done!")
    ])
    graph = build_graph(llm, sb, InMemorySaver())
    res = ask(graph, {"configurable": {"thread_id": "auto"}}, "build app", quiet)
    assert res == "All done!"
    assert sb.read_file("outputs/done.txt") == "ok"


def test_edit_file_paginated_read_list_dir_and_grep(sb):
    sb.write_file("src/app.py", "line1\nline2\nTARGET_VALUE = 1\nline4\nline5\n")
    assert "2: line2" in sb.read_file("src/app.py", start_line=2, end_line=3)
    assert "edited src/app.py" == sb.edit_file("src/app.py", "TARGET_VALUE = 1", "TARGET_VALUE = 42")
    assert "TARGET_VALUE = 42" in sb.grep("TARGET_VALUE", "src")
    assert "src/app.py" in sb.list_dir("src")


def test_compact_messages_summarizes_long_history():
    from langchain_core.messages import HumanMessage
    from core.graph import compact_messages
    llm = FakeLLM([AIMessage("Summary: user asked 5 questions.")])
    msgs = [HumanMessage(f"question {i} " + ("x" * 200)) for i in range(8)]
    compacted = compact_messages(msgs, llm, max_chars=500)
    assert len(compacted) < len(msgs)
    assert "Earlier conversation summary" in compacted[0].content


def test_compact_clears_old_bulky_tool_call_args_and_reasoning():
    from langchain_core.messages import ToolMessage
    from core.graph import _clear_old_tool_outputs
    big_content = "x" * 1000
    ai = AIMessage(
        id="ai-1",
        content="",
        additional_kwargs={"reasoning_content": "long internal chain of thought"},
        tool_calls=[
            {"id": "tc-1", "name": "write_file", "args": {"path": "work/gen.py", "content": big_content}},
            {"id": "tc-2", "name": "read_file", "args": {"path": "work/a.json"}},
        ],
    )
    tm1 = ToolMessage(id="tm-1", tool_call_id="tc-1", content="wrote 1000 chars")
    tm2 = ToolMessage(id="tm-2", tool_call_id="tc-2", content="y" * 500)
    cleared, updates = _clear_old_tool_outputs([ai, tm1, tm2], [])
    compacted_ai = cleared[0]
    assert "reasoning_content" not in compacted_ai.additional_kwargs
    wf_tc = compacted_ai.tool_calls[0]
    assert wf_tc["id"] == "tc-1" and wf_tc["name"] == "write_file"
    assert wf_tc["args"]["path"] == "work/gen.py"
    assert wf_tc["args"]["content"] == "[compacted: 1000 chars]"
    assert "[cleared tool output:" in cleared[2].content
    assert {u.id for u in updates} == {"ai-1", "tm-2"}


def test_compact_deduplicates_and_caps_preserved_skill_reads():
    from langchain_core.messages import ToolMessage
    from core.graph import _clear_old_tool_outputs
    older = []
    # 4 unique reads + 1 duplicate of s1 (s1 read again later)
    for idx, (s, ref) in enumerate([
        ("bdc/csn", "a.md"),
        ("bw/landscape", "b.md"),
        ("bw/query", "c.md"),
        ("bdc/csn", "a.md"),  # duplicate of idx 0
        ("bw/odp", "d.md"),
    ]):
        tcid = f"tc-{idx}"
        older.append(AIMessage(id=f"ai-{idx}", content="", tool_calls=[
            {"id": tcid, "name": "read_reference", "args": {"skill": s, "reference": ref}},
        ]))
        older.append(ToolMessage(id=f"tm-{idx}", tool_call_id=tcid, content=f"SCHEMA-{idx} " + ("z" * 300)))

    cleared, _ = _clear_old_tool_outputs(older, [])
    tool_msgs = [m for m in cleared if m.type == "tool"]
    # Duplicate at 0 and oldest unique at 1 should be cleared; latest 3 unique (2, 3, 4) stay intact
    assert "cleared older read_reference output" in tool_msgs[0].content
    assert "cleared older read_reference output" in tool_msgs[1].content
    assert tool_msgs[2].content.startswith("SCHEMA-2 ")
    assert tool_msgs[3].content.startswith("SCHEMA-3 ")
    assert tool_msgs[4].content.startswith("SCHEMA-4 ")


def test_skills_compact_index_is_short():
    from core.skills_loader import get_skill_registry
    reg = get_skill_registry()
    assert reg.available
    idx = reg.compact_index()
    # Previously 14,484 chars; shortened index should be well under half
    assert len(idx) < 7000
    assert "bdc/datasphere-csn-generation" in idx


def test_budget_exceeded_uses_uncached_tokens_and_raw_cap():
    from api.runner import _budget_exceeded
    assert _budget_exceeded(uncached_in_tokens=50000, in_tokens=1500000, out_tokens=10000, max_run_tokens=1000000) is None
    msg = _budget_exceeded(uncached_in_tokens=995000, in_tokens=2000000, out_tokens=10000, max_run_tokens=1000000)
    assert msg is not None and "uncached 1005000 > 1000000" in msg
    raw_msg = _budget_exceeded(uncached_in_tokens=50000, in_tokens=4000001, out_tokens=1000, max_run_tokens=1000000)
    assert raw_msg is not None and "raw token safety cap exceeded" in raw_msg
    assert _budget_exceeded(uncached_in_tokens=9999999, in_tokens=9999999, out_tokens=9999999, max_run_tokens=0) is None
