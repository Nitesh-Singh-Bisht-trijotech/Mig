"""Layer 3 E2E evaluation harness with LLM-as-judge scoring and production metrics."""
import argparse, json, math, tempfile, time
from pathlib import Path
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.errors import GraphRecursionError
from .graph import build_graph, synthesize_partial_answer
from .prompt import load_system_prompt
from sandboxes import Sandbox
from .skills_loader import DEFAULT_SKILLS_ROOT

DEFAULT_TASKS = [
    {
        "id": "csv-aggregate",
        "prompt": "Create a file data.csv with 3 rows of numbers and compute their sum using python.",
        "criteria": "Creates data.csv and accurately reports the sum of the 3 rows.",
    },
    {
        "id": "script-test",
        "prompt": "Write a Python function fib(n) in fib.py and verify fib(10) == 55.",
        "criteria": "Writes fib.py and runs a verification showing fib(10) == 55.",
    },
    {
        "id": "surgical-edit",
        "prompt": "Create config.py with DEBUG=True and PORT=8000, then use edit_file to change DEBUG=False.",
        "criteria": "Uses edit_file cleanly so config.py ends with DEBUG=False and PORT=8000.",
    },
    {
        "id": "grep-search",
        "prompt": "Create notes/a.txt and notes/b.txt with one containing 'SECRET_TOKEN=42', then find it with grep.",
        "criteria": "Locates 'SECRET_TOKEN=42' in the right file using grep.",
    },
    {
        "id": "subagent-delegate",
        "prompt": "Use delegate_task to inspect the workspace and summarize what files exist.",
        "criteria": "Delegates the exploration and returns a concise summary.",
    },
]


def load_migration_eval_tasks(questions_path: Path | None = None) -> list[dict]:
    """Parse markdown evaluation table from skills/evals/questions.md."""
    p = Path(questions_path) if questions_path else (DEFAULT_SKILLS_ROOT / "evals" / "questions.md")
    if not p.is_file():
        return []
    tasks = []
    for line in p.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        parts = [c.strip() for c in line.strip("|").split("|")]
        if len(parts) < 3 or not parts[0].isdigit():
            continue
        qid = parts[0]
        question = parts[1].strip('"').strip("'")
        expected = parts[2]
        tasks.append({
            "id": f"mig-{qid.zfill(2)}",
            "prompt": question,
            "criteria": f"{expected}. Must cite verified skill sources/SAP Notes and follow BW-to-BDC guardrails.",
        })
    return tasks


class _DryRunLLM:
    def bind_tools(self, tools):
        return self

    def invoke(self, messages):
        last = messages[-1]
        if getattr(last, "type", "") == "human" and "Score the agent" in str(last.content):
            return AIMessage(content='{"score": 5, "reason": "Dry-run pass"}')
        return AIMessage(content="Dry-run completed task.", usage_metadata={"input_tokens": 50, "output_tokens": 20, "total_tokens": 70})


def _judge(llm, task, answer: str) -> tuple[int, str]:
    prompt = (
        f"Score the agent's answer from 1 (failed) to 5 (complete & accurate).\n"
        f"Task: {task['prompt']}\nCriteria: {task['criteria']}\nAnswer: {answer}\n"
        'Respond strictly as JSON: {"score": <1-5>, "reason": "..."}'
    )
    resp = llm.invoke([SystemMessage("You are a strict engineering evaluator."), HumanMessage(prompt)])
    try:
        data = json.loads(str(resp.content).strip())
        return int(data.get("score", 1)), str(data.get("reason", ""))
    except Exception:
        return 1, f"Unparseable judge output: {str(resp.content)[:120]}"


def run_eval(tasks, llm, max_steps=25):
    results = []
    tool_errors = {}
    tool_calls_total = {}
    for task in tasks:
        with tempfile.TemporaryDirectory(prefix="eval_ws_") as tmp:
            sb = Sandbox(Path(tmp), backend="local", timeout=30)
            graph = build_graph(llm, sb, InMemorySaver())
            cfg = {"configurable": {"thread_id": task["id"]}, "recursion_limit": max_steps}
            t0 = time.monotonic()
            iterations = 0
            tokens = 0
            answer = ""
            loop_hit = False
            tc_names = {}
            try:
                for update in graph.stream({"messages": [HumanMessage(task["prompt"])]}, cfg, stream_mode="updates"):
                    for node, out in update.items():
                        if node == "agent":
                            iterations += 1
                        for m in out["messages"]:
                            if m.type == "ai":
                                um = getattr(m, "usage_metadata", None) or {}
                                tokens += int(um.get("input_tokens") or 0) + int(um.get("output_tokens") or 0)
                                for tc in m.tool_calls or []:
                                    tc_names[tc["id"]] = tc["name"]
                                    tool_calls_total[tc["name"]] = tool_calls_total.get(tc["name"], 0) + 1
                                if not m.tool_calls and m.content:
                                    answer = str(m.content)
                            elif m.type == "tool":
                                tname = tc_names.get(m.tool_call_id, "tool")
                                if str(m.content).startswith("error:"):
                                    tool_errors[tname] = tool_errors.get(tname, 0) + 1
            except GraphRecursionError:
                loop_hit = True
                msgs = graph.get_state(cfg).values.get("messages", [])
                answer = synthesize_partial_answer(llm, msgs, load_system_prompt(), f"max steps ({max_steps})")
            latency = time.monotonic() - t0
            score, reason = _judge(llm, task, answer)
            results.append({
                "id": task["id"],
                "score": score,
                "reason": reason,
                "iterations": iterations,
                "tokens": tokens,
                "latency_s": round(latency, 3),
                "loop_hit": loop_hit,
            })

    latencies = sorted(r["latency_s"] for r in results)
    p95_idx = max(0, math.ceil(0.95 * len(latencies)) - 1) if latencies else 0
    summary = {
        "tasks": len(results),
        "pass_rate": round(sum(1 for r in results if r["score"] >= 4) / max(1, len(results)), 3),
        "loop_rate": round(sum(1 for r in results if r["loop_hit"]) / max(1, len(results)), 3),
        "avg_tokens": round(sum(r["tokens"] for r in results) / max(1, len(results)), 1),
        "p95_latency_s": latencies[p95_idx] if latencies else 0.0,
        "tool_error_rate": {
            k: round(tool_errors.get(k, 0) / v, 3) for k, v in tool_calls_total.items()
        },
        "results": results,
    }
    return summary


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="Run with an offline fake LLM")
    ap.add_argument("--suite", default="coding", choices=["coding", "migration", "all"], help="Evaluation suite to run")
    ap.add_argument("--max-steps", type=int, default=25)
    args = ap.parse_args()
    if args.dry_run:
        llm = _DryRunLLM()
    else:
        from .qa import make_llm
        llm = make_llm()
    if args.suite == "migration":
        tasks = load_migration_eval_tasks()
    elif args.suite == "all":
        tasks = DEFAULT_TASKS + load_migration_eval_tasks()
    else:
        tasks = DEFAULT_TASKS
    print(json.dumps(run_eval(tasks, llm, max_steps=args.max_steps), indent=2))
