"""CPU-only deterministic retrieval service. Quotes source text; does not call an LLM.

Run: python qa_service.py --port 8000
GET /healthz, /metrics, /ask?q=GPU&tenant=a
The fixture tenants and query parameter are for isolation exercises only, not auth.
"""
import argparse
import json
import re
import time
from collections import Counter
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

DOCS = [
    {"id":"a-1","tenant":"a","text":"GPU workloads need explicit resource requests. GPU 显存需要预算。"},
    {"id":"a-2","tenant":"a","text":"RAG retrieval quality needs a frozen evaluation set. 检索评测需要冻结题集。"},
    {"id":"b-1","tenant":"b","text":"Team B private deployment schedule. 团队 B 私有部署计划。"},
]
METRICS=Counter()


def terms(text):
    return set(re.findall(r"[a-z0-9]+|[\u4e00-\u9fff]",text.lower()))


def retrieve(query,tenant):
    q=terms(query)
    # Filter FIRST; this fixture parameter is not a production identity mechanism.
    candidates=[(len(q & terms(d["text"])),d) for d in DOCS if d["tenant"]==tenant]
    candidates.sort(key=lambda x:x[0],reverse=True)
    if not q or not candidates or candidates[0][0]==0:
        return {"refused":True,"answer":"No supporting document found.","citations":[]}
    doc=candidates[0][1]
    return {"refused":False,"answer":doc["text"],"citations":[doc["id"]]}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        started=time.perf_counter(); path=urlsplit(self.path); params=parse_qs(path.query)
        if path.path=="/healthz":
            payload={"ok":True,"version":"cpu-lab-v1","mode":"deterministic-retrieval"}; status=200
        elif path.path=="/ask":
            tenant=params.get("tenant",[""])[0];query=params.get("q",[""])[0]
            if tenant not in ("a","b") or not query.strip():
                payload={"error":"Provide non-empty q and fixture tenant a/b"};status=400
            else:
                payload=retrieve(query,tenant);status=200
        elif path.path=="/metrics":
            payload=dict(METRICS);status=200
        else:
            payload={"error":"not found"};status=404
        METRICS["requests_total"]+=1;METRICS[f"status_{status}"]+=1
        data=json.dumps(payload,ensure_ascii=False).encode()
        self.send_response(status);self.send_header("Content-Type","application/json; charset=utf-8")
        self.send_header("Content-Length",str(len(data)));self.end_headers();self.wfile.write(data)
        print(json.dumps({"path":path.path,"status":status,"elapsed_ms":round((time.perf_counter()-started)*1000,3)}))


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--port",type=int,default=8000);a=p.parse_args()
    print("Lab fixture only: no production authentication. Bind on an isolated machine.")
    ThreadingHTTPServer(("0.0.0.0",a.port),Handler).serve_forever()
