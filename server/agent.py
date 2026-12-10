"""Harness: the loop that connects the model to the sandbox through tools.
Uses DeepSeek's OpenAI-compatible chat completions API."""
import argparse, itertools, json
import config  # loads .env
from sandbox import Sandbox
import config  # loads .env
from prompt import load_system_prompt
from sandbox import Sandbox

MODEL = config.env("LLM_MODEL") or config.env("DEEPSEEK_MODEL", "deepseek-v4-pro")  # or "deepseek-flash" (cheaper, faster)
BASE_URL = config.env("LLM_BASE_URL") or config.env("DEEPSEEK_BASE_URL", "https://api.deepseek.com")
SYSTEM = ("You are a coding agent. Work inside the sandbox workspace using the tools. "
          "Write files, run them, read the output, fix errors, and test your work. "
          "When finished, reply with a short summary and no tool call.")



def _tool(name, description, properties, required):
    return {"type": "function", "function": {"name": name, "description": description,
            "parameters": {"type": "object", "properties": properties, "required": required}}}


S = {"type": "string"}
TOOLS = [
    _tool("bash", "Run a bash command in the sandbox workspace.", {"command": S}, ["command"]),
    _tool("write_file", "Create or overwrite a file in the workspace.", {"path": S, "content": S}, ["path", "content"]),
    _tool("read_file", "Read a file from the workspace.", {"path": S}, ["path"]),
]


def dispatch(sb, name, args, approve):
    """The harness is the only thing that touches the sandbox, so policy lives here."""
    try:
        if name == "bash":
            if approve:
                ok = approve(args["command"]) if callable(approve) else input(f"Run `{args['command']}`? [y/N] ").lower() == "y"
                if not ok:
                    return "denied by user"
            return sb.run(args["command"])
        if name == "write_file":
            return sb.write_file(args["path"], args["content"])
        if name == "read_file":
            return sb.read_file(args["path"], args.get("start_line"), args.get("end_line"))
        if name == "edit_file":
            return sb.edit_file(args["path"], args["target"], args["replacement"])
        if name == "list_dir":
            return sb.list_dir(args.get("path", "."))
        if name == "grep":
            return sb.grep(args["pattern"], args.get("path", "."))
        return f"error: unknown tool {name}"
    except Exception as e:  # report errors to the model instead of crashing
        return f"error: {e}"


def agent_loop(client, sb, task, approve=False, max_turns=0, model=MODEL, log=print):
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": task}]
    for _ in (range(max_turns) if max_turns > 0 else itertools.count()):  # 0 = no limit
        resp = client.chat.completions.create(model=model, messages=messages, tools=TOOLS, max_tokens=4096)
        choice = resp.choices[0]
        msg = choice.message
        # Keep the full assistant message (including any reasoning_content) for the next request.
        messages.append(msg.model_dump(exclude_none=True))
        if msg.content:
            log(f"[model] {msg.content}")
        if not msg.tool_calls:
            return choice.finish_reason, messages
        for tc in msg.tool_calls:
            try:
                args = json.loads(tc.function.arguments or "{}")
                log(f"[tool] {tc.function.name} {args}")
                out = dispatch(sb, tc.function.name, args, approve)
            except json.JSONDecodeError:
                out = "error: tool arguments were not valid JSON"
            log(f"[result] {out[:300]}")
            messages.append({"role": "tool", "tool_call_id": tc.id, "content": out})  # results use role "tool"
    return "max_turns", messages


if __name__ == "__main__":
    from openai import OpenAI
    ap = argparse.ArgumentParser()
    ap.add_argument("task")
    ap.add_argument("--workspace", default="workspace")
    ap.add_argument("--backend", default=config.env("SANDBOX_BACKEND", "auto"), choices=["auto", "docker", "local", "daytona"])
    ap.add_argument("--approve", action="store_true", default=config.env_bool("APPROVE"), help="ask before every bash command")
    a = ap.parse_args()
    if a.backend == "daytona":
        from sandbox_daytona import DaytonaSandbox  # needs `pip install daytona` + DAYTONA_API_KEY
        sb = DaytonaSandbox()
    else:
        sb = Sandbox(a.workspace, a.backend, image=config.env("DOCKER_IMAGE", "python:3.12-slim"))
    print(f"model: {MODEL} | sandbox backend: {sb.backend} | workspace: {sb.workspace}")
    if sb.backend == "local":
        print("WARNING: local backend is not isolated. Install Docker for real isolation.")
    client = OpenAI(api_key=config.require("LLM_API_KEY"), base_url=BASE_URL)
    try:
        reason, _ = agent_loop(client, sb, a.task, a.approve, max_turns=config.env_int("MAX_STEPS", 0))
        print(f"finished: {reason}")
    finally:
        if hasattr(sb, "close"):
            sb.close()  # delete the remote sandbox even if the loop crashes
