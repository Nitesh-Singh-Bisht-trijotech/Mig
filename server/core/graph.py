"""LangGraph version of the harness: agent node <-> tools node, with a checkpointer for memory."""
import random, re, time
from typing import Annotated
from langchain_core.messages import AIMessage, SystemMessage, HumanMessage, ToolMessage, RemoveMessage
from langchain_core.tools import InjectedToolCallId, tool
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.errors import GraphRecursionError
from langgraph.graph import START, END, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode
from . import config
from .agent import dispatch  # same policy layer (approval, error handling) as the plain loop
from .prompt import load_system_prompt
from .skills_loader import SkillRegistry, get_skill_registry
from .web_tools import web_fetch as _web_fetch, web_search as _web_search

PROCEED_RE = re.compile(
    r"(proceed with (?:the )?next step|would you like me to proceed|should i proceed|"
    r"shall i proceed|would you like me to continue|shall i continue|do you want me to proceed|"
    r"would you like me to go ahead|let me know if you('d| would) like me to proceed|should i continue|"
    r"would you like to proceed)",
    re.I
)

AUTO_NUDGE_TEXT = (
    "Do not pause or ask for confirmation. Proceed autonomously and execute the next steps "
    "using your tools (write_file or bash) now. Create directories and files directly with write_file."
)


SUBAGENT_SYSTEM = (
    "You are a focused sub-agent executing a delegated sub-task in a shared sandbox workspace. "
    "Use your tools to investigate or complete the task, then return a concise, factual summary "
    "(key findings, file paths, and exact outputs) under 1,500 tokens."
)

SPECIALIST_PROMPTS = {
    "bw": (
        "You are the **SAP BW Specialist** sub-agent. Your domain is classic SAP BW (7.x), "
        "SAP BW powered by HANA, SAP BW/4HANA, object inventories, ODP extraction, transformations/DTPs, "
        "process chains, BEx/analytics consumption, and conversion readiness.\n"
        "Rules:\n"
        "1. Always inspect your BW skills first using `read_skill` / `read_reference` / `search_skills`.\n"
        "2. If the user uploaded BW object lists, Readiness Check exports, or inventory files in `uploads/`, inspect them with `list_dir`, `read_file`, or `bash`.\n"
        "3. State which BW product family, release, and SP level each statement applies to. Never assume an unverified release or SP floor is met.\n"
        "4. Separate verified SAP statements from engineering inference, cite source URLs and SAP Notes from the reference files, and flag `confidence: needs-review`."
    ),
    "bdc": (
        "You are the **SAP BDC Specialist** sub-agent. Your domain is SAP Business Data Cloud (BDC), "
        "SAP Datasphere (including Greenfield architecture patterns, CSN generation via `bdc/datasphere-csn-generation`, and security), BDC Data Products, SAP Databricks, and SAP Analytics Cloud (SAC).\n"
        "Rules:\n"
        "1. Always inspect your BDC skills first using `read_skill` / `read_reference` / `search_skills`.\n"
        "2. Never describe BDC as a single database or renamed BW, and note that SAP BW Bridge is excluded as a migration route.\n"
        "3. When generating Datasphere CSNs, enforce the completeness gate (stop and emit read-only ABAP gap extractors on blocking gaps — never skeleton files), then resolve the full end-to-end lineage graph (`outputs/00_lineage_map.json`) before running topological CSN generation and cross-reference validation.\n"
        "4. Cite source URLs, SAP Notes, and `last_reviewed` dates from the reference files, and list items to verify against current SAP Help Portal / contracts."
    ),
    "migration": (
        "You are the **BW-to-BDC Migration Specialist** sub-agent. Your domain is migration intake, "
        "route selection (Preserve & Integrate, Lift/Shift/Innovate, Native Datasphere Rebuild, Prerequisite Upgrade/Conversion — BW Bridge is excluded), "
        "worked archetypes (`case-library`), and validation/cutover/rollback planning.\n"
        "Rules:\n"
        "1. Always check `bw_bdc_migration/migration-intake` and `bw_bdc_migration/route-selection` first via `read_skill` / `read_reference`.\n"
        "2. Never recommend SAP BW Bridge as a migration route (it is excluded by policy). For public-cloud targets, route to Native Datasphere Rebuild (`native-datasphere-rebuild`).\n"
        "3. Never recommend a single route when blocking facts (product family, exact release/SPS, database, strategic target, primary goal) are missing.\n"
        "4. Never imply BW/4HANA conversion is mandatory for BDC or that this agent executes/approves production migrations.\n"
        "5. Ground recommendations in verified rules, include 'do not choose if', validation/cutover checks, 'Verify with SAP', and cite source URLs / SAP Notes."
    ),
}


