# cost.py —— 每千次问答成本（CPU 场景）
# 用法：python cost.py
per_request = 0.02          # 每次问答折合的算力/调用成本（元，按云价填）
qps = 5                     # 平均并发
cost_per_1k = per_request * 1000
monthly = per_request * qps * 3600 * 24 * 30
print(f"每千次问答成本 ≈ {cost_per_1k:.1f} 元")
print(f"按平均 {qps} QPS 24h 跑，月成本 ≈ {monthly:,.0f} 元")
print("口径：单价要写清来源；成本报告必须含闲置与失败重试，才算完整")
