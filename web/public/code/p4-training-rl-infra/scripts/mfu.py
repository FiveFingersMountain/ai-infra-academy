# mfu.py —— 用 tokens/s 与模型参数量估算 MFU（训练）
# 用法：python mfu.py --tokens_per_s 12000 --params 1.5 --peak_tflops 312
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tokens_per_s", type=float, required=True)
    ap.add_argument("--params", type=float, required=True, help="参数量（十亿）")
    ap.add_argument("--peak_tflops", type=float, default=312, help="单卡峰值 TFLOPS（按卡型查）")
    a = ap.parse_args()
    # 训练每 token 约 6×参数量 FLOPs（前向 2 + 反向 4）
    achieved = 6 * a.params * 1e9 * a.tokens_per_s
    mfu = achieved / (a.peak_tflops * 1e12)
    print(f"实际算力 ≈ {achieved/1e12:.1f} TFLOPS，MFU ≈ {mfu*100:.1f}%")
    print("提示：MFU 低先查数据 IO、通信与 batch，不要先怪框架")

if __name__ == "__main__":
    main()