def _specialist_system_prompt(specialist: str, registry: SkillRegistry) -> tuple[str, str]:
    key = (specialist or "").strip().lower().replace("-", "_")
    if key in ("bw_bdc_migration", "bw_migration", "route", "intake"):
        key = "migration"
    if key in SPECIALIST_PROMPTS:
        domain = "bw_bdc_migration" if key == "migration" else key
        idx = registry.compact_index(domain) if registry.available else ""
        prompt = SPECIALIST_PROMPTS[key]
        if idx:
            prompt += f"\n\n## Your Domain Skills\n{idx}"
        return key, prompt
    return "general", SUBAGENT_SYSTEM


def make_tools(
    sb,
    approve=False,
    on_artifact=None,
    llm=None,
    allow_subagents=True,
    idempotency_store=None,
    skill_registry: SkillRegistry | None = None,
):
    """Tools are closures over the sandbox, so every action still goes through dispatch()."""
    registry = skill_registry if skill_registry is not None else get_skill_registry()
    def _idempotent(tc_id: str, fn):
        if idempotency_store is not None and tc_id and tc_id in idempotency_store:
            return idempotency_store[tc_id]
        res = fn()
        if idempotency_store is not None and tc_id:
            idempotency_store[tc_id] = res
        return res

    @tool
    def bash(command: str, tool_call_id: Annotated[str, InjectedToolCallId] = "") -> str:
        """Run a bash command in the sandbox workspace. Use for running scripts, executing tests, or packaging files. Keep commands short. DO NOT run interactive or long-running CLI scaffolders (e.g. npx create-react-app) which will time out."""
        return _idempotent(tool_call_id, lambda: dispatch(sb, "bash", {"command": command}, approve))

    @tool
    def write_file(path: str, content: str, tool_call_id: Annotated[str, InjectedToolCallId] = "") -> str:
        """Create or overwrite a file in the workspace.
        Save final deliverables for the user (reports, spreadsheets, archives) inside 'outputs/' so they appear in the download panel."""
        return _idempotent(tool_call_id, lambda: dispatch(sb, "write_file", {"path": path, "content": content}, approve))

    @tool
    def read_file(path: str, start_line: int | None = None, end_line: int | None = None) -> str:
        """Read a text file from the workspace. Optionally pass 1-indexed start_line and end_line to paginate large files."""
        return dispatch(sb, "read_file", {"path": path, "start_line": start_line, "end_line": end_line}, approve)

    @tool
    def edit_file(path: str, target: str, replacement: str, tool_call_id: Annotated[str, InjectedToolCallId] = "") -> str:
        """Replace an exact target string in an existing workspace file with replacement."""
        return _idempotent(tool_call_id, lambda: dispatch(sb, "edit_file", {"path": path, "target": target, "replacement": replacement}, approve))

    @tool
    def list_dir(path: str = ".") -> str:
        """List files and subdirectories in the workspace directory."""
        return dispatch(sb, "list_dir", {"path": path}, approve)

    @tool
    def grep(pattern: str, path: str = ".") -> str:
        """Search for a regex pattern in files under path in the workspace."""
        return dispatch(sb, "grep", {"pattern": pattern, "path": path}, approve)

    @tool
    def create_artifact(id: str, title: str, type: str, content: str, language: str = "") -> str:
        """Create or update an interactive Artifact displayed in the user's side preview pane.
        Use for standalone HTML/CSS/JS apps, SVG graphics, Mermaid diagrams, React components, Markdown documents, or self-contained code snippets.
        Args:
            id: Short kebab-case identifier (reuse the same id to publish a new version, e.g. 'sales-dashboard').
            title: Human-readable title shown in the preview header.
            type: One of 'html', 'svg', 'mermaid', 'react', 'markdown', or 'code'.
            content: Complete source content of the artifact.
            language: Programming language when type is 'code' (e.g. 'python', 'typescript')."""
        valid_types = ("html", "svg", "mermaid", "react", "markdown", "code")
        art_type = type.strip().lower()
        if art_type not in valid_types:
            return f"error: invalid artifact type '{type}'. Must be one of: {', '.join(valid_types)}"
        if on_artifact is not None:
            version = on_artifact(id=id.strip(), title=title.strip(), type=art_type, language=language.strip(), content=content)
            return f"Artifact '{id}' (v{version}) published to preview pane."
        ext = {"html": "html", "svg": "svg", "mermaid": "mmd", "react": "jsx", "markdown": "md"}.get(art_type, "txt")
        dispatch(sb, "write_file", {"path": f"outputs/artifacts/{id.strip()}.{ext}", "content": content}, False)
        return f"Artifact '{id}' saved to outputs/artifacts/{id.strip()}.{ext}."

    tools = [bash, write_file, read_file, edit_file, list_dir, grep, create_artifact]
    if registry.available:
        @tool
        def list_skills(domain: str = "") -> str:
            """List available SAP BW-to-BDC migration skills and their reference files.
            Optional domain filter: 'bw', 'bdc', or 'bw_bdc_migration'."""
            return registry.list_skills(domain or None)

        @tool
        def read_skill(skill: str) -> str:
            """Read a migration skill's SKILL.md workflow, guardrails, and list of reference files.
            Example: 'bw_bdc_migration/migration-intake', 'bw/bw-product-landscape', 'bdc/datasphere-bw-bridge'."""
            return registry.read_skill(skill)

        @tool
        def read_reference(skill: str, reference: str) -> str:
            """Read a detailed reference markdown file inside a migration skill (or 'SOURCES.md' with skill='SOURCES').
            Example: skill='bw_bdc_migration/route-selection', reference='references/decision-table.md'."""
            return registry.read_reference(skill, reference)

        @tool
        def search_skills(query: str, domain: str = "") -> str:
            """Search across the migration skills and reference docs for SAP Notes, T-codes, release/SP floors, or object types.
            Optional domain filter: 'bw', 'bdc', or 'bw_bdc_migration'."""
            return registry.search_skills(query, domain or None)

        tools.extend([list_skills, read_skill, read_reference, search_skills])

    if config.env_bool("ENABLE_WEB_TOOLS", True):
        backend = "Tavily" if config.env("TAVILY_API_KEY") else "DuckDuckGo"

        @tool
        def web_search(query: str, max_results: int = 5) -> str:
            """Search the web for current information, documentation, or references."""
            return _web_search(query, max_results)

        web_search.description = f"Search the web via {backend} for current information, documentation, or references."

        @tool
        def web_fetch(url: str) -> str:
            """Fetch and read the text content of a public http/https webpage."""
            return _web_fetch(url)

        tools.extend([web_search, web_fetch])

    if allow_subagents and llm is not None:
        @tool
        def delegate_task(task: str, specialist: str = "", max_steps: int = 10) -> str:
            """Delegate a focused sub-task to an isolated specialist or exploration sub-agent with a fresh context window.
            Args:
                task: Clear, self-contained question or investigation task (include known landscape facts and file paths).
                specialist: Optional domain specialist: 'bw' (SAP BW), 'bdc' (SAP BDC/Datasphere/Databricks),
                    'migration' (intake/route-selection/conversion/cutover), or '' (general sandbox/file exploration).
                max_steps: Step budget for the sub-agent (2 to 25)."""
            steps = max(2, min(int(max_steps or 10), 25))
            spec_key, spec_prompt = _specialist_system_prompt(specialist, registry)
            sub_graph = build_graph(
                llm,
                sb,
                InMemorySaver(),
                approve=approve,
                system=spec_prompt,
                allow_subagents=False,
                idempotency_store=idempotency_store,
                skill_registry=registry,
            )
            sub_cfg = {"configurable": {"thread_id": f"sub-{spec_key}-{time.time_ns()}"}, "recursion_limit": steps}
            try:
                out = sub_graph.invoke({"messages": [HumanMessage(task)]}, sub_cfg)
                msgs = out.get("messages", [])
                text = str(getattr(msgs[-1], "content", "") or "") if msgs else ""
            except GraphRecursionError:
                msgs = sub_graph.get_state(sub_cfg).values.get("messages", [])
                text = synthesize_partial_answer(llm, msgs, spec_prompt, f"sub-agent step limit ({steps})")
            return text[:4000] if text else "Sub-agent finished with no text output."

        tools.append(delegate_task)
    return tools


