# train_mem.py —— 粗算 7B 级模型在 Adam + FP16 下的单卡驻留
# 用法：python train_mem.py --params 7 --seq 2048 --batch 4 --hidden 4096 --layers 32
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--params", type=float, default=7, help="参数量（十亿）")
    ap.add_argument("--seq", type=int, default=2048)
    ap.add_argument("--batch", type=int, default=4)
    ap.add_argument("--hidden", type=int, default=4096)
    ap.add_argument("--layers", type=int, default=32)
    ap.add_argument("--act_bytes", type=int, default=2, help="激活精度字节（BF16=2）")
    a = ap.parse_args()
    P = a.params * 1e9
    param = P * 2 / 1e9          # FP16 参数 GB
    grad = P * 2 / 1e9           # FP16 梯度 GB
    master = P * 4 / 1e9         # FP32 master 权重 GB
    adam = P * 8 / 1e9           # 一阶+二阶动量 GB
    # 粗略：每层每 token 激活约 hidden × 若干中间张量；这里用系数 10 做量级估算
    act = a.batch * a.seq * a.hidden * a.layers * 10 * a.act_bytes / 1e9
    total = param + grad + master + adam + act
    print(f"参数 {param:.1f}G | 梯度 {grad:.1f}G | master {master:.1f}G | Adam {adam:.1f}G | 激活≈{act:.1f}G")
    print(f"→ 单卡粗算合计 ≈ {total:.1f} GB（未含通信缓冲与碎片）")
    print("结论：>24G 就必须分片（ZeRO/FSDP）或 LoRA；激活可用重计算压缩")

if __name__ == "__main__":
    main()
