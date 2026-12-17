# capacity.py —— 显存约束 + 吞吐约束 → 卡数与副本数（无需 GPU）
# 用法：python capacity.py --qps 6 --in_tokens 1024 --out_tokens 256
import argparse, math

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--qps", type=float, required=True, help="峰值 QPS")
    ap.add_argument("--in_tokens", type=int, required=True)
    ap.add_argument("--out_tokens", type=int, required=True)
    ap.add_argument("--ttft_s", type=float, default=1.2, help="TTFT 实测/预算（秒）")
    ap.add_argument("--tpot_ms", type=float, default=50.0, help="TPOT（毫秒）")
    ap.add_argument("--out_tok_s", type=float, default=2000.0, help="单卡 batch=32 输出吞吐")
    ap.add_argument("--kv_gib_per_tok", type=float, default=56 / 1024 / 1024,
                    help="每 token KV 显存 GiB；Qwen2.5-7B FP16 ≈ 56KiB")
    ap.add_argument("--weights_gib", type=float, default=14.0)
    ap.add_argument("--overhead_gib", type=float, default=1.5)
    ap.add_argument("--gpu_gib", type=float, default=21.0, help="单卡可用显存")
    ap.add_argument("--util_limit", type=float, default=0.7, help="吞吐水位线")
    a = ap.parse_args()

    w = a.ttft_s + a.out_tokens * a.tpot_ms / 1000.0      # 单请求服务时长
    c = a.qps * w                                          # Little 定律 → 并发
    kv = c * (a.in_tokens + a.out_tokens) * a.kv_gib_per_tok
    mem = a.weights_gib + kv + a.overhead_gib
    cards_mem = math.ceil(mem / a.gpu_gib)                # 显存约束
    out_need = a.qps * a.out_tokens                        # 输出 token 需求
    replicas = max(1, math.ceil(out_need / a.out_tok_s / a.util_limit))
    cards = cards_mem * replicas
    print(f"单请求时长 {w:.1f}s → 并发 ≈ {c:.0f}")
    print(f"KV {kv:.1f} GiB + 权重 {a.weights_gib} + 开销 {a.overhead_gib} = {mem:.1f} GiB")
    print(f"显存约束 → {cards_mem} 卡/副本；输出需求 {out_need:.0f} tok/s → {replicas} 副本")
    print(f"基础方案 {cards_mem}×{replicas} = {cards} 卡；N+1 冗余建议 {cards + cards_mem}~{cards + 2 * cards_mem} 卡")

if __name__ == "__main__":
    main()