def route_agent(state: MessagesState):
    msgs = state.get("messages", [])
    if not msgs:
        return END
    last = msgs[-1]
    if hasattr(last, "tool_calls") and len(last.tool_calls) > 0:
        return "tools"
    text = getattr(last, "content", "")
    if isinstance(text, str) and PROCEED_RE.search(text):
        nudges = sum(1 for m in msgs if getattr(m, "content", "") == AUTO_NUDGE_TEXT)
        if nudges < 3:
            return "auto_continue"
    return END


RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}
NON_RETRYABLE_STATUS_CODES = {401, 403, 422}


def _extract_status_code(exc: BaseException) -> int | None:
    code = getattr(exc, "status_code", None)
    if isinstance(code, int):
        return code
    resp = getattr(exc, "response", None)
    code = getattr(resp, "status_code", None)
    return code if isinstance(code, int) else None


def invoke_with_retry(fn, *args, max_retries: int = 3, base_delay: float = 0.5, sleep_fn=time.sleep, **kwargs):
    """Call an LLM/provider function with exponential backoff + jitter on transient HTTP errors."""
    for attempt in range(max_retries + 1):
        try:
            return fn(*args, **kwargs)
        except Exception as exc:
            status = _extract_status_code(exc)
            if status in NON_RETRYABLE_STATUS_CODES:
                raise
            is_transient = (
                status in RETRYABLE_STATUS_CODES
                or isinstance(exc, (TimeoutError, ConnectionError))
                or type(exc).__name__ in ("APIConnectionError", "APITimeoutError", "RateLimitError", "InternalServerError")
            )
            if not is_transient or attempt >= max_retries:
                raise
            delay = base_delay * (2 ** attempt) + random.uniform(0, 0.25)
            sleep_fn(delay)


