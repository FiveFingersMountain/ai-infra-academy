#!/usr/bin/env python3
"""GPU 算力平台与调度 · 一键运行
CPU 可跑脚本依次执行并打印结果；需要 GPU / 服务 / 依赖的只打印启动命令。
用法：python run_all.py
"""
import os, subprocess, sys, json, shlex, importlib.util

BASE = os.path.dirname(os.path.abspath(__file__))
PLAN = json.loads(r'''[
  {
    "cmd": "python scripts/billing.py --file scripts/pods.json --price 12",
    "note": "按 namespace 估算卡小时与金额（样例数据）",
    "cwd": ".",
    "run": true
  },
  {
    "cmd": "python scripts/tco.py --gpus 32 --gpu_price 120000",
    "note": "自建 vs 云租 3 年 TCO（无需 GPU）",
    "cwd": ".",
    "run": true
  },
  {
    "cmd": "python rag_eval.py",
    "note": "RAG 检索质量评测（Hit@k / MRR / 拒答混淆矩阵）",
    "cwd": "labs",
    "run": true
  },
  {
    "cmd": "python memory_budget.py",
    "note": "推理显存预算与并发上限",
    "cwd": "labs",
    "run": true
  },
  {
    "cmd": "python cost_report.py",
    "note": "每百万 token 成本核算",
    "cwd": "labs",
    "run": true
  },
  {
    "cmd": "python rl_pipeline.py",
    "note": "RL 数据流版本 / 队列 / 背压模拟",
    "cwd": "labs",
    "run": true
  },
  {
    "cmd": "python -m unittest test_labs -v",
    "note": "全量单测（验证示例数字）",
    "cwd": "labs",
    "run": true
  },
  {
    "cmd": "python qa_service.py --port 8000",
    "note": "带引用检索问答服务（长驻进程，按 Ctrl+C 退出）",
    "cwd": "labs",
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
