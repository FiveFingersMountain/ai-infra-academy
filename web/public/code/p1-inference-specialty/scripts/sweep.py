# sweep.py —— 对多个并发档自动压测并输出 CSV
# 依赖：pip install httpx numpy；结果用 Excel/图表画"并发-吞吐/延迟"曲线
import argparse, asyncio, csv, json, time
import httpx, numpy as np

PROMPT = "用三句话解释 KV Cache 的作用。"
OUT = "sweep_results.csv"

async def one(client, base, model, sem, out):
    async with sem:
        t0 = time.perf_counter(); first = None; n = 0
        async with client.stream("POST", f"{base}/v1/chat/completions", json={
            "model": model, "stream": True, "temperature": 0, "max_tokens": 128,
            "messages": [{"role": "user", "content": PROMPT}],
        }) as r:
            r.raise_for_status()
            async for line in r.aiter_lines():
                if not line.startswith("data: ") or line == "data: [DONE]":
                    continue
                d = json.loads(line[6:])["choices"][0]["delta"]
                if d.get("content"):
                    first = first or time.perf_counter(); n += 1
        end = time.perf_counter()
        out.append((first - t0, (end - first) / max(n - 1, 1), end - t0, n))

async def run(base, model, conc, reqs):
    sem, out = asyncio.Semaphore(conc), []
    async with httpx.AsyncClient(timeout=300) as c:
        t0 = time.perf_counter()
        await asyncio.gather(*[one(c, base, model, sem, out) for _ in range(reqs)])
        wall = time.perf_counter() - t0
    ttft, tpot, lat, tok = map(np.array, zip(*out))
    p95 = lambda x: float(np.percentile(x, 95))
    return {
        "concurrency": conc, "requests": reqs, "wall_s": round(wall, 1),
        "throughput_tok_s": round(float(tok.sum() / wall), 1),
        "ttft_p50_ms": round(float(np.median(ttft)) * 1000, 0),
        "ttft_p95_ms": round(p95(ttft) * 1000, 0),
        "tpot_p50_ms": round(float(np.median(tpot)) * 1000, 1),
        "tpot_p95_ms": round(p95(tpot) * 1000, 1),
        "e2e_p95_s": round(p95(lat), 2),
    }

async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8000")
    ap.add_argument("--model", required=True)
    ap.add_argument("--concs", default="1,4,8,16,32")
    ap.add_argument("--requests", type=int, default=64)
    a = ap.parse_args()
    rows = [await run(a.url, a.model, int(c), a.requests) for c in a.concs.split(",")]
    with open(OUT, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
    for r in rows:
        print(f"并发{r['concurrency']:>3} 吞吐{r['throughput_tok_s']:>8.1f} tok/s  "
              f"TTFT P50/P95={r['ttft_p50_ms']:.0f}/{r['ttft_p95_ms']:.0f}ms  "
              f"TPOT P50/P95={r['tpot_p50_ms']:.1f}/{r['tpot_p95_ms']:.1f}ms")
    print(f"结果已写 {OUT} —— 用这份 CSV 画曲线，找 SLO 拐点")

if __name__ == "__main__":
    asyncio.run(main())
