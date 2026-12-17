# kv_memory.py —— 给定上下文与并发，估算 KV 总显存与理论并发上限
# 用法：python kv_memory.py --context 8192 --concurrency 32
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--layers", type=int, default=28)
    ap.add_argument("--kv_heads", type=int, default=4)
    ap.add_argument("--head_dim", type=int, default=128)
    ap.add_argument("--context", type=int, default=8192)
    ap.add_argument("--concurrency", type=int, default=32)
    ap.add_argument("--weights_gib", type=float, default=4.5)   # AWQ 4bit 的 7B
    ap.add_argument("--gpu_gib", type=float, default=24.0)
    a = ap.parse_args()
    per_token = 2 * a.layers * a.kv_heads * a.head_dim * 2       # FP16 的 K/V
    kv = per_token * a.concurrency * a.context / 1024**3
    free = a.gpu_gib - a.weights_gib - 1.5                       # 留激活与框架开销
    print(f"每 token KV = {per_token/1024:.1f} KiB")
    print(f"并发 {a.concurrency} × 上下文 {a.context} → KV ≈ {kv:.2f} GiB")
    print(f"扣除权重后的可用 ≈ {free:.1f} GiB → 理论上限 ≈ {max(0,int(free*1024**3/per_token/a.context))} 请求")

if __name__ == "__main__":
    main()
