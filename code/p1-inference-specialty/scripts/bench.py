# bench.py —— 依赖：pip install httpx numpy
import argparse, asyncio, json, time
import httpx, numpy as np
PROMPT = "用三句话解释 KV Cache 的作用。"

async def one(client, base, model, sem, out):
    async with sem:
        t0 = time.perf_counter()
        first, n = None, 0
        async with client.stream("POST", f"{base}/v1/chat/completions", json={
            "model": model, "stream": True, "temperature": 0, "max_tokens": 256,
            "messages": [{"role": "user", "content": PROMPT}],
        }) as r:
            r.raise_for_status()
            async for line in r.aiter_lines():
                if not line.startswith("data: ") or line == "data: [DONE]":
                    continue
                delta = json.loads(line[6:])["choices"][0]["delta"]
                if delta.get("content"):
                    first = first or time.perf_counter()
                    n += 1
        end = time.perf_counter()
        ttft = (first or end) - t0
        tpot = (end - first) / max(n - 1, 1) if first else 0.0
        out.append((ttft, tpot, end - t0, n))
async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8000")
    ap.add_argument("--model", required=True)
    ap.add_argument("--concurrency", type=int, default=8)
    ap.add_argument("--requests", type=int, default=64)
    a = ap.parse_args()
    sem, out = asyncio.Semaphore(a.concurrency), []
    async with httpx.AsyncClient(timeout=300) as c:
        t0 = time.perf_counter()
        await asyncio.gather(*[one(c, a.url, a.model, sem, out) for _ in range(a.requests)])
        wall = time.perf_counter() - t0
    ttft, tpot, lat, tok = map(np.array, zip(*out))
    p95 = lambda x: float(np.percentile(x, 95))
    print(f"并发={a.concurrency} 请求={a.requests} 墙钟={wall:.1f}s")
    print(f"TTFT P50/P95 = {np.median(ttft)*1000:.0f}/{p95(ttft)*1000:.0f} ms")
    print(f"TPOT P50/P95 = {np.median(tpot)*1000:.1f}/{p95(tpot)*1000:.1f} ms")
    print(f"E2E P95 = {p95(lat):.2f}s 吞吐 = {tok.sum()/wall:.1f} tok/s")
if __name__ == "__main__":
    asyncio.run(main())
