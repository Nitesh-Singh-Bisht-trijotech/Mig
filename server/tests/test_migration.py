"""Tests for the specialized SAP BW-to-BDC migration skills, specialists, prompt, API, and eval loader."""
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage, HumanMessage
from langgraph.checkpoint.memory import InMemorySaver

from api.main import create_app
from api.settings import Settings
from core.evals import load_migration_eval_tasks
from core.graph import build_graph, make_tools, sanitize_messages, synthesize_partial_answer
from core.prompt import load_system_prompt
from core.skills_loader import SkillRegistry, get_skill_registry
from tests.test_api import MockDB


class _TempWorkspaceSandbox:
    """Minimal workspace sandbox double for cross-platform unit tests (no bash required)."""

    def __init__(self, root: Path):
        self.workspace = root.resolve()
        self.workspace.mkdir(parents=True, exist_ok=True)
        self.backend = "local"

    def _safe(self, rel: str) -> Path:
        p = (self.workspace / rel).resolve()
        if p != self.workspace and self.workspace not in p.parents:
            raise PermissionError(f"path escapes workspace: {rel}")
        return p

    def run(self, command: str) -> str:
        return f"exit_code=0\n--- stdout ---\n{command}\n--- stderr ---\n"

    def write_file(self, path: str, content: str) -> str:
        p = self._safe(path)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(content, encoding="utf-8")
        return f"wrote {len(content)} chars to {path}"

    def read_file(self, path: str, start_line=None, end_line=None) -> str:
        p = self._safe(path)
        if not p.is_file():
            return f"error: {path} not found"
        return p.read_text(encoding="utf-8")

    def edit_file(self, path: str, target: str, replacement: str) -> str:
        p = self._safe(path)
        txt = p.read_text(encoding="utf-8")
        if target not in txt:
            return f"error: target not found"
        p.write_text(txt.replace(target, replacement, 1), encoding="utf-8")
        return f"edited {path}"

    def list_dir(self, path: str = ".") -> str:
        root = self._safe(path)
        return "\n".join(p.name for p in sorted(root.iterdir())) or "(empty directory)"

    def grep(self, pattern: str, path: str = ".") -> str:
        return ""

    def list_files(self, path: str = "outputs") -> dict:
        return {}


class _ScriptedLLM:
    def __init__(self, script):
        self.script = list(script)
        self.seen_messages = []
        self.bound_tool_counts = []

    def bind_tools(self, tools):
        self.bound_tool_counts.append(len(tools))
        return self

    def invoke(self, messages):
        self.seen_messages.append(messages)
        return self.script.pop(0)


def _tc(tc_id: str, name: str, **args):
    return AIMessage(content="", tool_calls=[{"id": tc_id, "name": name, "args": args}])


def test_skill_registry_loads_all_domains_and_references():
    reg = SkillRegistry()
    assert reg.available
    domains = {s.domain for s in reg.skills}
    assert domains == {"bw", "bdc", "bw_bdc_migration"}
    assert len(reg.skills) >= 20

    for skill in reg.skills:
        content = reg.read_skill(skill.rel_path)
        assert not content.startswith("error:")
        for ref in skill.references:
            ref_text = reg.read_reference(skill.rel_path, ref)
            assert not ref_text.startswith("error:"), f"Missing reference {ref} in {skill.rel_path}"


def test_skill_registry_blocks_traversal_and_searches_sap_notes():
    reg = get_skill_registry()
    bad = reg.read_reference("bw_bdc_migration/route-selection", "../../config.py")
    assert bad.startswith("error:")

    hits = reg.search_skills("3117800")
    assert "3117800" in hits
    assert "bw-bridge" in hits.lower() or "bw_bridge" in hits.lower() or "bdc/" in hits.lower()


def test_system_prompt_contains_migration_guardrails_and_skills_index():
    prompt = load_system_prompt()
    assert "SAP BW to SAP Business Data Cloud (BDC) Migration Architect" in prompt
    assert "bw_bdc_migration/migration-intake" in prompt
    assert "bw_bdc_migration/route-selection" in prompt
    assert "bdc/datasphere-csn-generation" in prompt
    assert "outputs/local_tables/" in prompt
    assert "outputs/views/" in prompt
    assert "outputs/analytic_models/" in prompt
    assert "outputs/abap_extractors/" in prompt
    assert "outputs/00_lineage_map.json" in prompt
    assert "work/build_lineage.py" in prompt
    assert "cross-reference integrity check" in prompt
    gate_idx = prompt.index("Mandatory Completeness Gate")
    lineage_idx = prompt.index("Mandatory Full End-to-End Lineage Graph")
    gen_idx = prompt.index("Lineage-Driven CSN Generation")
    assert gate_idx < lineage_idx < gen_idx
    assert "bw_bdc_migration/bw-bridge-conversion" not in prompt
    assert "BW Bridge is excluded" in prompt
    assert "never executes, transports, or approves a production migration" in prompt
    assert "BW/4HANA" in prompt


