"""Runs questions in worker threads, owns sandboxes, approvals and the event stream."""
import hashlib, json, logging, re, secrets, threading, time, urllib.request
from collections import deque
from pathlib import Path
from langchain_core.messages import AIMessage, HumanMessage
from langgraph.errors import GraphRecursionError
from .db import (
    append_chat_message,
    copy_chat_messages,
    iter_file_blobs,
    list_chat_messages,
    save_file_blobs,
    update_chat_tool_result,
)
from core.graph import AUTO_NUDGE_TEXT, build_graph, synthesize_partial_answer
from core.prompt import load_system_prompt
from core.qa import repair_dangling, sync_outputs
from sandboxes import Sandbox
from core.tracing import run_config

NOTE_RE = re.compile(r"^\[System note:.*?\]\n", re.S)
SUMMARY_MARKER = "[Earlier conversation summary]"
COMPACTED_NOTICE = (
    "Earlier messages in this conversation were compacted into a summary to stay within the context window."
)
ALERT_LOG = logging.getLogger("agent.alerts")


class DBIdempotencyStore:
    """SQLite-backed dict-like store for tool_call_id idempotency across server restarts."""
    def __init__(self, db, conv_id: str):
        self.db = db
        self.conv_id = conv_id

    def __contains__(self, tool_call_id: str) -> bool:
        return bool(self.db.one(
            "SELECT 1 FROM tool_idempotency WHERE conv_id=? AND tool_call_id=?",
            (self.conv_id, tool_call_id),
        ))

    def __getitem__(self, tool_call_id: str) -> str:
        row = self.db.one(
            "SELECT result FROM tool_idempotency WHERE conv_id=? AND tool_call_id=?",
            (self.conv_id, tool_call_id),
        )
        if row is None:
            raise KeyError(tool_call_id)
        return row["result"]

    def __setitem__(self, tool_call_id: str, result: str) -> None:
        self.db.exec(
            "INSERT INTO tool_idempotency(conv_id, tool_call_id, result, created) VALUES (?,?,?,?) "
            "ON CONFLICT(conv_id, tool_call_id) DO UPDATE SET result=EXCLUDED.result, created=EXCLUDED.created",
            (self.conv_id, tool_call_id, str(result), time.time()),
        )


def _send_alert_webhook(url: str, payload: dict) -> None:
    def _post():
        try:
            data = json.dumps(payload).encode("utf-8")
            req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"}, method="POST")
            urllib.request.urlopen(req, timeout=5)
        except Exception:
            pass
    threading.Thread(target=_post, daemon=True).start()


class Busy(Exception):
    def __init__(self, msg, status=409):
        super().__init__(msg)
        self.status = status


def text_of(content):
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "".join(p.get("text", "") if isinstance(p, dict) and p.get("type", "text") == "text" else (str(p) if not isinstance(p, dict) else "") for p in content)
    return str(content or "")


def images_of(content):
    if not isinstance(content, list):
        return []
    out = []
    for p in content:
        if isinstance(p, dict) and p.get("type") == "image_url":
            url = (p.get("image_url") or {}).get("url")
            if isinstance(url, str):
                out.append(url)
    return out


def clip(s, n=4000):
    return s if len(s) <= n else s[:n] + f"\n...[{len(s) - n} more characters]"


def clip_args(args):
    return {k: clip(v, 1500) if isinstance(v, str) else v for k, v in (args or {}).items()}


def _sync_and_persist_outputs(db, cid, sb, out_dir, seen, show, on_status=None):
    """Sync new/changed sandbox outputs to out_dir and persist their bytes in PostgreSQL."""
    saved = sync_outputs(sb, out_dir, seen, show, on_status=on_status)
    if not saved:
        return []
    blob_items = []
    rel_paths = []
    out_root = Path(out_dir).resolve()
    for p in saved:
        rel = p.resolve().relative_to(out_root).as_posix()
        blob_items.append((rel, p.read_bytes(), p.stat().st_mtime))
        rel_paths.append(rel)
    if on_status is not None:
        on_status(f"Saving {len(saved)} output file{'s' if len(saved) != 1 else ''}...")
    save_file_blobs(db, cid, "outputs", blob_items)
    return rel_paths


