# kv_memory.py —— 估算 KV Cache 显存，预判并发上限
# 用法：python kv_memory.py --layers 28 --kv_heads 4 --head_dim 128 --context 4096 --concurrency 64
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--layers", type=int, required=True, help="Transformer 层数")
    ap.add_argument("--kv_heads", type=int, required=True, help="GQA 的 KV head 数")
    ap.add_argument("--head_dim", type=int, required=True, help="每个 head 的维度")
    ap.add_argument("--dtype", default="fp16", choices=["fp16", "fp32"])
    ap.add_argument("--context", type=int, required=True, help="单请求最大上下文（输入+输出）")
    ap.add_argument("--concurrency", type=int, default=32, help="并发请求数")
    ap.add_argument("--weights_gib", type=float, default=14.0, help="权重显存（量化后按实际填）")
    ap.add_argument("--overhead_gib", type=float, default=1.5, help="激活 + 碎片 + 框架开销")
    ap.add_argument("--gpu_gib", type=float, default=24.0, help="显卡可用显存")
    a = ap.parse_args()

    bpe = 2 if a.dtype == "fp16" else 4                      # FP16=2B，FP32=4B
    per_token = 2 * a.layers * a.kv_heads * a.head_dim * bpe  # 字节 / token
    kv_gib = per_token * a.concurrency * a.context / (1024 ** 3)
    free_gib = a.gpu_gib - a.weights_gib - a.overhead_gib

    print(f"每 token KV = {per_token / 1024:.1f} KiB")
    print(f"并发 {a.concurrency} × 上下文 {a.context} → KV 合计 {kv_gib:.2f} GiB")
    print(f"权重 {a.weights_gib} GiB + 开销 {a.overhead_gib} GiB → 可用于 KV 的显存 {free_gib:.2f} GiB")
    print(f"理论并发上限 ≈ {max(0, int(free_gib * 1024**3 / per_token / a.context))} 请求")
    if kv_gib > free_gib:
        print("结论：KV 放不下 → 降并发、减上下文、加量化，或上 TP 多卡")

if __name__ == "__main__":
    main()