def test_datasphere_csn_generation_skill_and_intake_handoff():
    reg = SkillRegistry()
    csn_skill = reg.read_skill("bdc/datasphere-csn-generation")
    assert "csn-object-schemas.md" in csn_skill
    assert "bw-to-csn-mapping-rules.md" in csn_skill
    assert "lineage-and-impact-analysis.md" in csn_skill
    assert "outputs/00_lineage_map.json" in csn_skill
    assert "outputs/abap_extractors/" in csn_skill
    assert "work/build_lineage.py" in csn_skill
    assert "Completeness Gate" in csn_skill
    assert "Lineage Integrity Check" in csn_skill
    assert csn_skill.index("Completeness Gate") < csn_skill.index("Full End-to-End Lineage Graph") < csn_skill.index("Lineage-Driven CSN Generation")
    schemas = reg.read_reference("bdc/datasphere-csn-generation", "references/csn-object-schemas.md")
    assert "csnInteropEffective" in schemas
    assert "outputs/remote_tables/" in schemas
    assert "outputs/dimensions/" in schemas
    assert "outputs/analytic_models/" in schemas
    assert "...[truncated]" not in schemas
    lineage_ref = reg.read_reference("bdc/datasphere-csn-generation", "references/lineage-and-impact-analysis.md")
    for required_key in ("\"schema_version\": \"1.1\"", "name_registry", "topological_tiers", "unresolved_refs", "cycles", "orphan_candidates", "duplicate_candidates"):
        assert required_key in lineage_ref
    from core.graph import SPECIALIST_PROMPTS
    assert "00_lineage_map.json" in SPECIALIST_PROMPTS["bdc"]
    assert "completeness gate" in SPECIALIST_PROMPTS["bdc"].lower()
    intake = reg.read_skill("bw_bdc_migration/migration-intake")
    assert "bdc/datasphere-csn-generation" in intake


def test_specialist_delegation_preserves_tool_isolation(tmp_path):
    sb = _TempWorkspaceSandbox(tmp_path / "ws")
    llm = _ScriptedLLM([
        _tc("p1", "delegate_task", task="Check BW 7.5 lift floor", specialist="bw", max_steps=6),
        _tc("s1", "read_skill", skill="bw/bw-product-landscape"),
        AIMessage("Verified: BW 7.5 SPS 24 on HANA is the lift floor."),
        AIMessage("Based on the BW Specialist, BW 7.5 SPS 24 on HANA is required."),
    ])
    graph = build_graph(llm, sb, InMemorySaver())
    out = graph.invoke({"messages": [HumanMessage("Can we lift BW 7.5?")]}, {"configurable": {"thread_id": "mig-1"}})
    assert "SPS 24" in out["messages"][-1].content
    # Parent has 1 more tool (delegate_task) than child (allow_subagents=False)
    assert llm.bound_tool_counts[0] == llm.bound_tool_counts[1] + 1
    # Specialist subagent receives the SAP BW Specialist system prompt
    child_sys = str(llm.seen_messages[1][0].content)
    assert "SAP BW Specialist" in child_sys


def test_make_tools_includes_skill_tools(tmp_path):
    sb = _TempWorkspaceSandbox(tmp_path / "ws")
    tools = {t.name: t for t in make_tools(sb)}
    for expected in ("list_skills", "read_skill", "read_reference", "search_skills"):
        assert expected in tools
    res = tools["read_skill"].invoke({"skill": "bw_bdc_migration/migration-intake"})
    assert "Migration Intake" in res
    assert "intake-questionnaire.md" in res


def test_api_skills_endpoint(tmp_path):
    (tmp_path / "data").mkdir(parents=True, exist_ok=True)
    app = create_app(
        Settings(data_dir=str(tmp_path / "data"), backend="local", allow_local=True),
        llm_factory=lambda: _ScriptedLLM([]),
        db=MockDB(str(tmp_path / "data" / "app.db")),
        saver=InMemorySaver(),
    )
    client = TestClient(app)
    resp = client.get("/api/skills")
    assert resp.status_code == 200
    data = resp.json()
    assert data["available"] is True
    assert data["total_skills"] >= 20
    assert [d["id"] for d in data["domains"]] == ["bw", "bdc", "bw_bdc_migration"]