def _restore_outputs_if_needed(db, cid, entry, emit):
    """Restore previously persisted outputs/ from PostgreSQL when a sandbox is new or recovered.
    Seeds entry.seen so unchanged restored files are not immediately re-downloaded/re-inserted."""
    sb = entry.sb
    sb_rec = getattr(sb, "recoveries", 0)
    if entry.restored_recovery == sb_rec:
        return 0
    if not hasattr(sb, "upload_batch"):
        entry.restored_recovery = sb_rec
        return 0
    out_blobs = iter_file_blobs(db, cid, "outputs")
    if not out_blobs:
        entry.restored_recovery = sb_rec
        return 0
    emit("status", {"text": f"Restoring {len(out_blobs)} existing output file{'s' if len(out_blobs) != 1 else ''}..."})
    try:
        restored = sb.upload_batch(out_blobs, base_folder="outputs")
    except Exception as e:
        emit("notice", {"text": f"Could not restore previous outputs into the sandbox: {str(e)[:200]}"})
        return 0
    # Mark restored only after upload succeeds; seed entry.seen with remote signatures.
    entry.restored_recovery = sb_rec
    entry.seen.clear()
    restored_paths = {f"outputs/{rel.replace(chr(92), '/')}" for rel, _ in out_blobs}
    try:
        current = sb.list_files("outputs")
        for path, sig in current.items():
            if path in restored_paths:
                entry.seen[path] = sig
    except Exception:
        pass
    return restored


def default_llm_factory():
    cache = {}
    def make(model=None, thinking=False):
        key = (model, bool(thinking))
        if key not in cache:
            from core.qa import make_llm
            cache[key] = make_llm(model=model, thinking=thinking)
        return cache[key]
    return make


def make_sandbox(s, cid):
    if s.backend == "daytona":
        from sandboxes import DaytonaSandbox
        return DaytonaSandbox(timeout=s.exec_timeout, auto_stop_minutes=s.auto_stop_minutes)
    sb = Sandbox(Path(s.data_dir) / "workspaces" / cid, s.backend, timeout=s.exec_timeout, image=s.image)
    if sb.backend == "local" and not s.allow_local:
        raise RuntimeError("The local sandbox is disabled on this server because it is not isolated. "
                           "Use SANDBOX_BACKEND=daytona or docker (or set ALLOW_LOCAL_BACKEND=true for single-user use).")
    return sb


class Approvals:
    """Lets a worker thread wait for the user's Approve/Deny click, with optional per-conversation session allow."""
    def __init__(self, timeout):
        self.timeout, self.pending, self.session_allowed, self.lock = timeout, {}, set(), threading.Lock()

    def request(self, user_id, announce, cancel, conv_id=None):
        if conv_id is not None:
            with self.lock:
                if (user_id, conv_id) in self.session_allowed:
                    return True
        aid, rec = secrets.token_urlsafe(8), {"user": user_id, "conv": conv_id, "event": threading.Event(), "ok": False}
        with self.lock:
            self.pending[aid] = rec
        announce(aid)
        deadline = time.time() + self.timeout
        try:
            while time.time() < deadline and not cancel.is_set():
                if rec["event"].wait(0.25):
                    return rec["ok"]
            return False  # timed out or run stopped: deny
        finally:
            with self.lock:
                self.pending.pop(aid, None)

    def resolve(self, aid, user_id, ok, scope="once"):
        with self.lock:
            rec = self.pending.get(aid)
            if not rec or rec["user"] != user_id:
                return False
            if ok and scope == "session" and rec["conv"] is not None:
                self.session_allowed.add((user_id, rec["conv"]))
        rec["ok"] = ok
        rec["event"].set()
        return True


class Entry:
    def __init__(self, sb):
        self.sb, self.uploaded, self.seen, self.last, self.idempotency = sb, set(), {}, time.time(), {}
        self.restored_recovery = -1


