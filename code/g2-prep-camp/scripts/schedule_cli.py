# schedule_cli.py —— 课表 CLI：读 CSV 输出周视图，支持按天筛选
# 用法：python schedule_cli.py schedule.csv [--day 周一]
import argparse, csv, sys
from collections import defaultdict

def load(path):
    with open(path, encoding="utf-8-sig") as f:  # utf-8-sig：兼容 Windows 带 BOM 的 CSV
        return list(csv.DictReader(f))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("file", help="课表 CSV（列：day,time,course,room）")
    ap.add_argument("--day", default=None, help="只显示某天，如：周一")
    a = ap.parse_args()
    rows = load(a.file)
    if not rows:
        print("CSV 为空：请检查列名是否为 day,time,course,room"); sys.exit(1)
    by_day = defaultdict(list)
    for r in rows:
        by_day[r["day"]].append(f"{r['time']}  {r['course']} @ {r['room']}")
    days = [a.day] if a.day else sorted(by_day)
    for d in days:
        print(f"== {d} ==")
        for line in by_day.get(d, []):
            print("  " + line)
        if d not in by_day:
            print("  （无课程）")

if __name__ == "__main__":
    main()