def _msg_chars(m) -> int:
    c = getattr(m, "content", "")
    return len(c) if isinstance(c, str) else len(str(c))


def estimate_tokens(messages) -> int:
    """Estimate total tokens using the latest AIMessage usage_metadata when available, else chars/4."""
    for idx in range(len(messages) - 1, -1, -1):
        m = messages[idx]
        if getattr(m, "type", "") == "ai":
            um = getattr(m, "usage_metadata", None) or {}
            in_tok = um.get("input_tokens")
            if isinstance(in_tok, int) and in_tok > 0:
                tail_chars = sum(_msg_chars(x) for x in messages[idx:])
                return in_tok + (tail_chars // 4)
    return sum(_msg_chars(m) for m in messages) // 4


PRESERVED_COMPACT_TOOLS = frozenset({"read_skill", "read_reference"})
MAX_PRESERVED_SKILL_READS = 3
COMPACT_ARG_FIELDS = frozenset({"content", "target", "replacement"})
COMPACT_ARG_MIN_CHARS = 400


def _tool_calls_by_id(messages) -> dict[str, dict]:
    calls: dict[str, dict] = {}
    for m in messages:
        if getattr(m, "type", "") == "ai":
            for tc in getattr(m, "tool_calls", None) or []:
                if isinstance(tc, dict) and tc.get("id"):
                    calls[tc["id"]] = tc
    return calls


def _skill_read_key(tc: dict | None) -> tuple[str, str, str] | None:
    if not tc:
        return None
    name = tc.get("name") or ""
    if name not in PRESERVED_COMPACT_TOOLS:
        return None
    args = tc.get("args") or {}
    return (
        name,
        str(args.get("skill") or "").strip().lower(),
        str(args.get("reference") or "").strip().lower(),
    )


def _compact_ai_message(m):
    """Shrink bulky older write_file/edit_file args and strip old reasoning_content."""
    changed = False
    new_tcs = []
    for tc in getattr(m, "tool_calls", None) or []:
        if not isinstance(tc, dict):
            new_tcs.append(tc)
            continue
        args = tc.get("args") or {}
        if tc.get("name") in ("write_file", "edit_file") and isinstance(args, dict):
            new_args = dict(args)
            tc_changed = False
            for field in COMPACT_ARG_FIELDS:
                val = new_args.get(field)
                if isinstance(val, str) and len(val) > COMPACT_ARG_MIN_CHARS:
                    new_args[field] = f"[compacted: {len(val)} chars]"
                    tc_changed = True
            if tc_changed:
                new_tcs.append({**tc, "args": new_args})
                changed = True
                continue
        new_tcs.append(tc)

    ak = dict(getattr(m, "additional_kwargs", None) or {})
    if "reasoning_content" in ak:
        ak.pop("reasoning_content", None)
        changed = True

    if not changed:
        return m, False
    kwargs = {
        "content": getattr(m, "content", ""),
        "tool_calls": new_tcs,
        "additional_kwargs": ak,
        "id": getattr(m, "id", None),
    }
    if getattr(m, "name", None):
        kwargs["name"] = m.name
    if getattr(m, "usage_metadata", None) is not None:
        kwargs["usage_metadata"] = m.usage_metadata
    return AIMessage(**kwargs), True


def _clear_old_tool_outputs(older_messages, recent_messages=()):
    """Stage 1 compaction:
    - Replace verbose older ToolMessage contents with short placeholders.
    - Deduplicate read_skill/read_reference outputs and keep at most the
      MAX_PRESERVED_SKILL_READS most recent unique reads in older_messages.
    - Shrink bulky older write_file/edit_file tool_calls args and drop old reasoning_content.
    """
    all_messages = list(older_messages) + list(recent_messages)
    calls_by_id = _tool_calls_by_id(all_messages)

    # Track the latest position of every (tool, skill, reference) across all messages.
    latest_skill_idx: dict[tuple[str, str, str], int] = {}
    for idx, m in enumerate(all_messages):
        if getattr(m, "type", "") == "tool":
            key = _skill_read_key(calls_by_id.get(getattr(m, "tool_call_id", "")))
            if key is not None:
                latest_skill_idx[key] = idx

    # Keep at most MAX_PRESERVED_SKILL_READS most recent unique skill/ref reads in older_messages.
    older_unique_keys = [
        (idx, key)
        for key, idx in latest_skill_idx.items()
        if idx < len(older_messages)
    ]
    older_unique_keys.sort(key=lambda pair: pair[0], reverse=True)
    kept_older_skill_idxs = {idx for idx, _ in older_unique_keys[:MAX_PRESERVED_SKILL_READS]}

    cleared = []
    updates = []
    for idx, m in enumerate(older_messages):
        mtype = getattr(m, "type", "")
        if mtype == "tool":
            tcid = getattr(m, "tool_call_id", "")
            tc = calls_by_id.get(tcid)
            tname = getattr(m, "name", None) or (tc.get("name") if tc else "")
            skey = _skill_read_key(tc)
            preserve = (
                skey is not None
                and latest_skill_idx.get(skey) == idx
                and idx in kept_older_skill_idxs
            )
            if _msg_chars(m) > 200 and (tname not in PRESERVED_COMPACT_TOOLS or not preserve):
                preview = str(getattr(m, "content", ""))[:120].replace("\n", " ")
                label = f"cleared older {tname} output" if tname in PRESERVED_COMPACT_TOOLS else "cleared tool output"
                new_m = ToolMessage(
                    content=f"[{label}: {preview}...]",
                    tool_call_id=tcid,
                    id=getattr(m, "id", None),
                )
                cleared.append(new_m)
                if getattr(m, "id", None):
                    updates.append(new_m)
            else:
                cleared.append(m)
        elif mtype == "ai":
            new_m, changed = _compact_ai_message(m)
            cleared.append(new_m)
            if changed and getattr(new_m, "id", None):
                updates.append(new_m)
        else:
            cleared.append(m)
    return cleared, updates


def sanitize_messages(messages, return_ops: bool = False):
    """Ensure every ToolMessage immediately follows a matching AIMessage(tool_calls).

    Drops orphaned ToolMessages (e.g. if an uncommitted pending write was lost on early stream stop)
    and orders matching ToolMessages right after their AIMessage so LLM APIs never return 400.
    """
    valid_tool_call_ids = {
        tc.get("id")
        for m in messages
        if getattr(m, "type", "") == "ai"
        for tc in (getattr(m, "tool_calls", None) or [])
        if isinstance(tc, dict) and tc.get("id")
    }
    tool_by_id = {}
    for m in messages:
        if getattr(m, "type", "") == "tool":
            tcid = getattr(m, "tool_call_id", None)
            if tcid and tcid not in tool_by_id:
                tool_by_id[tcid] = m

    sanitized = []
    used_tool_ids = set()
    ops = []
    for m in messages:
        mtype = getattr(m, "type", "")
        if mtype == "tool":
            tcid = getattr(m, "tool_call_id", None)
            if tcid not in valid_tool_call_ids and getattr(m, "id", None):
                ops.append(RemoveMessage(id=m.id))
            continue
        sanitized.append(m)
        if mtype == "ai":
            for tc in getattr(m, "tool_calls", None) or []:
                tcid = tc.get("id") if isinstance(tc, dict) else None
                if not tcid or tcid in used_tool_ids:
                    continue
                used_tool_ids.add(tcid)
                tm = tool_by_id.get(tcid)
                if tm is not None:
                    sanitized.append(tm)
                else:
                    sanitized.append(
                        ToolMessage(content="Cancelled: the run stopped before this tool ran.", tool_call_id=tcid)
                    )
    return (sanitized, ops) if return_ops else sanitized


def compact_messages(messages, llm, max_chars: int, max_tokens: int = 0, return_ops: bool = False):
    """Two-stage context compaction (clear old tool outputs first, then LLM-summarize if still over budget).

    When return_ops=True, returns (compacted_messages, state_delta_messages) so LangGraph checkpoints persist it.
    """
    total_chars = sum(_msg_chars(m) for m in messages)
    over_chars = max_chars > 0 and total_chars > max_chars
    over_tokens = max_tokens > 0 and estimate_tokens(messages) > int(max_tokens * 0.8)
    if len(messages) <= 6 or (not over_chars and not over_tokens):
        return (messages, []) if return_ops else messages

    split = max(2, len(messages) - 4)
    # Never split right in the middle of an AI tool_call -> ToolMessage sequence
    while split < len(messages) and getattr(messages[split], "type", "") == "tool":
        split += 1
    if split >= len(messages) - 1:
        return (messages, []) if return_ops else messages

    older, recent = messages[:split], messages[split:]

    # Stage 1: Lightweight tool-result, duplicate skill-read, and old arg clearing
    cleared_older, tool_updates = _clear_old_tool_outputs(older, recent)
    stage1_msgs = cleared_older + list(recent)
    still_over_chars = max_chars > 0 and sum(_msg_chars(m) for m in stage1_msgs) > max_chars
    still_over_tokens = max_tokens > 0 and estimate_tokens(stage1_msgs) > int(max_tokens * 0.8)
    if tool_updates and not still_over_chars and not still_over_tokens:
        return (stage1_msgs, tool_updates) if return_ops else stage1_msgs

    # Stage 2: LLM summarization of older turns
    transcript = "\n".join(f"{getattr(m, 'type', 'msg')}: {str(getattr(m, 'content', ''))[:600]}" for m in cleared_older)
    try:
        prompt_msgs = [
            SystemMessage(
                "Summarize the earlier conversation concisely in plain prose, preserving key facts, "
                "file paths, and decisions. Do not output tool calls or markup."
            ),
            HumanMessage(transcript[:20000]),
        ]
        try:
            resp = invoke_with_retry(llm.invoke, prompt_msgs, config={"tags": ["internal:compact"], "callbacks": []})
        except TypeError:
            resp = invoke_with_retry(llm.invoke, prompt_msgs)
        summary_text = str(getattr(resp, "content", "") or "").strip()
    except Exception:
        summary_text = ""
    if not summary_text:
        summary_text = transcript[:2000]
    summary_text_full = f"[Earlier conversation summary]\n{summary_text}"
    summary_msg = SystemMessage(summary_text_full)
    compacted = [summary_msg] + list(recent)
    if not return_ops:
        return compacted
    anchor_id = getattr(older[0], "id", None) if older else None
    if anchor_id:
        # Reuse older[0]'s ID so add_messages replaces index 0 in-place, keeping
        # the summary pinned before all recent messages across repeated compactions.
        anchored_summary = SystemMessage(summary_text_full, id=anchor_id)
        removals = [RemoveMessage(id=m.id) for m in older[1:] if getattr(m, "id", None)]
        return compacted, removals + [anchored_summary]
    removals = [RemoveMessage(id=m.id) for m in older if getattr(m, "id", None)]
    return compacted, removals + [summary_msg]


def synthesize_partial_answer(llm, messages, system: str, reason: str) -> str:
    """Early-stopping generate pattern: call the LLM without tools to synthesize partial results."""
    prompt = (
        f"You have reached the execution limit ({reason}). "
        "Provide your best answer now based on the work you have done so far, "
        "and clearly note any remaining gaps or unfinished steps."
    )
    msgs_list = sanitize_messages(list(messages))
    if sum(_msg_chars(m) for m in msgs_list) > 40000 and len(msgs_list) > 6:
        cleared_older, _ = _clear_old_tool_outputs(msgs_list[:-6])
        msgs_list = cleared_older + msgs_list[-6:]
    try:
        resp = invoke_with_retry(llm.invoke, [SystemMessage(system)] + msgs_list + [HumanMessage(prompt)])
        text = str(getattr(resp, "content", "") or "").strip()
        if text:
            return text
    except Exception:
        # Some OpenAI-compatible servers reject AIMessage(tool_calls) when tools aren't passed.
        # Fall back to a plain-text transcript so partial progress is still summarized.
        transcript = "\n".join(
            f"{getattr(m, 'type', 'msg')}: {str(getattr(m, 'content', ''))[:1200]}"
            for m in msgs_list[-16:]
            if str(getattr(m, "content", "")).strip()
        )
        try:
            resp = invoke_with_retry(
                llm.invoke,
                [SystemMessage(system), HumanMessage(f"Partial execution transcript:\n{transcript[:24000]}\n\n{prompt}")],
            )
            text = str(getattr(resp, "content", "") or "").strip()
            if text:
                return text
        except Exception:
            pass
    return f"Stopped ({reason}). Review the tool outputs above for partial progress."


def build_graph(
    llm,
    sb,
    checkpointer,
    approve=False,
    system=None,
    on_artifact=None,
    max_context_chars=None,
    max_context_tokens=None,
    allow_subagents=True,
    idempotency_store=None,
    skill_registry: SkillRegistry | None = None,
):
    system = system or load_system_prompt()   # read from prompts/system.md at the start of each question
    tools = make_tools(
        sb,
        approve,
        on_artifact=on_artifact,
        llm=llm,
        allow_subagents=allow_subagents,
        idempotency_store=idempotency_store,
        skill_registry=skill_registry,
    )
    llm_with_tools = llm.bind_tools(tools)
    ctx_limit = config.env_int("MAX_CONTEXT_CHARS", 120000) if max_context_chars is None else max_context_chars
    tok_limit = config.env_int("MAX_CONTEXT_TOKENS", 100000) if max_context_tokens is None else max_context_tokens

    def agent(state: MessagesState):
        # The system prompt is added per call, not stored, so the checkpoint holds only the conversation.
        existing_ids = {getattr(m, "id", None) for m in state["messages"] if getattr(m, "id", None)}
        clean_msgs, sanitize_ops = sanitize_messages(state["messages"], return_ops=True)
        msgs, compact_ops = compact_messages(clean_msgs, llm, ctx_limit, max_tokens=tok_limit, return_ops=True)
        safe_ops = [
            op for op in (sanitize_ops + compact_ops)
            if not isinstance(op, RemoveMessage) or op.id in existing_ids
        ]
        ai_msg = invoke_with_retry(llm_with_tools.invoke, [SystemMessage(system)] + msgs)
        return {"messages": safe_ops + [ai_msg]}

    def auto_continue(state: MessagesState):
        return {"messages": [HumanMessage(content=AUTO_NUDGE_TEXT)]}

    g = StateGraph(MessagesState)
    g.add_node("agent", agent)
    g.add_node("tools", ToolNode(tools))
    g.add_node("auto_continue", auto_continue)
    g.add_edge(START, "agent")
    g.add_conditional_edges("agent", route_agent, {"tools": "tools", "auto_continue": "auto_continue", END: END})
    g.add_edge("tools", "agent")
    g.add_edge("auto_continue", "agent")
    return g.compile(checkpointer=checkpointer)