class Registry:
    """One sandbox per conversation, created lazily and closed when idle."""
    def __init__(self):
        self.entries, self.lock = {}, threading.Lock()

    def get(self, cid, factory):
        with self.lock:
            e = self.entries.get(cid)
        if e is None:
            e = Entry(factory())
            with self.lock:
                self.entries[cid] = e
        e.last = time.time()
        return e

    def drop(self, cid):
        with self.lock:
            e = self.entries.pop(cid, None)
        if e and hasattr(e.sb, "close"):
            try:
                e.sb.close()
            except Exception:
                pass

    def forget_upload(self, cid, name):
        e = self.entries.get(cid)
        if e:
            e.uploaded.discard(name)

    def reap(self, idle_seconds, busy):
        now = time.time()
        for cid, e in list(self.entries.items()):
            if cid not in busy and now - e.last > idle_seconds:
                self.drop(cid)

    def close_all(self):
        for cid in list(self.entries):
            self.drop(cid)


def _budget_exceeded(uncached_in_tokens: int, in_tokens: int, out_tokens: int, max_run_tokens: int) -> str | None:
    """Enforce MAX_RUN_TOKENS on uncached input + output tokens, with a 4x raw safety cap."""
    if max_run_tokens <= 0:
        return None
    uncached_total = uncached_in_tokens + out_tokens
    raw_total = in_tokens + out_tokens
    if uncached_total > max_run_tokens:
        return f"token budget exceeded (uncached {uncached_total} > {max_run_tokens}; raw total {raw_total})"
    raw_cap = max_run_tokens * 4
    if raw_total > raw_cap:
        return f"raw token safety cap exceeded ({raw_total} > {raw_cap}; uncached {uncached_total})"
    return None


