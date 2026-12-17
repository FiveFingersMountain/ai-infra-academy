# summarize.py —— 读 CSV（并发,ttft_ms,tpot_ms,ok）输出 P50/P95 与错误率
# 用法：python summarize.py results.csv
import csv, sys

rows = list(csv.DictReader(open(sys.argv[1], encoding="utf-8")))
def pct(xs, p):
    xs = sorted(xs); return xs[min(len(xs)-1, int(len(xs)*p))]

for conc in sorted({int(r["concurrency"]) for r in rows}):
    sub = [r for r in rows if int(r["concurrency"]) == conc]
    ok = [r for r in sub if r["ok"] == "1"]
    ttft = [float(r["ttft_ms"]) for r in ok]
    tpot = [float(r["tpot_ms"]) for r in ok]
    err = 1 - len(ok) / len(sub)
    print(f"并发 {conc:>3}  错误率 {err:>5.1%}  TTFT P50/P95 {pct(ttft,.5):.0f}/{pct(ttft,.95):.0f}ms  "
          f"TPOT P50/P95 {pct(tpot,.5):.1f}/{pct(tpot,.95):.1f}ms")
print("结论写法：先指拐点，再说瓶颈在 Prefill 还是 Decode，最后给容量建议")
