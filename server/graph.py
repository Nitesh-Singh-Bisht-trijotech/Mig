"""LangGraph version of the harness: agent node <-> tools node, with a checkpointer for memory."""
import random, re, time
from typing import Annotated
from langchain_core.messages import SystemMessage, HumanMessage, ToolMessage, RemoveMessage
from langchain_core.tools import InjectedToolCallId, tool
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.errors import GraphRecursionError
from langgraph.graph import START, END, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode
import config
from agent import dispatch  # same policy layer (approval, error handling) as the plain loop
from prompt import load_system_prompt
from web_tools import web_fetch as _web_fetch, web_search as _web_search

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


def make_tools(sb, approve=False, on_artifact=None, llm=None, allow_subagents=True, idempotency_store=None):
    """Tools are closures over the sandbox, so every action still goes through dispatch()."""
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
        def delegate_task(task: str, max_steps: int = 10) -> str:
            """Delegate a self-contained exploration or sub-task to an isolated sub-agent with a fresh context window.
            Use this for noisy codebase searches, log analysis, or independent sub-tasks so the main context stays clean."""
            steps = max(2, min(int(max_steps or 10), 25))
            sub_graph = build_graph(
                llm,
                sb,
                InMemorySaver(),
                approve=approve,
                system=SUBAGENT_SYSTEM,
                allow_subagents=False,
                idempotency_store=idempotency_store,
            )
            sub_cfg = {"configurable": {"thread_id": f"sub-{time.time_ns()}"}, "recursion_limit": steps}
            try:
                out = sub_graph.invoke({"messages": [HumanMessage(task)]}, sub_cfg)
                msgs = out.get("messages", [])
                text = str(getattr(msgs[-1], "content", "") or "") if msgs else ""
            except GraphRecursionError:
                msgs = sub_graph.get_state(sub_cfg).values.get("messages", [])
                text = synthesize_partial_answer(llm, msgs, SUBAGENT_SYSTEM, f"sub-agent step limit ({steps})")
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


def _clear_old_tool_outputs(older_messages):
    """Stage 1 compaction: replace verbose older ToolMessage contents with short placeholders."""
    cleared = []
    updates = []
    for m in older_messages:
        if getattr(m, "type", "") == "tool" and _msg_chars(m) > 200:
            preview = str(getattr(m, "content", ""))[:120].replace("\n", " ")
            new_m = ToolMessage(
                content=f"[cleared tool output: {preview}...]",
                tool_call_id=getattr(m, "tool_call_id", ""),
                id=getattr(m, "id", None),
            )
            cleared.append(new_m)
            if getattr(m, "id", None):
                updates.append(new_m)
        else:
            cleared.append(m)
    return cleared, updates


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

    # Stage 1: Lightweight tool-result clearing
    cleared_older, tool_updates = _clear_old_tool_outputs(older)
    stage1_msgs = cleared_older + list(recent)
    still_over_chars = max_chars > 0 and sum(_msg_chars(m) for m in stage1_msgs) > max_chars
    still_over_tokens = max_tokens > 0 and estimate_tokens(stage1_msgs) > int(max_tokens * 0.8)
    if tool_updates and not still_over_chars and not still_over_tokens:
        return (stage1_msgs, tool_updates) if return_ops else stage1_msgs

    # Stage 2: LLM summarization of older turns
    transcript = "\n".join(f"{getattr(m, 'type', 'msg')}: {str(getattr(m, 'content', ''))[:600]}" for m in cleared_older)
    try:
        resp = invoke_with_retry(
            llm.invoke,
            [
                SystemMessage("Summarize the earlier conversation concisely, preserving key facts, file paths, and decisions."),
                HumanMessage(transcript[:20000]),
            ],
        )
        summary_text = str(getattr(resp, "content", "") or "").strip()
    except Exception:
        summary_text = ""
    if not summary_text:
        summary_text = transcript[:2000]
    summary_msg = SystemMessage(f"[Earlier conversation summary]\n{summary_text}")
    compacted = [summary_msg] + list(recent)
    if not return_ops:
        return compacted
    removals = [RemoveMessage(id=m.id) for m in older if getattr(m, "id", None)]
    return compacted, removals + [summary_msg]


def synthesize_partial_answer(llm, messages, system: str, reason: str) -> str:
    """Early-stopping generate pattern: call the LLM without tools to synthesize partial results."""
    prompt = (
        f"You have reached the execution limit ({reason}). "
        "Provide your best answer now based on the work you have done so far, "
        "and clearly note any remaining gaps or unfinished steps."
    )
    try:
        resp = invoke_with_retry(llm.invoke, [SystemMessage(system)] + list(messages) + [HumanMessage(prompt)])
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
):
    system = system or load_system_prompt()   # read from prompts/system.md at the start of each question
    tools = make_tools(
        sb,
        approve,
        on_artifact=on_artifact,
        llm=llm,
        allow_subagents=allow_subagents,
        idempotency_store=idempotency_store,
    )
    llm_with_tools = llm.bind_tools(tools)
    ctx_limit = config.env_int("MAX_CONTEXT_CHARS", 120000) if max_context_chars is None else max_context_chars
    tok_limit = config.env_int("MAX_CONTEXT_TOKENS", 100000) if max_context_tokens is None else max_context_tokens

    def agent(state: MessagesState):
        # The system prompt is added per call, not stored, so the checkpoint holds only the conversation.
        msgs, state_ops = compact_messages(state["messages"], llm, ctx_limit, max_tokens=tok_limit, return_ops=True)
        ai_msg = invoke_with_retry(llm_with_tools.invoke, [SystemMessage(system)] + msgs)
        return {"messages": state_ops + [ai_msg]}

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
