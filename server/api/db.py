"""PostgreSQL database helper for users, sessions, conversations, metrics, and uploaded-file records."""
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
"""


def _pg_sql(sql: str) -> str:
    return sql.replace("?", "%s")


class DB:
    def __init__(self, dsn: str):
        if not dsn:
            raise ValueError("DATABASE_URL is required for PostgreSQL.")
        self.pool = ConnectionPool(dsn, kwargs={"row_factory": dict_row, "autocommit": True})
        with self.pool.connection() as conn:
            conn.execute(SCHEMA)

    def exec(self, sql: str, args=()):
        q = _pg_sql(sql)
        with self.pool.connection() as conn:
            if q.lstrip().upper().startswith("INSERT INTO USERS") and "RETURNING" not in q.upper():
                row = conn.execute(q + " RETURNING id", args).fetchone()
                return row["id"] if row else None
            conn.execute(q, args)
            return None

    def one(self, sql: str, args=()):
        with self.pool.connection() as conn:
            return conn.execute(_pg_sql(sql), args).fetchone()

    def all(self, sql: str, args=()):
        with self.pool.connection() as conn:
            return conn.execute(_pg_sql(sql), args).fetchall()

    def close(self):
        self.pool.close()
