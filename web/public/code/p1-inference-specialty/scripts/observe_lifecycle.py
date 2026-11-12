# observe_lifecycle.py —— 逐 token 打印到达时间戳，第一个 token 即 TTFT
# 依赖：pip install httpx
import argparse, json, time
import httpx

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8000")
    ap.add_argument("--model", required=True)
    ap.add_argument("--prompt", default="写一段 300 字的产品介绍。")
    a = ap.parse_args()

    t0 = time.perf_counter()
    first = None
    with httpx.stream("POST", f"{a.url}/v1/chat/completions", json={
        "model": a.model, "stream": True, "temperature": 0, "max_tokens": 200,
        "messages": [{"role": "user", "content": a.prompt}],
    }, timeout=120) as r:
        r.raise_for_status()
        for line in r.iter_lines():
            if not line.startswith("data: ") or line == "data: [DONE]":
                continue
            ts = time.perf_counter()
            delta = json.loads(line[6:])["choices"][0]["delta"]
            if delta.get("content") and first is None:
                first = ts                      # 第一个 token 到 = Prefill 结束 = TTFT
            if delta.get("content"):
                print(f"t={ts - t0:8.4f}s  dt={(ts - first):7.4f}s  {delta['content']!r}")
    print(f"\nTTFT = {(first - t0) * 1000:.0f} ms；之后每行间隔就是 Decode 步（TPOT）")

if __name__ == "__main__":
    main()
