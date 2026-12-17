#!/usr/bin/env python3
"""vLLM / SGLang 推理优化 · 一键运行
CPU 可跑脚本依次执行并打印结果；需要 GPU / 服务 / 依赖的只打印启动命令。
用法：python run_all.py
"""
import os, subprocess, sys, json, shlex, importlib.util

BASE = os.path.dirname(os.path.abspath(__file__))
PLAN = json.loads(r'''[
  {
    "cmd": "python scripts/kv_memory.py --layers 28 --kv_heads 4 --head_dim 128 --context 4096 --concurrency 64 --weights_gib 14 --gpu_gib 24",
    "note": "KV 显存估算（无需 GPU）",
    "cwd": ".",
    "run": true
  },
  {
    "cmd": "python scripts/cost.py --tok_per_h 2400000 --gpu_cost_h 12 --gpus 1 --util 0.7",
    "note": "每百万 token 成本核算（无需 GPU）",
    "cwd": ".",
    "run": true
  },
  {
    "cmd": "python scripts/quant_check.py",
    "note": "样例 3：量化加载 + 精度冒烟（最小闭环）（参数与环境见讲义）",
    "cwd": ".",
    "run": false
  },
  {
    "cmd": "python scripts/observe_lifecycle.py",
    "note": "样例 4：单请求生命周期观测（直观看到 Prefill 与 Decode 的分界）（参数与环境见讲义）",
    "cwd": ".",
    "run": false
  },
  {
    "cmd": "python scripts/sweep.py",
    "note": "样例 5：并发矩阵自动实验（多档并发 → CSV → 找 SLO 拐点）（参数与环境见讲义）",
    "cwd": ".",
    "run": false
  },
  {
    "cmd": "python scripts/metrics.py",
    "note": "样例 7：拉取 vLLM /metrics 诊断抢占与队列（参数与环境见讲义）",
    "cwd": ".",
    "run": false
  },
  {
    "cmd": "python scripts/bench.py",
    "note": "6.3 压测脚本骨架（可直接套用）（参数与环境见讲义）",
    "cwd": ".",
    "run": false
  }
]''')

def main():
    ok = fail = 0
    for e in PLAN:
        print()
        print("=== " + e["note"] + " ===")
        print("$ " + e["cmd"])
        if not e["run"]:
            print("  （跳过：需要环境，命令见上；按 README 自测）")
            continue
        if e["cwd"] == "rag":
            missing = [name for name in ("jieba", "numpy", "rank_bm25") if importlib.util.find_spec(name) is None]
            if missing:
                print("  [需依赖] 先执行 python -m pip install -r rag/requirements-basic.txt；缺少：" + ", ".join(missing))
                continue
        try:
            args = shlex.split(e["cmd"])
            if args and args[0] in ("python", "python3", "python.exe"):
                args[0] = sys.executable
            subprocess.run(args, cwd=os.path.join(BASE, e["cwd"]), check=True)
            ok += 1
        except subprocess.CalledProcessError:
            print("  [失败] 退出码非 0 —— 检查依赖与参数后重试（常见：pip install -r requirements-basic.txt）")
            fail += 1
    print()
    print(f"完成：{ok} 个通过，{fail} 个失败；GPU/服务类脚本请按 README 在对应环境运行。")
    return 1 if fail else 0

if __name__ == "__main__":
    sys.exit(main())
