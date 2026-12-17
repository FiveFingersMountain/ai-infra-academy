# billing.py —— 读 kubectl pods.json，按 namespace 估算卡小时与金额
# 用法：kubectl get pods -A -o json > pods.json; python billing.py --file pods.json --price 12
import argparse, datetime, json

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--file", default="pods.json")
    ap.add_argument("--price", type=float, default=12.0, help="卡小时单价（元）")
    a = ap.parse_args()
    data = json.load(open(a.file, encoding="utf-8"))
    now = datetime.datetime.now(datetime.timezone.utc)
    bill = {}
    for p in data["items"]:
        gpus = 0
        for c in p["spec"].get("containers", []):
            gpus += int(c.get("resources", {}).get("limits", {}).get("nvidia.com/gpu", 0))
        if gpus == 0:
            continue
        start = p["metadata"].get("creationTimestamp")
        if not start:
            continue
        t0 = datetime.datetime.fromisoformat(start.replace("Z", "+00:00"))
        hours = max(0.0, (now - t0).total_seconds() / 3600)
        ns = p["metadata"].get("namespace", "default")
        bill[ns] = bill.get(ns, 0.0) + gpus * hours
    total = 0.0
    for ns, ch in sorted(bill.items()):
        print(f"{ns:<20} {ch:10.1f} 卡小时  ≈ {ch * a.price:10,.0f} 元")
        total += ch
    print(f"{'合计':<20} {total:10.1f} 卡小时  ≈ {total * a.price:10,.0f} 元")
    print("口径：按 Pod 创建至今 × 卡数估算；生产请用 DCGM 利用率积分，区分“分配”与“使用”")

if __name__ == "__main__":
    main()
