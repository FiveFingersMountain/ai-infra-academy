# slo_report.py —— 读取 sweep_results.csv，按 SLO 判断哪一档达标
# 用法：python slo_report.py --csv sweep_results.csv --ttft_ms 1500 --tpot_ms 60
import argparse, csv

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", default="sweep_results.csv")
    ap.add_argument("--ttft_ms", type=float, default=1500)
    ap.add_argument("--tpot_ms", type=float, default=60)
    a = ap.parse_args()
    rows = list(csv.DictReader(open(a.csv, encoding="utf-8")))
    print(f"SLO：TTFT P95 ≤ {a.ttft_ms:.0f}ms，TPOT P95 ≤ {a.tpot_ms:.0f}ms")
    best = None
    for r in rows:
        ok = float(r["ttft_p95_ms"]) <= a.ttft_ms and float(r["tpot_p95_ms"]) <= a.tpot_ms
        print(f"并发{int(r['concurrency']):>3}: 吞吐{float(r['throughput_tok_s']):>8.1f}  "
              f"TTFT95={float(r['ttft_p95_ms']):.0f}ms  TPOT95={float(r['tpot_p95_ms']):.1f}ms  "
              f"{'达标' if ok else '超 SLO'}")
        if ok and (best is None or float(r["throughput_tok_s"]) > best[1]):
            best = (int(r["concurrency"]), float(r["throughput_tok_s"]))
    if best:
        print(f"\n最佳达标档：并发 {best[0]}，吞吐 {best[1]:.1f} tok/s")
    else:
        print("\n无达标档：需优化或与业务重新协商 SLO")

if __name__ == "__main__":
    main()