def test_migration_eval_tasks_loaded_from_questions_md():
    tasks = load_migration_eval_tasks()
    assert len(tasks) == 16
    assert tasks[0]["id"] == "mig-01"
    assert "BDC" in tasks[0]["prompt"]
    assert any("3117800" in t["criteria"] for t in tasks)


def test_synthesize_partial_answer_falls_back_to_plain_transcript():
    from langchain_core.messages import ToolMessage

    class RejectToolHistoryLLM:
        def invoke(self, messages):
            if any(getattr(m, "type", "") == "tool" for m in messages):
                raise ValueError("tool messages rejected without tools")
            return AIMessage("Synthesized summary from transcript.")

    msgs = [
        HumanMessage("Assess BW 7.5 SPS 26"),
        _tc("t1", "read_skill", skill="bw/bw-product-landscape"),
        ToolMessage(content="BW 7.5 SPS 24 floor on HANA.", tool_call_id="t1"),
    ]
    out = synthesize_partial_answer(RejectToolHistoryLLM(), msgs, "Migration Architect", "token budget exceeded")
    assert out == "Synthesized summary from transcript."


def test_sanitize_messages_removes_orphaned_tool_messages_and_heals_graph(tmp_path):
    from langchain_core.messages import RemoveMessage, ToolMessage

    sb = _TempWorkspaceSandbox(tmp_path / "ws")
    saver = InMemorySaver()
    llm = _ScriptedLLM([AIMessage("Recovered cleanly!")])
    graph = build_graph(llm, sb, saver)
    cfg = {"configurable": {"thread_id": "corrupt-1"}}

    # Simulate the exact broken checkpoint state: an orphaned ToolMessage with no preceding AIMessage(tool_calls)
    corrupted = [
        HumanMessage("start the migration process"),
        _tc("call_ok", "read_skill", skill="bw/bw-product-landscape"),
        ToolMessage(content="ok", tool_call_id="call_ok", id="tm-ok"),
        ToolMessage(content="Cancelled: orphaned", tool_call_id="call_orphan", id="tm-orphan"),
        AIMessage("Stopped early."),
    ]
    clean, ops = sanitize_messages(corrupted, return_ops=True)
    assert all(getattr(m, "tool_call_id", None) != "call_orphan" for m in clean)
    assert any(isinstance(op, RemoveMessage) and op.id == "tm-orphan" for op in ops)

    graph.update_state(cfg, {"messages": corrupted})
    out = graph.invoke({"messages": [HumanMessage("continue")]}, cfg)
    assert out["messages"][-1].content == "Recovered cleanly!"
    # Model never saw the orphaned ToolMessage, and checkpoint removed it
    sent_msgs = llm.seen_messages[0]
    assert all(getattr(m, "tool_call_id", None) != "call_orphan" for m in sent_msgs)
    final_msgs = graph.get_state(cfg).values["messages"]
    assert all(getattr(m, "tool_call_id", None) != "call_orphan" for m in final_msgs)


def test_compaction_after_unanswered_tool_call_does_not_raise_value_error(tmp_path):
    from langchain_core.messages import ToolMessage

    sb = _TempWorkspaceSandbox(tmp_path / "ws")
    saver = InMemorySaver()
    llm = _ScriptedLLM([AIMessage("Summary"), AIMessage("Final compacted answer.")])
    # Very small context budget forces Stage 2 compaction after sanitize_messages inserts a synthetic ToolMessage
    graph = build_graph(llm, sb, saver, max_context_chars=120, max_context_tokens=0)
    cfg = {"configurable": {"thread_id": "compact-orphan-1"}}

    # Build history (>6 messages) ending with an unanswered AI tool_call followed by a human turn
    corrupted = [
        HumanMessage("step 1 " + ("x" * 120)),
        AIMessage("step 1 ok"),
        HumanMessage("step 2 " + ("w" * 120)),
        _tc("c1", "bash", command="echo 1"),
        ToolMessage(content="output " + ("y" * 250), tool_call_id="c1", id="tm-1"),
        _tc("c_unanswered", "bash", command="echo 2"),
    ]
    graph.update_state(cfg, {"messages": corrupted})
    out = graph.invoke({"messages": [HumanMessage("write the deliverables " + ("z" * 120))]}, cfg)
    assert out["messages"][-1].content == "Final compacted answer."
