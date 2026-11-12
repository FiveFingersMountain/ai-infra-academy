#!/usr/bin/env python3
"""vLLM / SGLang 推理优化 · 一键运行
CPU 可跑脚本依次执行并打印结果；需要 GPU / 服务 / 依赖的只打印启动命令。
用法：python run_all.py
"""
import os, subprocess, sys

BASE = os.path.dirname(os.path.abspath(__file__))
PLAN = [
    {"cmd":"python scripts/kv_memory.py --layers 28 --kv_heads 4 --head_dim 128 --context 4096 --concurrency 64 --weights_gib 14 --gpu_gib 24","note":"KV 显存估算（无需 GPU）","cwd":".","run":true},
    {"cmd":"python scripts/cost.py --tok_per_h 2400000 --gpu_cost_h 12 --gpus 1 --util 0.7","note":"每百万 token 成本核算（无需 GPU）","cwd":".","run":true}
  ]

def main():
    ok = fail = 0
    for e in PLAN:
        print()
        print("=== " + e["note"] + " ===")
        print("$ " + e["cmd"])
        if not e["run"]:
            print("  （跳过：需要环境，命令见上；按 README 自测）")
            continue
        try:
            subprocess.run(e["cmd"], shell=True, cwd=os.path.join(BASE, e["cwd"]), check=True)
            ok += 1
        except subprocess.CalledProcessError:
            print("  [失败] 退出码非 0 —— 检查依赖与参数后重试（常见：pip install -r requirements-basic.txt）")
            fail += 1
    print()
    print(f"完成：{ok} 个通过，{fail} 个失败；GPU/服务类脚本请按 README 在对应环境运行。")

if __name__ == "__main__":
    main()