class Runner:
    def __init__(self, settings, db, saver, llm_factory):
        self.s, self.db, self.saver, self.llm_factory = settings, db, saver, llm_factory
        self.registry, self.approvals = Registry(), Approvals(settings.approval_timeout)
        self.running, self.lock = {}, threading.Lock()   # conv_id -> {user_id, cancel, events, listeners}

    def busy_ids(self):
        with self.lock:
            return set(self.running)

    def is_running(self, cid, user_id):
        with self.lock:
            r = self.running.get(cid)
            return bool(r and r["user_id"] == user_id)

    def _emit(self, cid, name, payload):
        with self.lock:
            r = self.running.get(cid)
            if not r:
                return
            r["events"].append((name, payload))
            listeners = list(r["listeners"])
        for loop, queue in listeners:
            try:
                loop.call_soon_threadsafe(queue.put_nowait, (name, payload))
            except RuntimeError:
                pass   # client disconnected or server shutting down

    def subscribe(self, cid, user_id, loop, queue):
        with self.lock:
            r = self.running.get(cid)
            if not r or r["user_id"] != user_id:
                return None
            r["listeners"].add((loop, queue))
            return list(r["events"])

    def unsubscribe(self, cid, loop, queue):
        with self.lock:
            r = self.running.get(cid)
            if r:
                r["listeners"].discard((loop, queue))

    def start(self, conv, user_id, text, approve, max_steps, loop, queue, images=None, model=None, thinking=False):
        cid = conv["id"]
        with self.lock:
            if cid in self.running:
                raise Busy("This conversation is already working on a question.")
            if sum(1 for r in self.running.values() if r["user_id"] == user_id) >= self.s.max_runs_per_user:
                raise Busy("Too many conversations running at once. Wait for one to finish.", 429)
            cancel = threading.Event()
            self.running[cid] = {
                "user_id": user_id,
                "cancel": cancel,
                "events": [],
                "listeners": {(loop, queue)},
            }
        emit = lambda name, payload: self._emit(cid, name, payload)
        threading.Thread(
            target=self._work,
            args=(conv, user_id, text, approve, max_steps, cancel, emit, images or [], model, thinking),
            daemon=True,
        ).start()
        return cancel

    def stop(self, cid, user_id):
        with self.lock:
            r = self.running.get(cid)
        if r and r["user_id"] == user_id:
            r["cancel"].set()
            return True
        return False

    def stop_all(self):
        with self.lock:
            cancels = [r["cancel"] for r in self.running.values()]
        for c in cancels:
            c.set()

    def _make_llm(self, model=None, thinking=False):
        try:
            return self.llm_factory(model=model, thinking=thinking)
        except TypeError:
            return self.llm_factory()

    def _work(self, conv, user_id, text, approve, max_steps, cancel, emit, images=None, model=None, thinking=False):
        cid = conv["id"]
        try:
            self._run(conv, user_id, text, approve, max_steps, cancel, emit, images or [], model, thinking)
        except (Exception, SystemExit) as e:   # SystemExit: config.require() on a missing API key
            emit("error", {"message": (str(e) or type(e).__name__)[:400]})
        finally:
            emit("done", {})
            with self.lock:
                self.running.pop(cid, None)

    def _build_system_prompt(self, conv, user_id):
        parts = [load_system_prompt()]
        prefs = self.db.one("SELECT custom_instructions, memory FROM user_settings WHERE user_id=?", (user_id,))
        if prefs:
            if prefs["custom_instructions"].strip():
                parts.append(f"## User Custom Instructions\n{prefs['custom_instructions'].strip()}")
            if prefs["memory"].strip():
                parts.append(f"## Remembered User Context\n{prefs['memory'].strip()}")
        if conv.get("project_id"):
            proj = self.db.one("SELECT name, system_prompt FROM projects WHERE id=? AND user_id=?", (conv["project_id"], user_id))
            if proj and proj["system_prompt"].strip():
                parts.append(f"## Project Instructions ({proj['name']})\n{proj['system_prompt'].strip()}")
        return "\n\n".join(parts)

    def _run(self, conv, user_id, text, approve, max_steps, cancel, emit, images=None, model=None, thinking=False):
        cid, db, s = conv["id"], self.db, self.s
        now = time.time()
        if conv["title"] == "New chat":
            db.exec("UPDATE conversations SET title=? WHERE id=?", (text.strip()[:48] or "New chat", cid))
        db.exec("UPDATE conversations SET updated=? WHERE id=?", (now, cid))

        emit("status", {"text": "Preparing the sandbox..."})
        entry = self.registry.get(cid, lambda: make_sandbox(s, cid))
        sb, up_dir, out_dir = entry.sb, Path(s.data_dir) / "uploads" / cid, Path(s.data_dir) / "outputs" / cid
        try:
            for rel_path, content in iter_file_blobs(db, cid, "uploads"):
                if rel_path not in entry.uploaded:
                    local_path = up_dir / rel_path
                    local_path.parent.mkdir(parents=True, exist_ok=True)
                    local_path.write_bytes(content)
                    sb.upload(local_path)
                    entry.uploaded.add(rel_path)
            if up_dir.is_dir():
                for p in sorted(up_dir.iterdir()):
                    if p.is_file() and p.name not in entry.uploaded:
                        sb.upload(p)
                        entry.uploaded.add(p.name)
            restored_outputs = _restore_outputs_if_needed(db, cid, entry, emit)
            new = [r["name"] for r in db.all("SELECT name FROM files WHERE conv_id=? AND announced=0", (cid,))]
            notes = []
            if new:
                notes.append("the user uploaded files, available in the sandbox at " +
                             ", ".join(f"uploads/{n}" for n in new))
                db.exec("UPDATE files SET announced=1 WHERE conv_id=?", (cid,))
            if restored_outputs:
                notes.append(f"{restored_outputs} previously generated output file{'s' if restored_outputs != 1 else ''} "
                             "from earlier turns were restored into outputs/ in the sandbox")
            prefix = f"[System note: {'; '.join(notes)}]\n" if notes else ""

            def approver(command):
                return self.approvals.request(user_id, lambda aid: emit("approval_request", {"id": aid, "command": command}), cancel, conv_id=cid)

            def save_artifact(id, title, type, language, content):
                row = db.one("SELECT COALESCE(MAX(version), 0) AS v FROM artifacts WHERE conv_id=? AND id=?", (cid, id))
                version = (row["v"] if row else 0) + 1
                created_at = time.time()
                db.exec(
                    "INSERT INTO artifacts(id, conv_id, title, type, language, content, version, created) VALUES (?,?,?,?,?,?,?,?)",
                    (id, cid, title, type, language, content, version, created_at),
                )
                append_chat_message(db, cid, {
                    "kind": "artifact",
                    "id": id,
                    "title": title,
                    "type": type,
                    "language": language,
                    "version": version,
                })
                emit("artifact", {
                    "id": id,
                    "title": title,
                    "type": type,
                    "language": language,
                    "content": content,
                    "version": version,
                    "created": created_at,
                })
                return version

            system_prompt = self._build_system_prompt(conv, user_id)
            used_model = model or (self.s.available_models[0] if self.s.available_models else "default")
            llm = self._make_llm(model, thinking)
            idempotency_store = DBIdempotencyStore(db, cid)
            graph = build_graph(
                llm,
                sb,
                self.saver,
                approver if approve else False,
                system=system_prompt,
                on_artifact=save_artifact,
                idempotency_store=idempotency_store,
            )
            cfg = run_config(
                {"configurable": {"thread_id": cid}, "recursion_limit": 10 ** 9 if max_steps <= 0 else max_steps},
                run_name="agent-sandbox-web",
                tags=[f"model:{used_model}", f"backend:{s.backend}"] + (["thinking"] if thinking else []),
                metadata={
                    "conversation_id": cid,
                    "user_id": user_id,
                    "model": used_model,
                    "thinking": bool(thinking),
                    "sandbox_backend": s.backend,
                    "project_id": conv.get("project_id"),
                },
            )
            self._ensure_transcript_backfilled(cid)
            user_entry = {"kind": "user", "text": text}
            if images:
                user_entry["images"] = images
            append_chat_message(db, cid, user_entry)

            if images:
                content = [{"type": "text", "text": prefix + text}] + [
                    {"type": "image_url", "image_url": {"url": img}} for img in images
                ]
                human_msg = HumanMessage(content=content)
            else:
                human_msg = HumanMessage(prefix + text)
            emit("status", {"text": "Working..."})
            streamed_text = False
            streamed_thought = False
            pending_tools = set()
            in_tokens = 0
            uncached_in_tokens = 0
            cache_read_tokens = 0
            out_tokens = 0
            iterations = 0
            tool_calls_count = 0
            tool_errors = {}
            loop_hit = 0
            t0 = time.monotonic()
            run_timeout = getattr(s, "run_timeout_seconds", 0)
            deadline = t0 + run_timeout if run_timeout > 0 else None
            max_run_tokens = getattr(s, "max_run_tokens", 0)
            loop_threshold = getattr(s, "loop_repeat_threshold", 0)
            recent_fps = deque(maxlen=loop_threshold) if loop_threshold > 0 else None
            tc_names = {}
            stop_reason = None
            final_status = "completed"
            try:
                for mode, payload in graph.stream(
                    {"messages": [human_msg]},
                    cfg,
                    stream_mode=["messages", "updates"],
                ):
                    if deadline is not None and time.monotonic() > deadline:
                        stop_reason = f"wall-clock timeout ({run_timeout}s)"
                        break
                    if mode == "messages":
                        chunk, meta = payload
                        if "internal:compact" in (meta.get("tags") or ()):
                            continue
                        if meta.get("langgraph_node") == "agent" and getattr(chunk, "type", "") in ("AIMessageChunk", "ai"):
                            reasoning = (getattr(chunk, "additional_kwargs", None) or {}).get("reasoning_content")
                            if isinstance(reasoning, str) and reasoning and (streamed_thought or reasoning.strip()):
                                emit("thought_delta", {"text": reasoning})
                                streamed_thought = True
                            delta = text_of(getattr(chunk, "content", ""))
                            if delta and (streamed_text or delta.strip()):
                                emit("answer_delta", {"text": delta})
                                streamed_text = True
                    elif mode == "updates":
                        for node, out in payload.items():
                            if node == "agent":
                                iterations += 1
                            for m in out["messages"]:
                                self._emit_message(m, emit, streamed_text, streamed_thought)
                                if m.type == "ai":
                                    ai_text = text_of(m.content)
                                    if m.tool_calls:
                                        if ai_text.strip():
                                            append_chat_message(db, cid, {"kind": "thought", "text": ai_text.strip()})
                                        for tc in m.tool_calls:
                                            tc_id = tc["id"]
                                            tc_names[tc_id] = tc["name"]
                                            tool_calls_count += 1
                                            pending_tools.add(tc_id)
                                            append_chat_message(
                                                db,
                                                cid,
                                                {"kind": "tool", "id": tc_id, "name": tc["name"], "args": clip_args(tc["args"])},
                                                item_key=tc_id,
                                            )
                                    elif ai_text.strip():
                                        append_chat_message(db, cid, {"kind": "assistant", "text": ai_text})
                                    um = getattr(m, "usage_metadata", None) or {}
                                    call_in = int(um.get("input_tokens") or 0)
                                    call_out = int(um.get("output_tokens") or 0)
                                    call_cache_read = int((um.get("input_token_details") or {}).get("cache_read") or 0)
                                    in_tokens += call_in
                                    out_tokens += call_out
                                    cache_read_tokens += call_cache_read
                                    uncached_in_tokens += max(0, call_in - call_cache_read)
                                elif m.type == "tool":
                                    tname = tc_names.get(m.tool_call_id, "tool")
                                    content_str = text_of(m.content)
                                    pending_tools.discard(m.tool_call_id)
                                    update_chat_tool_result(db, cid, m.tool_call_id, clip(content_str))
                                    if content_str.startswith("error:"):
                                        tool_errors[tname] = tool_errors.get(tname, 0) + 1
                                    if recent_fps is not None:
                                        fp = hashlib.sha256(f"{tname}:{content_str[:500]}".encode()).hexdigest()
                                        recent_fps.append(fp)
                                        if len(recent_fps) == loop_threshold and len(set(recent_fps)) == 1:
                                            loop_hit = 1
                                            stop_reason = f"repeated identical '{tname}' output {loop_threshold} times"
                            if node == "agent":
                                streamed_text = False
                                streamed_thought = False
                                reason = _budget_exceeded(uncached_in_tokens, in_tokens, out_tokens, max_run_tokens)
                                if reason:
                                    stop_reason = reason
                            elif node == "tools":
                                mid_saved = _sync_and_persist_outputs(
                                    db, cid, sb, out_dir, entry.seen, lambda _: None,
                                    on_status=lambda msg: emit("status", {"text": msg}),
                                )
                                if mid_saved:
                                    emit("files", {"saved": mid_saved})
                                emit("status", {"text": "Working..."})
                        if stop_reason:
                            break
                    if cancel.is_set():
                        final_status = "cancelled"
                        repair_dangling(graph, cfg)
                        for tid in list(pending_tools):
                            update_chat_tool_result(db, cid, tid, "Cancelled: the run stopped before this tool ran.")
                        pending_tools.clear()
                        append_chat_message(db, cid, {"kind": "notice", "text": "Stopped."})
                        emit("notice", {"text": "Stopped."})
                        break
                if stop_reason:
                    final_status = stop_reason
                    repair_dangling(graph, cfg)
                    for tid in list(pending_tools):
                        update_chat_tool_result(db, cid, tid, "Cancelled: the run stopped before this tool ran.")
                    pending_tools.clear()
                    msgs = graph.get_state(cfg).values.get("messages", [])
                    answer = synthesize_partial_answer(llm, msgs, system_prompt, stop_reason)
                    graph.update_state(cfg, {"messages": [AIMessage(content=answer)]})
                    notice_text = f"Stopped early: {stop_reason}"
                    append_chat_message(db, cid, {"kind": "notice", "text": notice_text})
                    append_chat_message(db, cid, {"kind": "assistant", "text": answer})
                    emit("notice", {"text": notice_text})
                    emit("answer", {"text": answer, "streamed": False})
            except GraphRecursionError:
                final_status = f"max_steps ({max_steps})"
                repair_dangling(graph, cfg)
                for tid in list(pending_tools):
                    update_chat_tool_result(db, cid, tid, "Cancelled: the run stopped before this tool ran.")
                pending_tools.clear()
                msgs = graph.get_state(cfg).values.get("messages", [])
                answer = synthesize_partial_answer(llm, msgs, system_prompt, f"max steps ({max_steps})")
                graph.update_state(cfg, {"messages": [AIMessage(content=answer)]})
                notice_text = f"Stopped early: max steps ({max_steps}) reached."
                append_chat_message(db, cid, {"kind": "notice", "text": notice_text})
                append_chat_message(db, cid, {"kind": "assistant", "text": answer})
                emit("notice", {"text": notice_text})
                emit("answer", {"text": answer, "streamed": False})
            except BaseException as exc:
                final_status = f"error:{type(exc).__name__}"
                try:
                    repair_dangling(graph, cfg)
                    for tid in list(pending_tools):
                        update_chat_tool_result(db, cid, tid, "Cancelled: the run stopped before this tool ran.")
                    pending_tools.clear()
                except Exception:
                    pass
                raise
            finally:
                db.exec(
                    "INSERT INTO run_metrics(user_id, conv_id, model, iterations, tool_calls, tool_errors_json, "
                    "stop_reason, loop_hit, input_tokens, output_tokens, latency_s, created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                    (
                        user_id,
                        cid,
                        used_model,
                        iterations,
                        tool_calls_count,
                        json.dumps(tool_errors),
                        final_status,
                        loop_hit,
                        in_tokens,
                        out_tokens,
                        round(time.monotonic() - t0, 3),
                        time.time(),
                    ),
                )
                if loop_hit or tool_errors:
                    alert_payload = {
                        "conv_id": cid,
                        "user_id": user_id,
                        "model": used_model,
                        "loop_hit": bool(loop_hit),
                        "stop_reason": final_status,
                        "tool_errors": tool_errors,
                    }
                    ALERT_LOG.warning("Agent run alert: %s", json.dumps(alert_payload))
                    webhook_url = getattr(s, "alert_webhook_url", "")
                    if webhook_url:
                        _send_alert_webhook(webhook_url, alert_payload)
            if in_tokens > 0 or out_tokens > 0:
                db.exec(
                    "INSERT INTO usage_logs(user_id, conv_id, model, input_tokens, output_tokens, created) VALUES (?,?,?,?,?,?)",
                    (user_id, cid, used_model, in_tokens, out_tokens, time.time()),
                )
                emit("usage", {"model": used_model, "input_tokens": in_tokens, "output_tokens": out_tokens})
            # only failures are shown: success messages from sync_outputs contain server paths
            emit("status", {"text": "Syncing output files..."})
            saved = _sync_and_persist_outputs(
                db, cid, sb, out_dir, entry.seen,
                lambda msg: emit("notice", {"text": msg.strip()}) if "could not" in msg else None,
                on_status=lambda msg: emit("status", {"text": msg}),
            )
            if saved:
                emit("files", {"saved": saved})
        finally:
            entry.last = time.time()

    @staticmethod
    def _emit_message(m, emit, streamed_text=False, streamed_thought=False):
        if m.type == "ai":
            reasoning = (getattr(m, "additional_kwargs", None) or {}).get("reasoning_content")
            if isinstance(reasoning, str) and reasoning.strip() and not streamed_thought:
                emit("thought", {"text": reasoning.strip()})
            t = text_of(m.content)
            if m.tool_calls:
                if t.strip() or streamed_text or streamed_thought:
                    emit("thought", {"text": t.strip(), "streamed": streamed_text or streamed_thought})
                for tc in m.tool_calls:
                    emit("tool_call", {"id": tc["id"], "name": tc["name"], "args": clip_args(tc["args"])})
            elif t.strip():
                emit("answer", {"text": t, "streamed": streamed_text})
        elif m.type == "tool":
            c = text_of(m.content)
            emit("tool_result", {"id": m.tool_call_id, "content": clip(c)})
            if "had expired" in c:
                emit("notice", {"text": "The sandbox expired and was recreated. Your uploads were restored; earlier generated files are gone."})

    @staticmethod
    def _has_compaction_summary(msgs):
        return any(
            getattr(m, "type", "") == "system" and SUMMARY_MARKER in text_of(getattr(m, "content", ""))
            for m in msgs
        )

    def _history_from_checkpoint(self, cid):
        tup = self.saver.get_tuple({"configurable": {"thread_id": cid}})
        msgs = tup.checkpoint["channel_values"].get("messages", []) if tup else []
        art_rows = self.db.all("SELECT id, version FROM artifacts WHERE conv_id=? ORDER BY created ASC, version ASC", (cid,))
        art_versions = {}
        for r in art_rows:
            art_versions.setdefault(r["id"], []).append(r["version"])
        items, tools = [], {}
        if self._has_compaction_summary(msgs):
            items.append({"kind": "notice", "text": COMPACTED_NOTICE})
        for m in msgs:
            if m.type == "human":
                clean_text = NOTE_RE.sub("", text_of(m.content), count=1)
                if clean_text == AUTO_NUDGE_TEXT:
                    continue
                entry = {"kind": "user", "text": clean_text}
                imgs = images_of(m.content)
                if imgs:
                    entry["images"] = imgs
                items.append(entry)
            elif m.type == "ai":
                for tc in m.tool_calls or []:
                    tools[tc["id"]] = {"kind": "tool", "id": tc["id"], "name": tc["name"], "args": clip_args(tc["args"])}
                    items.append(tools[tc["id"]])
                    if tc["name"] == "create_artifact":
                        aid = (tc["args"] or {}).get("id", "")
                        vers = art_versions.get(aid, [])
                        ver = vers.pop(0) if vers else 1
                        items.append({
                            "kind": "artifact",
                            "id": aid,
                            "title": (tc["args"] or {}).get("title", aid),
                            "type": (tc["args"] or {}).get("type", "code"),
                            "language": (tc["args"] or {}).get("language", ""),
                            "version": ver,
                        })
                t = text_of(m.content)
                if t.strip():
                    items.append({"kind": "thought" if m.tool_calls else "assistant", "text": t.strip() if m.tool_calls else t})
            elif m.type == "tool" and m.tool_call_id in tools:
                tools[m.tool_call_id]["result"] = clip(text_of(m.content))
        return items

    def _ensure_transcript_backfilled(self, cid):
        if list_chat_messages(self.db, cid):
            return
        for item in self._history_from_checkpoint(cid):
            item_key = item.get("id", "") if item.get("kind") == "tool" else ""
            append_chat_message(self.db, cid, item, item_key=item_key)

    def history(self, cid):
        saved = list_chat_messages(self.db, cid)
        if saved:
            return saved
        return self._history_from_checkpoint(cid)

    @staticmethod
    def _messages_from_transcript(items):
        out = []
        for it in items:
            kind = it.get("kind")
            if kind == "user":
                imgs = it.get("images") or []
                if imgs:
                    content = [{"type": "text", "text": it.get("text", "")}] + [
                        {"type": "image_url", "image_url": {"url": img}} for img in imgs
                    ]
                    out.append(HumanMessage(content=content))
                else:
                    out.append(HumanMessage(it.get("text", "")))
            elif kind == "assistant" and str(it.get("text", "")).strip():
                out.append(AIMessage(content=it["text"]))
        return out

    def fork(self, src_cid, new_cid, up_to_item_index=None):
        src_items = list_chat_messages(self.db, src_cid)
        if src_items:
            copy_chat_messages(self.db, src_cid, new_cid, up_to_item_index)
        tup = self.saver.get_tuple({"configurable": {"thread_id": src_cid}})
        msgs = list(tup.checkpoint["channel_values"].get("messages", [])) if tup else []
        if src_items and self._has_compaction_summary(msgs):
            sliced = src_items if up_to_item_index is None else src_items[: int(up_to_item_index) + 1]
            msgs = self._messages_from_transcript(sliced)
        elif up_to_item_index is not None and msgs:
            # Map rendered item indices back to LangGraph message slice
            rendered_count = 0
            cut = len(msgs)
            for idx, m in enumerate(msgs):
                if m.type == "human":
                    if NOTE_RE.sub("", text_of(m.content), count=1) == AUTO_NUDGE_TEXT:
                        continue
                    rendered_count += 1
                elif m.type == "ai":
                    for tc in m.tool_calls or []:
                        rendered_count += 1
                        if tc["name"] == "create_artifact":
                            rendered_count += 1
                    if text_of(m.content):
                        rendered_count += 1
                elif m.type == "system" and SUMMARY_MARKER in text_of(m.content) and not src_items:
                    rendered_count += 1
                if rendered_count - 1 >= up_to_item_index:
                    cut = idx + 1
                    break
            msgs = msgs[:cut]
        if msgs:
            graph = build_graph(self.llm_factory(), None, self.saver)
            graph.update_state({"configurable": {"thread_id": new_cid}}, {"messages": msgs})
