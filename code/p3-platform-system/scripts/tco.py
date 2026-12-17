# tco.py —— 自建 vs 云租的 3 年 TCO 简化模型（假设均可改）
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gpus", type=int, default=32, help="卡数")
    ap.add_argument("--gpu_price", type=float, default=120000, help="单卡采购价（元）")
    ap.add_argument("--node_price", type=float, default=60000, help="每节点其余硬件（元）")
    ap.add_argument("--cards_per_node", type=int, default=8)
    ap.add_argument("--cloud_hour", type=float, default=12, help="云上单卡小时价（元）")
    ap.add_argument("--util", type=float, default=0.6, help="年利用率")
    a = ap.parse_args()
    nodes = (a.gpus + a.cards_per_node - 1) // a.cards_per_node
    capex = a.gpus * a.gpu_price + nodes * a.node_price
    opex_year = capex * 0.15              # 运维/电力/机房按 capex 15%/年估（按实际改）
    build3 = capex + opex_year * 3
    cloud3 = a.gpus * a.cloud_hour * 24 * 365 * 3 * a.util
    print(f"自建：{a.gpus} 卡 / {nodes} 节点，CAPEX ≈ {capex:,.0f} 元，3 年 ≈ {build3:,.0f} 元")
    print(f"云租：{a.gpus} 卡 × {a.cloud_hour} 元/h × 3 年 × 利用率 {a.util:.0%} ≈ {cloud3:,.0f} 元")
    print(f"差额（自建-云租）≈ {build3 - cloud3:,.0f} 元；负值=自建更省，但未算弹性/合规/人力")
    print("提醒：TCO 要同时比弹性、合规、人力、退出成本，只比卡价是拍脑袋")

if __name__ == "__main__":
    main()
