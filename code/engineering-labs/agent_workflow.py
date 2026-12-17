"""Local two-agent workflow with a durable run state and an evidence allowlist."""

import argparse
import json
import re
import sqlite3
import tempfile
import uuid
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

EVIDENCE = {
    "download": ("download-v1", "完成付款后，在课程学习页下载已授权课包。"),
    "invoice": ("invoice-v1", "提交订单号给人工客服，由客服核对发票信息。"),
}


class Runs:
    def __init__(self, path):
        self.path = path
        with closing(sqlite3.connect(path)) as db:
            db.execute("PRAGMA journal_mode=WAL")
            db.execute("""CREATE TABLE IF NOT EXISTS runs (
                id TEXT PRIMARY KEY, topic TEXT NOT NULL, step TEXT NOT NULL,
                evidence_id TEXT, draft TEXT, result TEXT
            )""")

    def create(self, topic):
        if not isinstance(topic, str) or not 1 <= len(topic.strip()) <= 80:
            raise ValueError("topic 须为 1 至 80 字符")
        run_id = uuid.uuid4().hex
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("INSERT INTO runs (id, topic, step) VALUES (?, ?, 'queued')", (run_id, topic))
        return self.get(run_id)

    def get(self, run_id):
        with closing(sqlite3.connect(self.path)) as db:
            db.row_factory = sqlite3.Row
            row = db.execute("SELECT * FROM runs WHERE id=?", (run_id,)).fetchone()
        return dict(row) if row else None

    def advance(self, run_id, expected):
        run = self.get(run_id)
        if run is None:
            raise KeyError(run_id)
        if run["step"] != expected or expected in {"approved", "needs-human"}:
            return run

        # The first role retrieves a candidate. The second independently checks it.
        source = EVIDENCE.get(run["topic"])
        if expected == "queued":
            evidence_id, draft = source if source else (None, None)
            step, result = "proposed", None
        else:
            evidence_id, draft = run["evidence_id"], run["draft"]
            accepted = source is not None and (evidence_id, draft) == source
            step = "approved" if accepted else "needs-human"
            result = draft if accepted else "证据不足或内容不匹配，请人工处理。"

        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("""UPDATE runs SET step=?, evidence_id=?, draft=?, result=?
                          WHERE id=? AND step=?""", (step, evidence_id, draft, result, run_id, expected))
        return self.get(run_id)


class Handler(BaseHTTPRequestHandler):
    def send_json(self, status, value):
        encoded = json.dumps(value, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def do_POST(self):
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 1 <= size <= 2048:
                raise ValueError("请求长度无效")
            body = json.loads(self.rfile.read(size))
            if not isinstance(body, dict):
                raise ValueError("请求需要 JSON 对象")
            if self.path == "/runs":
                self.send_json(201, self.server.runs.create(body.get("topic")))
                return
            match = re.fullmatch(r"/runs/([a-f0-9]{32})/advance", self.path)
            if not match:
                raise KeyError(self.path)
            expected = body.get("expected")
            if expected not in ("queued", "proposed"):
                raise ValueError("expected 须为 queued 或 proposed")
            self.send_json(200, self.server.runs.advance(match[1], expected))
        except ValueError as exc:
            self.send_json(400, {"error": str(exc)})
        except KeyError:
            self.send_json(404, {"error": "任务不存在"})

    def do_GET(self):
        match = re.fullmatch(r"/runs/([a-f0-9]{32})", self.path)
        run = self.server.runs.get(match[1]) if match else None
        self.send_json(200, run) if run else self.send_json(404, {"error": "任务不存在"})


def self_test():
    with tempfile.TemporaryDirectory() as directory:
        database = Path(directory) / "runs.sqlite"
        store = Runs(database)
        run_id = store.create("download")["id"]
        assert store.advance(run_id, "queued")["step"] == "proposed"
        restarted = Runs(database)
        assert restarted.advance(run_id, "queued")["step"] == "proposed"
        assert restarted.advance(run_id, "proposed")["step"] == "approved"
        assert restarted.advance(run_id, "proposed")["evidence_id"] == "download-v1"
        missing = restarted.create("unrecognized")["id"]
        assert restarted.advance(missing, "queued")["step"] == "proposed"
        assert restarted.advance(missing, "proposed")["step"] == "needs-human"
        altered = restarted.create("invoice")["id"]
        restarted.advance(altered, "queued")
        with closing(sqlite3.connect(database)) as db, db:
            db.execute("UPDATE runs SET draft=? WHERE id=?", ("篡改内容", altered))
        assert restarted.advance(altered, "proposed")["step"] == "needs-human"
    print("PASS: restart recovery, repeated step, missing evidence, changed draft")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("serve", "self-test"))
    parser.add_argument("--database", type=Path, default=Path("agent-runs.sqlite"))
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    if args.action == "self-test":
        self_test()
        return
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        server.runs = Runs(args.database)
        print(f"http://127.0.0.1:{args.port}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
