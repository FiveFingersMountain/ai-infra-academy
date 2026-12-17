# metrics.py —— 检查 vLLM 的抢占/队列/缓存指标（vLLM 默认暴露 :8000/metrics）
import argparse, urllib.request

KEY = ["vllm:num_preemptions_total", "vllm:num_requests_running",
       "vllm:num_requests_waiting", "vllm:gpu_cache_usage_perc"]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8000/metrics")
    a = ap.parse_args()
    text = urllib.request.urlopen(a.url, timeout=10).read().decode()
    lines = text.splitlines()
    for line in lines:
        for k in KEY:
            if line.startswith(k + " "):
                print(f"{k:<38} {line.split()[-1]}")
    print("\n判断：num_preemptions > 0 → 正在抢占（TPOT 会抖）；"
          "gpu_cache_usage_perc 接近 1.0 → KV 池吃紧，随时可能拒绝/抢占")

if __name__ == "__main__":
    main()
