# rl_budget.py —— 粗算 RL 一步里 rollout 与训练的时间占比
# 用法：python rl_budget.py --prompts 256 --gen_tokens 512 --gen_tps 2000 --train_step_s 8
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--prompts", type=int, default=256)
    ap.add_argument("--gen_tokens", type=int, default=512)
    ap.add_argument("--gen_tps", type=float, default=2000, help="rollout 引擎总输出 token/s")
    ap.add_argument("--train_step_s", type=float, default=8)
    a = ap.parse_args()
    gen_s = a.prompts * a.gen_tokens / a.gen_tps
    total = gen_s + a.train_step_s
    print(f"rollout ≈ {gen_s:.1f}s，训练 ≈ {a.train_step_s:.1f}s，一步合计 ≈ {total:.1f}s")
    print(f"rollout 占比 {gen_s/total*100:.0f}% —— 占比高就先优化采样并发/长度，而不是调训练超参")
    print("若要提速：缩短生成长度、提高并发、把 reward 服务与生成流水线化")

if __name__ == "__main__":
    main()
