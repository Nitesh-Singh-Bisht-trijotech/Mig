"""LangGraph version of the harness: agent node <-> tools node, with a checkpointer for memory."""
import re
from langchain_core.messages import SystemMessage, HumanMessage
from langchain_core.tools import tool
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


def make_tools(sb, approve=False, on_artifact=None):
    """Tools are closures over the sandbox, so every action still goes through dispatch()."""
    @tool
    def bash(command: str) -> str:
        """Run a bash command in the sandbox workspace. Use for running scripts, executing tests, or packaging files. Keep commands short. DO NOT run interactive or long-running CLI scaffolders (e.g. npx create-react-app) which will time out."""
        return dispatch(sb, "bash", {"command": command}, approve)

    @tool
    def write_file(path: str, content: str) -> str:
        """Create or overwrite a file in the workspace.
        Save final deliverables for the user (reports, spreadsheets, archives) inside 'outputs/' so they appear in the download panel."""
        return dispatch(sb, "write_file", {"path": path, "content": content}, approve)

    @tool
    def read_file(path: str, start_line: int | None = None, end_line: int | None = None) -> str:
        """Read a text file from the workspace. Optionally pass 1-indexed start_line and end_line to paginate large files."""
        return dispatch(sb, "read_file", {"path": path, "start_line": start_line, "end_line": end_line}, approve)

    @tool
    def edit_file(path: str, target: str, replacement: str) -> str:
        """Replace an exact target string in an existing workspace file with replacement."""
        return dispatch(sb, "edit_file", {"path": path, "target": target, "replacement": replacement}, approve)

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
        @tool
        def web_search(query: str, max_results: int = 5) -> str:
            """Search the web for current information, documentation, or references."""
            return _web_search(query, max_results)

        @tool
        def web_fetch(url: str) -> str:
            """Fetch and read the text content of a public http/https webpage."""
            return _web_fetch(url)

        tools.extend([web_search, web_fetch])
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


def _msg_chars(m) -> int:
    c = getattr(m, "content", "")
    return len(c) if isinstance(c, str) else len(str(c))


def compact_messages(messages, llm, max_chars: int):
    """If history exceeds max_chars, summarize older turns while keeping the recent tail intact."""
    if max_chars <= 0 or len(messages) <= 6 or sum(_msg_chars(m) for m in messages) <= max_chars:
        return messages
    split = max(2, len(messages) - 4)
    # Never split right in the middle of an AI tool_call -> ToolMessage sequence
    while split < len(messages) and getattr(messages[split], "type", "") == "tool":
        split += 1
    if split >= len(messages) - 1:
        return messages
    older, recent = messages[:split], messages[split:]
    transcript = "\n".join(f"{getattr(m, 'type', 'msg')}: {str(getattr(m, 'content', ''))[:600]}" for m in older)
    try:
        resp = llm.invoke([
            SystemMessage("Summarize the earlier conversation concisely, preserving key facts, file paths, and decisions."),
            HumanMessage(transcript[:20000]),
        ])
        summary_text = str(getattr(resp, "content", "") or "").strip()
    except Exception:
        summary_text = ""
    if not summary_text:
        summary_text = transcript[:2000]
    return [SystemMessage(f"[Earlier conversation summary]\n{summary_text}")] + list(recent)


def build_graph(llm, sb, checkpointer, approve=False, system=None, on_artifact=None, max_context_chars=None):
    system = system or load_system_prompt()   # read from prompts/system.md at the start of each question
    tools = make_tools(sb, approve, on_artifact=on_artifact)
    llm_with_tools = llm.bind_tools(tools)
    ctx_limit = config.env_int("MAX_CONTEXT_CHARS", 120000) if max_context_chars is None else max_context_chars

    def agent(state: MessagesState):
        # The system prompt is added per call, not stored, so the checkpoint holds only the conversation.
        msgs = compact_messages(state["messages"], llm, ctx_limit)
        return {"messages": [llm_with_tools.invoke([SystemMessage(system)] + msgs)]}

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
