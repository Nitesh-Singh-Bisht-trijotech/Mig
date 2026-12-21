"""Upload a file and ask questions about it. Conversation memory is saved by the LangGraph checkpointer."""
import argparse, posixpath, shlex
from pathlib import Path
from . import config  # loads .env
from langchain_core.messages import HumanMessage, RemoveMessage, ToolMessage
from langgraph.checkpoint.postgres import PostgresSaver
from langgraph.errors import GraphRecursionError
from .graph import build_graph, synthesize_partial_answer
from .prompt import load_system_prompt
from sandboxes import Sandbox
from .tracing import configure_tracing, run_config

MODEL = config.env("LLM_MODEL") or config.env("DEEPSEEK_MODEL", "deepseek-v4-pro")


def make_llm(model=None, thinking=False):
    selected = model or config.env("LLM_MODEL") or config.env("DEEPSEEK_MODEL", "deepseek-v4-pro")

    if selected.startswith("claude-") and config.env("ANTHROPIC_API_KEY"):
        from langchain_anthropic import ChatAnthropic
        kwargs = {"model": selected, "api_key": config.require("ANTHROPIC_API_KEY")}
        if thinking:
            kwargs["thinking"] = {"type": "enabled", "budget_tokens": 4096}
        return ChatAnthropic(**kwargs)

    if selected.startswith("deepseek-"):
        key = config.env("DEEPSEEK_API_KEY") or config.require("LLM_API_KEY")
        base_url = config.env("DEEPSEEK_BASE_URL", "https://api.deepseek.com")
    else:
        key = config.require("LLM_API_KEY")
        base_url = config.env("LLM_BASE_URL") or config.env("DEEPSEEK_BASE_URL")

    # If pointing to a local or custom endpoint (like vLLM), use ChatOpenAI
    if base_url and "api.deepseek.com" not in base_url:
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(model=selected, api_key=key, base_url=base_url)

    try:  # preferred for DeepSeek cloud
        from langchain_deepseek import ChatDeepSeek
        kwargs = {"model": selected, "api_key": key}
        if base_url:
            kwargs["api_base"] = base_url
        return ChatDeepSeek(**kwargs)
    except (ImportError, Exception):
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(model=selected, api_key=key, base_url=base_url or "https://api.deepseek.com")


def repair_dangling(graph, cfg):
    """If a run stopped right after the model asked for a tool, answer that request with a placeholder.
    Also removes any orphaned ToolMessages left behind if an uncommitted AI message wasn't persisted."""
    msgs = graph.get_state(cfg).values.get("messages", [])
    answered = {m.tool_call_id for m in msgs if m.type == "tool"}
    missing = [tc for m in msgs if m.type == "ai" for tc in (m.tool_calls or []) if tc["id"] not in answered]
    if missing:
        notes = [ToolMessage(content="Cancelled: the run stopped before this tool ran.", tool_call_id=tc["id"]) for tc in missing]
        graph.update_state(cfg, {"messages": notes}, as_node="tools")
    after = graph.get_state(cfg).values.get("messages", [])
    valid_ids = {tc["id"] for m in after if m.type == "ai" for tc in (m.tool_calls or []) if tc.get("id")}
    orphans = [RemoveMessage(id=m.id) for m in after if m.type == "tool" and getattr(m, "tool_call_id", None) not in valid_ids and getattr(m, "id", None)]
    if orphans:
        graph.update_state(cfg, {"messages": orphans}, as_node="tools")


def ask(graph, config, question, show=print, llm=None, system=None):
    """Run one question through the graph; return the final answer text."""
    answer = ""
    try:
        for update in graph.stream({"messages": [HumanMessage(question)]}, config, stream_mode="updates"):
            for node_out in update.values():
                for m in node_out["messages"]:
                    for tc in getattr(m, "tool_calls", None) or []:
                        show(f"  [tool] {tc['name']} {tc['args']}")
                    if m.type == "tool":
                        show(f"  [result] {str(m.content)[:200]}")
                    elif m.type == "ai" and m.content and not m.tool_calls:
                        answer = m.content
    except (GraphRecursionError, KeyboardInterrupt) as e:
        repair_dangling(graph, config)
        if isinstance(e, GraphRecursionError) and llm is not None:
            msgs = graph.get_state(config).values.get("messages", [])
            answer = synthesize_partial_answer(llm, msgs, system or load_system_prompt(), "step limit reached")
        else:
            answer = ("Stopped: too many steps for one question. Try a narrower question."
                      if isinstance(e, GraphRecursionError) else "Interrupted. You can ask a follow-up.")
    return answer


def handle_download(sb, command, dest_dir):
    """Handle '/download <path>'. Returns a message to print."""
    parts = command.split(maxsplit=1)
    if len(parts) < 2:
        return "Usage: /download <path in sandbox>   e.g. /download result.txt"
    try:
        return f"Saved to {sb.download(parts[1].strip(), dest_dir)}"
    except FileNotFoundError:
        return f"Not found in the sandbox: {parts[1].strip()}  (try /ls)"
    except PermissionError as e:
        return f"Not allowed: {e}"
    except Exception as e:
        return f"Download failed: {e}"


