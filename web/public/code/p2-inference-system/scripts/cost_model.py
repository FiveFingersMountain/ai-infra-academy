# cost_model.py —— 推理服务月度账单估算
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gpus", type=int, required=True, help="生产卡数（含冗余）")
    ap.add_argument("--gpu_cost_h", type=float, required=True, help="卡小时成本（元）")
    ap.add_argument("--target_util", type=float, default=0.6, help="日常平均利用率")
    ap.add_argument("--hours", type=int, default=730, help="每月小时数（约 730）")
    a = ap.parse_args()
    monthly = a.gpus * a.gpu_cost_h * a.hours
    print(f"卡数 {a.gpus} × {a.gpu_cost_h} 元/h × {a.hours}h = 月度账单 ≈ {monthly:,.0f} 元")
    print(f"按日均利用率 {a.target_util:.0%} 折算，有效算力成本 ≈ {monthly / a.target_util:,.0f} 元")
    print(f"若利用率从 {a.target_util:.0%} 提到 80%，等价月省 ≈ {monthly * (0.8 - a.target_util):,.0f} 元")

if __name__ == "__main__":
    main()
