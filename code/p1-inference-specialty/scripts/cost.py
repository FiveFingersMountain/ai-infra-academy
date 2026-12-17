# cost.py —— 每百万 token 成本核算
# 用法：python cost.py --tok_per_h 2400000 --gpu_cost_h 12 --gpus 1 --util 0.7
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tok_per_h", type=float, required=True, help="稳定期每小时输出 token（从压测推）")
    ap.add_argument("--gpu_cost_h", type=float, required=True, help="单卡每小时成本（元）")
    ap.add_argument("--gpus", type=int, default=1, help="使用卡数")
    ap.add_argument("--util", type=float, default=0.7, help="有效利用率（含闲置与失败重试）")
    a = ap.parse_args()
    cost = (a.gpu_cost_h * a.gpus) / (a.tok_per_h * a.util) * 1e6
    print(f"每小时总成本 {a.gpu_cost_h * a.gpus:.2f} 元（{a.gpus} 卡 × {a.gpu_cost_h} 元/h）")
    print(f"有效产出 {a.tok_per_h * a.util:,.0f} token/h（吞吐 {a.tok_per_h:,.0f} × 利用率 {a.util}）")
    print(f"→ 每百万 token 成本 ≈ {cost:.2f} 元")
    print("推演：利用率 0.7 → 0.9 成本降多少？这正是降本报告的切入点")

if __name__ == "__main__":
    main()
