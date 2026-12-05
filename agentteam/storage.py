import json
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path


class Store:
    def __init__(self, root):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)
        with self.db() as conn:
            conn.execute("PRAGMA journal_mode=WAL")
            conn.executescript("""
                CREATE TABLE IF NOT EXISTS configs (
                    kind TEXT, id TEXT, body TEXT NOT NULL, PRIMARY KEY(kind, id)
                );
                CREATE TABLE IF NOT EXISTS runs (
                    id TEXT PRIMARY KEY, input TEXT NOT NULL, snapshot TEXT NOT NULL,
                    status TEXT NOT NULL, created REAL NOT NULL, request_key TEXT UNIQUE
                );
                CREATE TABLE IF NOT EXISTS events (
                    seq INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL,
                    kind TEXT NOT NULL, body TEXT NOT NULL, created REAL NOT NULL,
                    FOREIGN KEY(run_id) REFERENCES runs(id) ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS event_cursor ON events(run_id, seq);
                CREATE TABLE IF NOT EXISTS operations (
                    run_id TEXT NOT NULL, id TEXT NOT NULL, kind TEXT NOT NULL, body TEXT,
                    PRIMARY KEY(run_id, id),
                    FOREIGN KEY(run_id) REFERENCES runs(id) ON DELETE CASCADE
                );
                CREATE TABLE IF NOT EXISTS approvals (
                    run_id TEXT NOT NULL, version TEXT NOT NULL, proposal TEXT NOT NULL,
                    decision TEXT, PRIMARY KEY(run_id, version),
                    FOREIGN KEY(run_id) REFERENCES runs(id) ON DELETE CASCADE
                );
            """)
            conn.execute("PRAGMA user_version=1")

    @contextmanager
    def db(self):
        conn = sqlite3.connect(self.root / "application.sqlite", timeout=5)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys=ON")
        try:
            with conn:
                yield conn
        finally:
            conn.close()

    def configs(self, kind):
        with self.db() as conn:
            rows = conn.execute(
                "SELECT id,body FROM configs WHERE kind=? ORDER BY id", (kind,)
            )
            return {row["id"]: json.loads(row["body"]) for row in rows}

    def save_config(self, kind, key, body):
        with self.db() as conn:
            conn.execute(
                "INSERT OR REPLACE INTO configs VALUES(?,?,?)",
                (kind, key, json.dumps(body)),
            )

    def run(self, key):
        with self.db() as conn:
            row = conn.execute("SELECT * FROM runs WHERE id=?", (key,)).fetchone()
        if row:
            return dict(row) | {
                "input": json.loads(row["input"]),
                "snapshot": json.loads(row["snapshot"]),
            }
        return None

    def event(self, key, kind, body):
        with self.db() as conn:
            conn.execute(
                "INSERT INTO events(run_id,kind,body,created) VALUES(?,?,?,?)",
                (key, kind, json.dumps(body), time.time()),
            )

    def events(self, key, after=0):
        with self.db() as conn:
            rows = conn.execute(
                "SELECT * FROM events WHERE run_id=? AND seq>? ORDER BY seq LIMIT 500",
                (key, after),
            )
            return [dict(row) | {"body": json.loads(row["body"])} for row in rows]

    def status(self, key, status, expected):
        placeholders = ",".join("?" for _ in expected)
        with self.db() as conn:
            result = conn.execute(
                f"UPDATE runs SET status=? WHERE id=? AND status IN ({placeholders})",
                (status, key, *expected),
            )
            return bool(result.rowcount)

    def reserve(self, key, operation, kind, limit, amount=1):
        with self.db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            if (
                conn.execute("SELECT status FROM runs WHERE id=?", (key,)).fetchone()[0]
                != "running"
            ):
                raise ValueError("Execution is no longer running")
            existing = conn.execute(
                "SELECT body FROM operations WHERE run_id=? AND id=?", (key, operation)
            ).fetchone()
            if existing and existing[0] is not None:
                return json.loads(existing[0])
            used = conn.execute(
                "SELECT COUNT(*) FROM operations WHERE run_id=? AND kind=?", (key, kind)
            ).fetchone()[0]
            if used + amount > limit:
                raise ValueError(f"{kind.capitalize()} budget exhausted")
            if existing:
                raise ValueError("Prior operation outcome is unknown")
            conn.execute(
                "INSERT INTO operations VALUES(?,?,?,NULL)", (key, operation, kind)
            )
        return None

    def record(self, key, operation, result):
        with self.db() as conn:
            conn.execute(
                "UPDATE operations SET body=? WHERE run_id=? AND id=?",
                (json.dumps(result), key, operation),
            )