def sync_outputs(sb, dest_dir, seen, show=print, on_status=None):
    """Copy new or changed files from the sandbox's outputs/ folder to dest_dir. Returns the saved paths."""
    saved = []
    try:
        current = sb.list_files("outputs")
    except Exception as e:  # never let a sync problem break the conversation
        show(f"  (could not check outputs/: {e})")
        return saved
    changed = []
    for path, sig in current.items():
        if seen.get(path) == sig:
            continue
        rel = posixpath.relpath(path, "outputs")
        if rel.startswith("..") or rel == "." or rel.startswith("/") or "\\" in rel:
            continue
        changed.append((path, sig, rel))
    if not changed:
        return saved

    if on_status is not None:
        on_status(f"Syncing {len(changed)} output file{'s' if len(changed) != 1 else ''}...")

    batch_ok = False
    if hasattr(sb, "download_batch") and len(changed) > 3:
        try:
            sig_by_path = {path: sig for path, sig, _ in changed}
            downloaded = sb.download_batch([path for path, _, _ in changed], dest_dir, base_folder="outputs")
            for path, out in downloaded.items():
                if path in sig_by_path:
                    seen[path] = sig_by_path[path]
                saved.append(out)
                show(f"  saved to {out}")
            batch_ok = True
        except Exception as e:
            show(f"  (could not batch-download outputs/: {e}; falling back per file)")

    if not batch_ok:
        for path, sig, rel in changed:
            try:
                out = sb.download(path, Path(dest_dir) / Path(rel).parent)
            except Exception as e:
                show(f"  (could not download {path}: {e})")
                continue
            seen[path] = sig
            saved.append(out)
            show(f"  saved to {out}")
    return saved


def parse_args(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--file", help="local file to upload into the sandbox")
    ap.add_argument("--thread", default=config.env("THREAD", "default"), help="conversation id; reuse it to resume")
    ap.add_argument("--db", default=config.env("DATABASE_URL") or config.env("CHECKPOINT_DB"), help="PostgreSQL connection string where checkpoints are saved")
    ap.add_argument("--backend", default=config.env("SANDBOX_BACKEND", "auto"), choices=["auto", "docker", "local", "daytona"])
    ap.add_argument("--image", default=config.env("DOCKER_IMAGE", "python:3.12-slim"), help="Docker image (needs your parsers, e.g. pypdf)")
    ap.add_argument("--download-dir", default=config.env("DOWNLOAD_DIR", "downloads"), help="where /download saves files")
    ap.add_argument("--auto-download", action=argparse.BooleanOptionalAction, default=config.env_bool("AUTO_DOWNLOAD", True),
                    help="copy files the agent saves in outputs/ to --download-dir after each answer")
    ap.add_argument("--approve", action="store_true", default=config.env_bool("APPROVE"), help="ask before every bash command")
    ap.add_argument("--auto-stop-minutes", type=int, default=config.env_int("DAYTONA_AUTO_STOP_MINUTES", 60), help="Daytona: idle minutes before the sandbox is stopped and deleted")
    ap.add_argument("--max-steps", type=int, default=config.env_int("MAX_STEPS", 0), help="0 = no limit")
    return ap.parse_args(argv)


def main():
    configure_tracing()
    a = parse_args()

    if a.backend == "daytona":
        from sandboxes import DaytonaSandbox
        sb = DaytonaSandbox(auto_stop_minutes=a.auto_stop_minutes)
    else:
        sb = Sandbox(Path("workspaces") / a.thread, a.backend, image=a.image)  # one workspace per thread
    print(f"sandbox: {sb.backend} | thread: {a.thread} | db: {a.db}")
    if sb.backend == "local":
        print("WARNING: local backend is not isolated. Use Docker or Daytona, or pass --approve.")

    try:
        if not a.db:
            raise SystemExit("Missing DATABASE_URL / --db PostgreSQL connection string.")
        with PostgresSaver.from_conn_string(a.db) as checkpointer:
            checkpointer.setup()
            llm = make_llm()
            graph = build_graph(llm, sb, checkpointer, a.approve)
            cfg = run_config(
                {"configurable": {"thread_id": a.thread}, "recursion_limit": a.max_steps if a.max_steps > 0 else 10**9},
                run_name="agent-sandbox-cli",
                tags=[f"backend:{sb.backend}"],
                metadata={"thread_id": a.thread, "sandbox_backend": sb.backend},
            )
            saved = graph.get_state(cfg).values.get("messages", [])
            if saved:
                print(f"Resumed thread with {len(saved)} saved messages.")
            first = ""
            if a.file:
                path = sb.upload(a.file)
                print(f"Uploaded to sandbox: {path}")
                first = f"[System note: the user uploaded a file, available in the sandbox at {path}]\n"
            seen = {}
            if a.auto_download:  # files already there are not re-copied
                try:
                    seen = sb.list_files("outputs")
                except Exception:
                    pass
            print("Step limit: " + (str(a.max_steps) if a.max_steps > 0 else "none (press Ctrl+C to stop a run)"))
            print("Ask a question. Commands: /download <path>, /ls [dir], /quit")
            while True:
                q = input("you> ").strip()
                if q in ("/quit", "/exit"):
                    if sb.backend == "daytona" and input(
                            "The Daytona sandbox and its files will be deleted. Did you /download what you need? Quit? [y/N] "
                    ).strip().lower() != "y":
                        continue
                    break
                if q.startswith("/download"):
                    print(handle_download(sb, q, a.download_dir))
                    continue
                if q.startswith("/ls"):
                    target = q[3:].strip()
                    print(sb.run("ls -la " + shlex.quote(target) if target else "ls -la"))
                    continue
                if q:
                    print(f"assistant> {ask(graph, cfg, first + q, llm=llm)}")
                    first = ""
                    if a.auto_download:
                        sync_outputs(sb, a.download_dir, seen)
    finally:
        if hasattr(sb, "close"):
            sb.close()


if __name__ == "__main__":
    main()
