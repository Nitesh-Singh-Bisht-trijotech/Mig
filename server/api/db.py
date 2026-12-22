"""PostgreSQL database helper for users, sessions, conversations, metrics, and uploaded/output file records."""
import json, time
import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL,
  pw_hash TEXT NOT NULL,
  created DOUBLE PRECISION NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower ON users (LOWER(username));
CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires DOUBLE PRECISION NOT NULL
);
CREATE TABLE IF NOT EXISTS conversations(
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  created DOUBLE PRECISION NOT NULL,
  updated DOUBLE PRECISION NOT NULL,
  project_id TEXT,
  pinned INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS projects(
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  system_prompt TEXT NOT NULL DEFAULT '',
  created DOUBLE PRECISION NOT NULL
);
CREATE TABLE IF NOT EXISTS user_settings(
  user_id INTEGER PRIMARY KEY,
  custom_instructions TEXT NOT NULL DEFAULT '',
  memory TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS usage_logs(
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  conv_id TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  created DOUBLE PRECISION NOT NULL
);
CREATE TABLE IF NOT EXISTS run_metrics(
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  conv_id TEXT NOT NULL,
  model TEXT NOT NULL,
  iterations INTEGER NOT NULL DEFAULT 0,
  tool_calls INTEGER NOT NULL DEFAULT 0,
  tool_errors_json TEXT NOT NULL DEFAULT '{}',
  stop_reason TEXT NOT NULL DEFAULT 'completed',
  loop_hit INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  latency_s DOUBLE PRECISION NOT NULL DEFAULT 0,
  created DOUBLE PRECISION NOT NULL
);
CREATE TABLE IF NOT EXISTS tool_idempotency(
  conv_id TEXT NOT NULL,
  tool_call_id TEXT NOT NULL,
  result TEXT NOT NULL,
  created DOUBLE PRECISION NOT NULL,
  PRIMARY KEY(conv_id, tool_call_id)
);
CREATE TABLE IF NOT EXISTS files(
  conv_id TEXT NOT NULL,
  name TEXT NOT NULL,
  announced INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(conv_id, name)
);
CREATE TABLE IF NOT EXISTS file_blobs(
  conv_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  path TEXT NOT NULL,
  content BYTEA NOT NULL,
  size INTEGER NOT NULL DEFAULT 0,
  modified DOUBLE PRECISION NOT NULL,
  PRIMARY KEY(conv_id, kind, path)
);
CREATE TABLE IF NOT EXISTS artifacts(
  id TEXT NOT NULL,
  conv_id TEXT NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created DOUBLE PRECISION NOT NULL,
  PRIMARY KEY(conv_id, id, version)
);
CREATE TABLE IF NOT EXISTS chat_messages(
  conv_id TEXT NOT NULL,
  item_index INTEGER NOT NULL,
  kind TEXT NOT NULL,
  item_key TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL,
  created DOUBLE PRECISION NOT NULL,
  PRIMARY KEY(conv_id, item_index)
);
CREATE INDEX IF NOT EXISTS chat_messages_conv_idx ON chat_messages(conv_id, item_index);
"""


def _pg_sql(sql: str) -> str:
    return sql.replace("?", "%s")


def make_pg_pool(dsn: str, *, row_factory=None, prepare_threshold: int | None = None) -> ConnectionPool:
    """Create a PostgreSQL pool hardened against idle drops from cloud poolers (e.g. Supabase)."""
    kwargs: dict = {
        "autocommit": True,
        "keepalives": 1,
        "keepalives_idle": 30,
        "keepalives_interval": 10,
        "keepalives_count": 3,
    }
    if row_factory is not None:
        kwargs["row_factory"] = row_factory
    if prepare_threshold is not None:
        kwargs["prepare_threshold"] = prepare_threshold
    return ConnectionPool(
        dsn,
        kwargs=kwargs,
        min_size=1,
        max_size=5,
        max_idle=120.0,
        check=ConnectionPool.check_connection,
    )


class DB:
    def __init__(self, dsn: str):
        if not dsn:
            raise ValueError("DATABASE_URL is required for PostgreSQL.")
        self.pool = make_pg_pool(dsn, row_factory=dict_row)
        self._run(lambda conn: conn.execute(SCHEMA))

    def _run(self, fn):
        for attempt in range(2):
            with self.pool.connection() as conn:
                try:
                    return fn(conn)
                except psycopg.OperationalError:
                    try:
                        conn.close()
                    except Exception:
                        pass
                    if attempt == 1:
                        raise

    def exec(self, sql: str, args=()):
        q = _pg_sql(sql)

        def _op(conn):
            if q.lstrip().upper().startswith("INSERT INTO USERS") and "RETURNING" not in q.upper():
                row = conn.execute(q + " RETURNING id", args).fetchone()
                return row["id"] if row else None
            conn.execute(q, args)
            return None

        return self._run(_op)

    def exec_many(self, sql: str, params_seq):
        q = _pg_sql(sql)
        rows = list(params_seq)
        if not rows:
            return

        def _op(conn):
            with conn.transaction():
                with conn.cursor() as cur:
                    cur.executemany(q, rows)

        return self._run(_op)

    def one(self, sql: str, args=()):
        q = _pg_sql(sql)
        return self._run(lambda conn: conn.execute(q, args).fetchone())

    def all(self, sql: str, args=()):
        q = _pg_sql(sql)
        return self._run(lambda conn: conn.execute(q, args).fetchall())

    def close(self):
        self.pool.close()


def save_file_blob(db, conv_id: str, kind: str, path: str, content: bytes, modified: float | None = None) -> None:
    """Persist an uploaded or generated file's bytes in PostgreSQL."""
    ts = time.time() if modified is None else modified
    db.exec(
        "INSERT INTO file_blobs(conv_id, kind, path, content, size, modified) VALUES (?,?,?,?,?,?) "
        "ON CONFLICT(conv_id, kind, path) DO UPDATE SET content=EXCLUDED.content, size=EXCLUDED.size, modified=EXCLUDED.modified",
        (conv_id, kind, path, content, len(content), ts),
    )


def save_file_blobs(db, conv_id: str, kind: str, items, *, max_rows: int = 100, max_bytes: int = 4 * 1024 * 1024) -> None:
    """Persist multiple uploaded or generated files in chunked transactions."""
    sql = (
        "INSERT INTO file_blobs(conv_id, kind, path, content, size, modified) VALUES (?,?,?,?,?,?) "
        "ON CONFLICT(conv_id, kind, path) DO UPDATE SET content=EXCLUDED.content, size=EXCLUDED.size, modified=EXCLUDED.modified"
    )
    if not hasattr(db, "exec_many"):
        for path, content, modified in items:
            save_file_blob(db, conv_id, kind, path, content, modified)
        return

    now = time.time()
    batch, batch_bytes = [], 0
    for path, content, modified in items:
        ts = now if modified is None else modified
        size = len(content)
        if batch and (len(batch) >= max_rows or batch_bytes + size > max_bytes):
            db.exec_many(sql, batch)
            batch, batch_bytes = [], 0
        batch.append((conv_id, kind, path, content, size, ts))
        batch_bytes += size
    if batch:
        db.exec_many(sql, batch)


def list_file_blobs(db, conv_id: str, kind: str) -> list[dict]:
    """Return file metadata dicts matching the API's uploads/outputs list shape."""
    rows = db.all(
        "SELECT path, size, modified FROM file_blobs WHERE conv_id=? AND kind=? ORDER BY path ASC",
        (conv_id, kind),
    )
    return [{"path": r["path"], "size": r["size"], "modified": r["modified"]} for r in rows]


def get_file_blob(db, conv_id: str, kind: str, path: str) -> bytes | None:
    """Fetch a single stored file's bytes, or None if not found."""
    row = db.one(
        "SELECT content FROM file_blobs WHERE conv_id=? AND kind=? AND path=?",
        (conv_id, kind, path),
    )
    return bytes(row["content"]) if row else None


def iter_file_blobs(db, conv_id: str, kind: str) -> list[tuple[str, bytes]]:
    """Fetch all (path, bytes) pairs for a conversation and kind ('uploads' or 'outputs')."""
    rows = db.all(
        "SELECT path, content FROM file_blobs WHERE conv_id=? AND kind=? ORDER BY path ASC",
        (conv_id, kind),
    )
    return [(r["path"], bytes(r["content"])) for r in rows]


def delete_conv_files(db, conv_id: str) -> None:
    """Remove all stored file records and blobs for a conversation."""
    db.exec("DELETE FROM file_blobs WHERE conv_id=?", (conv_id,))
    db.exec("DELETE FROM files WHERE conv_id=?", (conv_id,))


def append_chat_message(db, conv_id: str, item: dict, item_key: str = "") -> int:
    """Append a rendered UI chat item to the durable transcript table."""
    row = db.one("SELECT COALESCE(MAX(item_index), -1) AS idx FROM chat_messages WHERE conv_id=?", (conv_id,))
    next_idx = int(row["idx"]) + 1 if row else 0
    db.exec(
        "INSERT INTO chat_messages(conv_id, item_index, kind, item_key, payload_json, created) VALUES (?,?,?,?,?,?)",
        (conv_id, next_idx, str(item.get("kind", "")), str(item_key or ""), json.dumps(item), time.time()),
    )
    return next_idx


def update_chat_tool_result(db, conv_id: str, tool_call_id: str, result: str) -> None:
    """Attach a tool result to the matching tool item in the durable transcript."""
    if not tool_call_id:
        return
    row = db.one(
        "SELECT item_index, payload_json FROM chat_messages "
        "WHERE conv_id=? AND kind='tool' AND item_key=? ORDER BY item_index DESC LIMIT 1",
        (conv_id, str(tool_call_id)),
    )
    if not row:
        return
    payload = json.loads(row["payload_json"])
    payload["result"] = result
    db.exec(
        "UPDATE chat_messages SET payload_json=? WHERE conv_id=? AND item_index=?",
        (json.dumps(payload), conv_id, row["item_index"]),
    )


def list_chat_messages(db, conv_id: str) -> list[dict]:
    """Return ordered UI chat items for a conversation from the durable transcript."""
    rows = db.all(
        "SELECT payload_json FROM chat_messages WHERE conv_id=? ORDER BY item_index ASC",
        (conv_id,),
    )
    return [json.loads(r["payload_json"]) for r in rows]


def copy_chat_messages(db, src_conv_id: str, dst_conv_id: str, up_to_index: int | None = None) -> int:
    """Copy durable transcript items from one conversation to another (for branching/fork)."""
    if up_to_index is None:
        rows = db.all(
            "SELECT kind, item_key, payload_json, created FROM chat_messages WHERE conv_id=? ORDER BY item_index ASC",
            (src_conv_id,),
        )
    else:
        rows = db.all(
            "SELECT kind, item_key, payload_json, created FROM chat_messages "
            "WHERE conv_id=? AND item_index<=? ORDER BY item_index ASC",
            (src_conv_id, int(up_to_index)),
        )
    for idx, r in enumerate(rows):
        db.exec(
            "INSERT INTO chat_messages(conv_id, item_index, kind, item_key, payload_json, created) VALUES (?,?,?,?,?,?)",
            (dst_conv_id, idx, r["kind"], r["item_key"], r["payload_json"], r["created"]),
        )
    return len(rows)


def delete_chat_messages(db, conv_id: str) -> None:
    """Remove all durable transcript items for a conversation."""
    db.exec("DELETE FROM chat_messages WHERE conv_id=?", (conv_id,))
