# check_n.py —— 判断当前重复次数是否足以区分两组吞吐
# 用法：python check_n.py a1.csv a2.csv
# 作用：在“优化后更快”的结论前，先确认差异不是噪声
import csv, sys, statistics

def load(path):
    vals = [float(r["throughput"]) for r in csv.DictReader(open(path, encoding="utf-8"))]
    return vals

a1 = load(sys.argv[1]); a2 = load(sys.argv[2])
m1, m2 = statistics.mean(a1), statistics.mean(a2)
s1, s2 = statistics.stdev(a1), statistics.stdev(a2)
se = (s1**2 / len(a1) + s2**2 / len(a2)) ** 0.5
d = (m1 - m2) / se
print(f"A 均值 {m1:.1f} (n={len(a1)})  B 均值 {m2:.1f} (n={len(a2)})")
print(f"差异幅度 {m2-m1:.1f}  z ≈ {d:.2f}（经验阈值 |z|≥2 才值得下结论）")
print("若 |z|<2：加重复次数，或先检查噪声来源（warmup / 输入长度 / 并发抖动）")
