# 完整讲义与学习安排 · 分布式训练与 RL Infra

> 本页收录刷新后的课程讲义和学习安排。图文阅读、代码运行与实际 GPU / 多卡实验分别进行；讲义中的班型、算力和人工服务安排以购买订单实际约定为准。

[打开本课配套代码与下载](/courses/p4-training-rl-infra/code)

# p4 · 训练 / RL Infra 训练营（12 周）

> 适用版本：PyTorch 2.8 / CUDA 12.6 / NCCL 2.24 / Megatron-LM 0.12 / DeepSpeed 0.16 / Verl 0.4 / Kubernetes 1.32
> 课程编号：p4 ｜ 总学时：144h ｜ 班型：训练营 12 周，限 15 人 ｜ 价格带：¥12,800~19,800
> 前置：PyTorch 训练经验 + 多卡/NCCL 概念 + 能读 C++/Python + 技术面试
> 上游文档：`CURRICULUM.md` 第 3、4、5、6、7、8、10 节

---

## 1. 课程定位

**一句话**：把“能跑通单机训练”的资深工程师或研究生，训练成“能在多机多卡上把训练跑稳、跑快、跑完”的人。

p4 不教模型结构，也不教怎么调参炼丹。它解决的是训练系统里最贵的三类事故：

1. 训了三天 loss 不收敛，最后发现是数据并行下的 shuffle 或精度问题；
2. 加卡后吞吐不涨反降，NCCL 日志看不懂，只能把 TP/PP 挨个试；
3. 第 9 天节点挂了，checkpoint 不完整，只能从头再来。

这门课的难度和价格都来自同一个事实：**多卡训练的故障又贵又隐蔽**。单卡报错有栈，多卡 hang 可能只有一行 timeout；单卡慢可以慢慢试，多卡慢一次试错就是几小时卡时。

结课时，学员要交付一个可复现的多卡训练或 RL 编排 capstone，附完整复现报告：loss 曲线、吞吐、显存、故障记录，一个都不能少。

**在整棵树里的位置**：L2 方向 B 的最高阶课程，L3 作品层。它接受 p2/p3 结业或等价经验，但必须通过技术面试，不接受跳级直上。

---

## 2. 适合与不适合

### 适合

- 资深工程师、研究生，写过完整的 PyTorch 训练循环（数据、前向、反向、优化器、保存）；
- 用过 DDP 或 FSDP，知道 all-reduce 是什么，但没系统排过多机多卡故障；
- 能读 C++ 与 Python，遇到框架源码不怵，愿意看 profiler 和日志；
- 有明确的研究或工作题目，需要在 12 周内跑出可复现实验；
- 能保证每周 12~15 小时（4h 直播 + 8~11h 实验/窗口）。

### 不适合

- 只调用过推理 API 或微调脚本，没自己写过训练循环的人 → 先补 PyTorch 基础；
- 想学 Transformer 理论、Prompt 工程、应用开发的人 → 方向不对；
- 无法保证固定实验窗口、想绕过技术面试，或指望“交钱就过”的人 → 本课不接受，多卡实验必须到场；
- 主要诉求是“拿证 / 包就业 / 保薪资”的人 → 本课只交付系统能力与复现报告。

**一句话判断**：如果你能独立解释“为什么 8 卡训练的吞吐不是单卡的 8 倍”，并说得出至少两个验证方法，你已经接近入学水平；如果完全没概念，先去做完一次 DDP 实验再来。

---

## 3. 前置与入学测评

### 3.1 硬性前置

1. PyTorch：能独立写训练循环，理解 autograd、混合精度、DataLoader、checkpoint；
2. 分布式概念：知道 DP/TP/PP、all-reduce、rank/world size，不要求手写过；
3. 代码能力：能读 C++/Python，能改框架配置，能用 profiler 与日志定位；
4. 通过 45 分钟技术面试（不唯学历、不唯论文）。

### 3.2 技术面试

| 模块 | 形式 | 考察点 | 通过线 |
|---|---|---|---|
| PyTorch 训练 | 追问项目 | 显存构成、混合精度、数据加载、恢复训练 | 能说清自己踩过的坑 |
| 分布式基础 | 口述 | DP/TP/PP 区别、all-reduce、通信量估算 | 概念不混，知道代价 |
| 排障思路 | 场景题 | loss 不收敛、吞吐骤降、NCCL hang | 有分层假设与验证顺序 |
| 代码阅读 | 片段题 | 读一段训练/通信代码，指出问题 | 能定位到具体行或配置 |

- 面试 45 分钟，允许查文档，不允许代答；两次机会，间隔至少 2 周。
- 未通过：给出补课清单（通常是 DDP + NCCL + profiler），不建议硬上。
- 面试不考算法题，不考八股；重点看“是否真的跑过、是否能自己定位”。

### 3.3 硬件门槛（报名前必须确认）

| 项目 | 规格 | 规则 |
|---|---|---|
| 卡型 | 4×A10（24G×4）或 2×A100（80G×2） | 二选一，按 capstone 需求分配 |
| 使用方式 | 限时窗口，非独占整月 | 窗口内可 SSH / 提交任务 |
| 配额 | 每人每周 24h | 含调试、训练、复现 |
| 预约 | 需提前 48h 预约 | 未预约不保证有卡 |
| 单次时长 | 建议 ≤6h，长任务用 checkpoint 续跑 | 超时任务会被回收 |

- 报名时需确认未来 12 周每周能排出至少两个固定窗口；不能保证者建议延期。
- 课程不提供本地 GPU 方案；本地卡型号不符会导致分布式实验无法对齐。
- 卡时超出配额的，按云平台市价自付；课程不承诺无限算力。

### 3.4 为什么不建议“自学硬扛”

- **故障太隐蔽**：NCCL hang 往往要十几分钟才报 timeout，自学者一晚可能只复现一次，缺少对照就很难判断是代码、网络还是驱动。
- **试错成本高、时间不可控**：多卡窗口按小时计费，盲目试 TP/PP 的卡时费用很容易接近甚至超过学费；12 周有节奏地推进，比“有空再搞”更可能跑出完整结果。
- **不知道“正常”长什么样**：没有基线数据，看到 40% 的 MFU 以为是框架问题，其实是模型或并行配置的常态。
- **一个人看不到全链路**：hang 需要同时看多个 rank、网卡、交换机与存储，单人很难在窗口内交叉验证；同样的坑，讲师和同学已经踩过。

> 合规说明：以上是学习方式建议，不构成任何效果承诺；是否报名由学员自行判断。

---

## 4. 可验证目标

结课时，学员必须能独立完成以下动作：

1. 给出一个训练任务的显存账：参数、梯度、优化器状态、激活、通信缓冲各占多少；
2. 在 DDP、ZeRO-2/3、FSDP 之间做选择，并用数据解释吞吐与显存 trade-off；
3. 配出 TP/PP/DP 的一种组合，估算通信量，解释为什么吞吐没有线性扩展；
4. 设计 checkpoint 策略，完成一次“杀掉进程后从断点续训”的演示；
5. 定位一次数据加载瓶颈，给出存储、num_workers、prefetch 的调整依据；
6. 复现并定位一次 NCCL hang 或降速，能读懂 NCCL 日志关键行；
7. 解释混合精度下的 loss spike，给出至少三种稳定化手段及代价；
8. 搭出最小 RL 编排（PPO/GRPO + rollout），并写出含 loss 曲线、吞吐、显存、故障记录的复现报告，能答辩 15 分钟。

**不包含**：CUDA kernel 编写、模型结构创新、RL 算法理论证明、万卡集群建设。

---

## 5. 模块大纲

| 周次 | 主题 | 关键内容 | 实验 | 产出 |
|---|---|---|---|---|
| W1 | 训练系统全景与显存账 | 参数/梯度/优化器/激活、MFU、吞吐口径、单卡基线 | Lab1：给 7B 模型算显存账并验证 | 显存预算表 |
| W2 | 数据并行、ZeRO、FSDP | DDP、ZeRO-1/2/3、FSDP 分片、通信量、offload | Lab2：DDP vs ZeRO vs FSDP 对照 | 并行方案对比 |
| W3 | Megatron 3D 并行 | TP/PP/DP 切分、流水气泡、微批、重计算、拓扑 | Lab3：跑通 TP=2、PP=2 的小模型训练 | 3D 并行配置 |
| W4 | Checkpoint、容错与恢复 | 分片保存、异步 checkpoint、一致性、断点续训、故障注入 | Lab4：训练中杀进程并恢复 | 容错演练记录 |
| W5 | 数据加载与 IO 瓶颈 | Dataset/DataLoader、num_workers、prefetch、对象存储、缓存 | Lab5：三种存储与参数组合的吞吐对比 | IO 基准报告 |
| W6 | NCCL/通信排障 | 拓扑、NCCL 日志、hang 与降速、IB/RoCE、超时参数 | Lab6：复现一次 hang 并定位 | 通信排障报告 |
| W7 | 混合精度与稳定性 | BF16/FP16、loss scale、grad clip、spike 定位、数值断言 | Lab7：制造并修复一次 loss spike | 稳定性报告 |
| W8 | RL Infra 基础 | PPO/GRPO、actor/reference/reward、Verl 架构、资源模型 | Lab8：跑通最小 GRPO 流程 | RL 架构图 |
| W9 | Rollout 编排与采样效率 | 生成引擎、采样并发、长短序列、reward 服务、背压 | Lab9：调 rollout 并发与 batch 配比 | 采样效率报告 |
| W10 | 大规模调度与容错 | K8s/ Slurm、 gang scheduling、弹性训练、故障恢复 | Lab10：模拟节点故障与任务重调度 | 调度与容错记录 |
| W11 | 性能剖析与调优 | profiler、trace、通信/计算重叠、MFU 提升、回归基线 | Lab11：把 MFU 提升一个可解释的幅度 | 调优报告 |
| W12 | Capstone 答辩 | 结果复核、复现步骤、故障复盘、答辩与互评 | Capstone 终审 | 代码 + 复现报告 + 答辩 |

**每周节奏**：1 次直播（4h，原理 + 源码/日志拆解 + 演示）+ 1 次 1v1 或小组评审（30~45 分钟）+ 实验窗口（8~11h）。里程碑每两周一次，未过里程碑不得进入下一阶段。

### 5.1 系统架构：训练系统分层视图

一次训练 step 的链路可以拆成五层，排障时按层定位，不要一上来就怀疑框架：

```text
数据层     Dataset / DataLoader / 对象存储 / 缓存
  ↓
计算层     forward → backward → optimizer（算子 + 显存）
  ↓
并行层     DP / TP / PP / EP 的切分与集合通信
  ↓
存储层     checkpoint 写入（本地 NVMe / 并行文件系统 / 对象存储）
  ↓
调度层     Slurm / K8s（gang scheduling、抢占、故障重调度）
```

三条独立瓶颈，必须分开测：

- **显存**：参数、梯度、优化器状态、激活、通信缓冲五本账；
- **通信**：DP 的 AllReduce、TP 的 AllReduce、PP 的 P2P、EP 的 All-to-All；
- **数据**：IO 带宽、`num_workers`、prefetch、缓存命中。

**口径先统一**：吞吐用 tokens/s 或 samples/s；效率用 MFU（实际 FLOPs ÷ 峰值 FLOPs）；显存看峰值而不是稳态。不同口径的“快”没有可比性。

### 5.2 关键技术微观拆解

#### (1) 显存账：为什么 7B 也放不进 24G

以 7B 参数、FP16 混合精度、Adam 为例，单卡驻留的粗账：

| 组成 | 估算 | 说明 |
|---|---|---|
| 参数（FP16） | 7B × 2B = **14GB** | 前向要用 |
| 梯度（FP16） | 7B × 2B = **14GB** | 反向产生 |
| FP32 master 权重 | 7B × 4B = **28GB** | 优化器更新 |
| Adam 一阶/二阶动量 | 7B × 8B = **56GB** | 各 4B/参数 |
| 激活 | 与 batch×seq×hidden×层数 成正比 | 重计算可换显存 |

- 光“参数 + 梯度 + 优化器状态”就已经 **112GB**，还没算激活和通信缓冲；
- 24G 卡放不下 → 必须用 ZeRO/FSDP 把状态分片，或用 LoRA 只训练少量参数；
- **激活显存**是第二个大头：`activation ∝ batch × seq_len × hidden × layers`，这就是为什么要 gradient checkpointing（用一次额外前向换显存）；
- 报告里必须写清“峰值显存出现在哪一步”，否则等于没测。

#### (2) DDP / ZeRO / FSDP：分的是什么

- **DDP**：每张卡保留完整模型与梯度，反向做梯度 AllReduce；显存不省，通信量 = 梯度大小；
- **ZeRO-1**：只分片优化器状态；**ZeRO-2**：再分片梯度；**ZeRO-3**：连参数也分片，用时 all-gather；
- **FSDP**：参数分片 + 前向/反向按层 all-gather，算完释放；本质是“PyTorch 原生的 ZeRO-3”；
- **trade-off**：分片越彻底，单卡显存越省，但 all-gather 通信越多、实现越复杂；
- 选择次序：单卡能放下 → DDP；放不下 → ZeRO-2/FSDP；再大 → 上 TP/PP。

#### (3) 3D 并行与通信量估算

- **DP**：每步一次梯度 AllReduce，通信量 ≈ 参数量 × 2B（FP16）；
- **TP**：每层前后各一次 AllReduce，通信量 ∝ `hidden × batch`，TP 越大通信占比越高；
- **PP**：段间 P2P 传激活，气泡比 ≈ `(p−1)/(m+p−1)`（p 段数，m 微批数）；
- **扩展效率** = 计算时间 ÷（计算时间 + 通信时间）；通信占比上升，加卡收益就下降；
- 直觉：TP 适合机内 NVLink，PP 适合跨机，DP 最通用；**没有一种并行能免疫通信**。

#### (4) Checkpoint 一致性：缺一样就白存

一个可恢复的 checkpoint 至少包含：模型权重、优化器状态、学习率调度器、当前 step、RNG 状态、数据加载位置（或确定性采样种子）。

- **原子写**：先写临时目录 → `fsync` → `rename`，避免“写一半断电”；
- **分片保存**：每个 rank 只写自己的分片，元数据记录分片布局；
- **异步 checkpoint**：先把状态拷到 CPU/暂存区，再后台写存储，训练不阻塞；
- **验证**：恢复后 loss 必须连续、step 不重不漏；只存权重不存优化器 = 从零热身。

#### (5) NCCL 排障：hang 先看日志与拓扑

- `NCCL_DEBUG=INFO`（排查时 `NCCL_DEBUG_SUBSYS=ALL`）看 ring/tree 算法、网卡、路径；
- `NCCL_TIMEOUT` 决定多久报超时；hang 常见于：某 rank 掉队、网卡降速、交换机丢包、GPU 直连拓扑不一致；
- 降速定位顺序：`nvidia-smi topo -m` 看拓扑 → 网卡速率/误码 → 交换机端口 → NCCL 日志；
- **不要一 hang 就重启节点**：重启会抹掉证据，先保存 `nvidia-smi`、dmesg、NCCL 日志。

#### (6) 混合精度稳定性：loss spike 怎么来的

- BF16 动态范围大、一般不需要 loss scale；FP16 需要动态 loss scale，溢出会 skip step；
- spike 常见原因：脏数据、学习率过大、梯度爆炸、数值溢出、batch 内极端样本；
- 稳定化手段及代价：grad clip（可能抑制有效更新）、lr warmup（前期慢）、BF16（显存略高）、数据过滤（可能丢样本）；
- **报告要求**：给出 spike 前后的 loss/grad norm 曲线，证明修复有效，而不是“调小了就好了”。

#### (7) RL Infra：rollout 与 training 是两套资源模型

- PPO/GRPO 的一步：actor 生成（rollout）→ reward 打分 → 计算优势 → 更新 actor（可选 critic）；
- **GRPO 去掉 critic**，用组内相对优势，显存更省，但依赖足够采样；
- rollout 用推理引擎（vLLM/SGLang），training 用训练引擎，两者显存与并行方式不同；
- **采样效率**决定 RL 的实际吞吐：生成长度分布、并发、reward 服务延迟、背压缺一不可；
- 常见误区：把 rollout 当训练算显存、只看生成速度不看端到端 step 时间。

### 5.3 代码样例（可运行 / 可套用，中文注释）

#### 样例 1：训练显存估算（CPU 可跑）

```python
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
```

#### 样例 2：DDP 最小骨架（单机多卡可跑）

```python
# ddp_min.py —— 单机多卡 DDP 训练骨架
# 启动：torchrun --nproc_per_node=2 ddp_min.py
import os
import torch
import torch.distributed as dist
from torch.nn.parallel import DistributedDataParallel as DDP

def main():
    dist.init_process_group("nccl")
    rank = dist.get_rank()
    torch.cuda.set_device(rank)
    model = torch.nn.Linear(1024, 1024).cuda()
    ddp = DDP(model, device_ids=[local_rank])
    opt = torch.optim.AdamW(ddp.parameters(), lr=1e-4)
    for step in range(5):
        x = torch.randn(32, 1024, device="cuda")
        loss = ddp(x).pow(2).mean()
        opt.zero_grad(); loss.backward(); opt.step()
        if rank == 0:
            print(f"step {step} loss {loss.item():.4f}")
    dist.destroy_process_group()

if __name__ == "__main__":
    main()
```

#### 样例 3：FSDP 分片配置片段

```python
# fsdp_shard.py —— FSDP 包装 + 混合精度（片段，接入训练循环即可）
import torch
from torch.distributed.fsdp import FullyShardedDataParallel as FSDP
from torch.distributed.fsdp import MixedPrecision, ShardingStrategy

mp = MixedPrecision(param_dtype=torch.bfloat16, reduce_dtype=torch.bfloat16, buffer_dtype=torch.bfloat16)
model = FSDP(
    model,
    sharding_strategy=ShardingStrategy.FULL_SHARD,  # ZeRO-3 等价
    mixed_precision=mp,
    device_id=torch.cuda.current_device(),
)
# 注意：FSDP 需要在 init_process_group 之后、且每个 rank 都构造模型再包装
```

#### 样例 4：可恢复 checkpoint（权重 + 优化器 + 调度器 + step）

```python
# ckpt.py —— 保存/恢复训练状态（含 RNG 与 step）
import os, random
import numpy as np, torch

def save(ckpt_dir, model, opt, sched, step):
    os.makedirs(ckpt_dir, exist_ok=True)
    tmp = ckpt_dir + ".tmp"
    os.makedirs(tmp, exist_ok=True)
    torch.save(model.state_dict(), f"{tmp}/model.pt")
    torch.save(opt.state_dict(), f"{tmp}/opt.pt")
    torch.save(sched.state_dict(), f"{tmp}/sched.pt")
    torch.save({"step": step, "rng": random.getstate(),
                "np": np.random.get_state(), "torch": torch.get_rng_state()}, f"{tmp}/meta.pt")
    os.replace(tmp, ckpt_dir)          # 原子替换：写一半不会污染旧 checkpoint

def load(ckpt_dir, model, opt, sched):
    model.load_state_dict(torch.load(f"{ckpt_dir}/model.pt"))
    opt.load_state_dict(torch.load(f"{ckpt_dir}/opt.pt"))
    sched.load_state_dict(torch.load(f"{ckpt_dir}/sched.pt"))
    meta = torch.load(f"{ckpt_dir}/meta.pt")
    random.setstate(meta["rng"]); np.random.set_state(meta["np"]); torch.set_rng_state(meta["torch"])
    return meta["step"]
```

#### 样例 5：NCCL 带宽自测（多卡可跑）

```python
# nccl_bw.py —— 测 all_reduce 的有效带宽，判断通信是否是瓶颈
# 启动：torchrun --nproc_per_node=2 nccl_bw.py
import time
import torch
import torch.distributed as dist

def main():
    dist.init_process_group("nccl")
    local_rank = int(__import__("os").environ["LOCAL_RANK"]); torch.cuda.set_device(local_rank)
    for mb in (16, 64, 256):
        t = torch.ones(mb * 1024 * 1024 // 4, device="cuda")
        for _ in range(3): dist.all_reduce(t)   # warmup
        torch.cuda.synchronize(); t0 = time.perf_counter()
        for _ in range(10): dist.all_reduce(t)
        torch.cuda.synchronize(); dt = (time.perf_counter() - t0) / 10
        if rank == 0:
            print(f"{mb:4d}MB all_reduce {dt*1000:7.2f}ms  有效带宽≈{mb/1024/dt:6.1f} GB/s")
    dist.destroy_process_group()

if __name__ == "__main__":
    main()
```

#### 样例 6：MFU 计算（报告必填）

```python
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
```

#### 样例 7：RL rollout 资源模拟（CPU 可跑）

```python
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
```

### 5.4 业界实践（真实可查，注明口径）

- **ZeRO**：DeepSpeed 的 ZeRO-1/2/3 把优化器状态、梯度、参数依次分片（论文 [arXiv:1910.02054](https://arxiv.org/abs/1910.02054)）；公开报告显示可显著降低单卡显存，代价是更多通信——**收益随规模与并行度变化，以自己环境为准**。
- **Megatron-LM**：NVIDIA 的 TP/PP/DP 3D 并行实现（[arXiv:1909.08053](https://arxiv.org/abs/1909.08053)），是理解张量并行切分与流水气泡的必读材料。
- **FSDP**：[PyTorch 官方文档](https://pytorch.org/docs/stable/fsdp.html)给出 FULL_SHARD / SHARD_GRAD_OP / HYBRID_SHARD 三档策略；本质是把 ZeRO-3 做进框架，支持 CPU offload。
- **Verl**：面向 RLHF/GRPO 的开源编排框架（[github.com/volcengine/verl](https://github.com/volcengine/verl)），把 actor/rollout/reward 拆成可独立伸缩的服务；公开示例覆盖 PPO/GRPO 流程。
- **GRPO**：DeepSeekMath（[arXiv:2402.03300](https://arxiv.org/abs/2402.03300)）提出组内相对优势、去掉 critic；是否适合你的任务，要用采样效率与稳定性数据判断。
- **MFU 口径**：不同论文对 FLOPs 计数（是否含重计算、是否含 attention）不同，引用时必须写明口径，否则数字不可比。

**使用原则**：论文数字只做“方法依据”，课程报告里必须写自己环境测到的吞吐、显存与 MFU。

### 5.5 测试与验收（命令 + 检查清单）

```bash
# 1) 环境与拓扑
nvidia-smi
nvidia-smi topo -m
python -c "import torch; print(torch.__version__, torch.cuda.device_count())"

# 2) NCCL 自测（多卡）
torchrun --nproc_per_node=2 nccl_bw.py

# 3) 显存与吞吐
nvidia-smi --query-gpu=memory.used,utilization.gpu --format=csv -l 1

# 4) profiler（PyTorch）
python -m torch.utils.bottleneck train.py
```

验收清单：

- [ ] 显存账理论值与实测误差 < 15%，且能指出峰值出现在哪一步；
- [ ] 并行方案有对照数据（DDP vs ZeRO/FSDP），batch 与数据一致；
- [ ] checkpoint 恢复后 loss 连续、step 不重不漏；
- [ ] NCCL 排障有日志、有拓扑、有修复动作与验证；
- [ ] MFU 计算写清口径，报告里有基线、变量、结论与边界。

### 5.6 常见坑与排障清单（照着查，不用猜）

| 现象 | 最可能原因 | 排查动作 | 处理 |
|---|---|---|---|
| 加卡后吞吐不涨 | batch 没随卡数放大；通信占比高 | 看 step time 与 NCCL 带宽 | 同步放大 global batch；改 TP/PP 组合 |
| 启动即 OOM | 激活/优化器状态超限 | 看峰值显存出现在前向还是反向 | 开重计算、ZeRO/FSDP、降 batch |
| 训练 hang | 某 rank 掉队、网卡降速、超时 | `NCCL_DEBUG=INFO`、看各 rank 进度 | 修链路；设合理 timeout；不要直接重启 |
| loss 突然 spike | 脏数据、lr 过大、数值溢出 | 看 grad norm 与异常样本 | grad clip、warmup、BF16、过滤数据 |
| 恢复后 loss 跳变 | 只存了权重，没存优化器/RNG | 对照 checkpoint 内容 | 存全量状态；恢复后先跑几步验证 |
| 数据加载慢 | num_workers 不足、存储带宽低 | `iostat`、CPU 利用率、缓存命中 | 调 workers/prefetch、换缓存层 |
| RL 吞吐低 | rollout 占比高、reward 服务慢 | 用 `rl_budget.py` 拆时间 | 提并发、缩短长度、流水线化 |
| MFU 偏低 | 数据/通信/小 batch | 先排除 IO 与通信 | 再谈 kernel 与算子 |

**排障顺序（四看）**：先看**显存峰值出现在哪一步** → 再看**通信带宽与拓扑** → 再看**数据 IO** → 最后才怀疑算子与框架。**先排除前三层，再动模型代码。**

### 5.7 扩展阅读与工具链

- **论文**：ZeRO（[arXiv:1910.02054](https://arxiv.org/abs/1910.02054)）、Megatron-LM（[arXiv:1909.08053](https://arxiv.org/abs/1909.08053)）、PPO（[arXiv:1707.06347](https://arxiv.org/abs/1707.06347)）、GRPO/DeepSeekMath（[arXiv:2402.03300](https://arxiv.org/abs/2402.03300)）、FlashAttention（[arXiv:2205.14135](https://arxiv.org/abs/2205.14135)）；
- **官方文档**：[PyTorch FSDP](https://pytorch.org/docs/stable/fsdp.html) / [DDP](https://pytorch.org/docs/stable/notes/ddp.html) 文档、[DeepSpeed ZeRO 文档](https://www.deepspeed.ai/docs/config_init/)、[Megatron-LM README](https://github.com/NVIDIA/Megatron-LM)、[Verl 文档](https://verl.readthedocs.io/)、[NCCL User Guide](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/)；
- **工具**：`torchrun`、PyTorch Profiler、`nvidia-smi topo -m`、`NCCL_DEBUG=INFO`、`nsys`/`ncu`（有权限时）、W&B/TensorBoard；
- **可核查案例**：各框架的 examples 目录与 release note 是“能跑通”的最短路径；引用 benchmark 时写明模型、卡型与口径。

---

## 6. 实验与项目

### 6.1 十一个实验（必做，按窗口预约）

| 实验 | 任务 | 验收标准 | 常见坑 |
|---|---|---|---|
| Lab1 | 显存账 | 理论值与实测误差 < 15%；能解释差异 | 漏算激活与通信缓冲 |
| Lab2 | 并行对照 | DDP/ZeRO/FSDP 三组数据；吞吐与显存齐全 | batch 不一致，结论不可比 |
| Lab3 | 3D 并行 | TP=2、PP=2 可跑；能解释气泡与通信 | 微批太小，气泡吞掉收益 |
| Lab4 | 断点续训 | 杀进程后恢复；loss 连续；步数不重不漏 | 只存权重不存优化器/调度器 |
| Lab5 | 数据 IO | 三种存储对比；定位瓶颈在 CPU/存储/网络 | 用 page cache 冒充存储吞吐 |
| Lab6 | NCCL 排障 | 复现 hang；日志定位到超时/链路；有修复 | 直接杀进程，没留 NCCL 日志 |
| Lab7 | 混合精度 | 复现 spike；三种手段对比；有数值证据 | 只降 lr，不查梯度与数据 |
| Lab8 | RL 基础 | 最小 GRPO 跑通；资源占用清楚 | 把 rollout 当训练，显存算错 |
| Lab9 | Rollout 编排 | 并发/长度/batch 三组对照；有吞吐结论 | 只看生成速度，不看端到端 |
| Lab10 | 调度容错 | 节点故障后任务恢复；RTO 可量化 | 没配 gang scheduling，任务半活 |
| Lab11 | 性能调优 | MFU 提升可解释；有基线、有回归 | 只报峰值，不看稳定吞吐 |

### 6.2 结业项目（Capstone）

**题目（二选一）**

- A. 多卡训练：在 4×A10 或 2×A100 上完成一个 1B~3B 模型的继续预训练或指令微调，跑出稳定吞吐与可恢复训练；
- B. RL 编排：在同等硬件上完成一个最小 RLHF/GRPO 流程，覆盖 rollout、reward、训练三段，报告采样效率与资源瓶颈。

**必须包含**

1. 代码仓库：环境锁、启动脚本、配置、数据准备说明；
2. 复现报告：loss 曲线（含异常点解释）、吞吐（tokens/s、MFU）、显存（峰值与分解）；
3. 故障记录：至少 3 次真实故障，含现象、定位、修复、防复发；
4. 并行/编排说明：为什么选这套 TP/PP/DP 或 rollout 配比，代价是什么；
5. 成本与局限：卡时、折算金额、与基线方案的对比，以及结论成立的模型/数据/卡型边界。

**提交形式**：Git 仓库 + 12 页以内报告 + 15 分钟答辩 + 5 分钟提问。

### 6.3 硬件窗口使用规则

- 预约：提前 48h 在课程系统选窗口，先到先得；每人每周上限 24h；
- 取消：开始前 6h 可免费取消，爽约 2 次当周配额减半；
- 长任务：必须用 checkpoint + 续跑脚本，禁止“挂着跑一夜”；
- 共享与故障：同节点分时使用，开始前确认无他人进程；卡/节点异常先保存 `nvidia-smi`、dmesg、NCCL 日志，再报助教，不要自行重启节点；
- 安全：禁止在共享节点存公司数据、密钥、未脱敏语料。

---

## 7. 考核与结业

| 项目 | 权重 | 评分要点 |
|---|---|---|
| 作业/实验（11 次） | 20% | 是否跑通、数据是否真实、日志是否完整 |
| 结业项目 | 60% | 按 CURRICULUM 6.3 五项 rubric，各 12 分 |
| 答辩与报告 | 20% | 复现性、故障复盘、取舍、表达、问答 |

- 及格线：75 分；缺勤超过总直播次数的 1/3 不予结业；未过两次里程碑直接延期。
- 未通过：结业后 6 个月内可免费重读一次（仅一次），硬件配额按当期规则重新申请。
- 证书：结业证书，注明“非学历教育、非职业资格证书、不构成就业或薪资承诺”。

**答辩必问三题**：你的吞吐为什么不是线性扩展；这套 checkpoint 策略能承受几次连续故障；如果卡数减半，你先砍哪一部分。

---

## 8. 交付物清单

**给学员**

- 12 周讲义（Markdown + PDF）+ 源码阅读笔记
- 12 周学习地图 / 每周任务卡（`p4-weekly-map.md`，每周目标/必做/产出/验收）
- 11 个实验手册、起始代码、参考实现（结课后开放）
- 分布式训练 checklist、NCCL 排障手册、checkpoint 模板
- RL 编排最小示例（Verl 配置、rollout 脚本）
- 复现报告模板 + 故障记录模板 + profiler 采集脚本
- 硬件窗口预约规则与超时处理说明
- 回放（12 个月）

**给讲师/助教**

- 讲师版讲义（原理、源码片段、演示 checkpoint）
- 实验评分 rubric + 参考答案 + 典型故障库
- 集群镜像 tag、配额脚本、窗口排期表
- 每期 capstone 的复现复核记录（脱敏）

---

## 9. 首课 90 分钟逐段脚本

> 目标：让学员第一天就看到“多卡不是把单卡复制八份”，并明确 12 周后的交付标准。

| 时间 | 环节 | 内容 | 讲师动作 |
|---|---|---|---|
| 0~5 | 开场 | 真实履历、课程规则、窗口与配额说明 | 不吹头衔，只讲跑过什么 |
| 5~15 | 三次事故 | loss 不收敛、扩卡不涨、checkpoint 损坏 | 让学员投票“最怕哪一个” |
| 15~30 | 地图 | 12 周路线、里程碑、Capstone 二选一；明确不教什么 | 把“不教算法理论”说清 |
| 30~50 | 演示 | 单卡基线 → DDP 双卡 → 看吞吐与显存 → 指出通信开销 | 提前录屏，防集群故障 |
| 50~65 | 拆解 | 一张图讲清显存账、并行切分与通信量 | 现场算一遍 7B 的显存 |
| 65~78 | 算账 | 24h/周配额怎么花；一次失败实验的成本 | 让学员排自己的窗口计划 |
| 78~86 | 动手 | 环境自检、NCCL 自测、提交第一个 job | 助教处理驱动与权限问题 |
| 86~90 | 作业 | 布置 Lab1 显存账；说明里程碑标准 | 展示及格版与优秀版 |

**首课成功标准**：≥80% 学员完成环境与 NCCL 自检；≥60% 学员能复述“显存、通信、数据”是三条独立瓶颈。

---

## 10. 讲师提示

- **先讲成本，再讲技术**。多卡课最容易变成“炫技”，学员要先知道每一次试错多少钱。
- **每周一个必须记住的结论**。W3 是“并行度不是越高越好”，W6 是“hang 先看日志与拓扑，不要先重启”。
- **实验必须留日志**。没有 NCCL 日志、没有 profiler 数据的“我觉得”，一律不接受。
- **不要替学员跑通**。窗口很贵，但替跑一次，学员下次还是不会；宁可现场带排障。
- **控制模型规模**。统一 1B~3B + 量化/小数据，禁止在课堂窗口跑 70B 全量。
- **故障演练要提前设计**。杀进程、断网、占满显存都要有脚本，不能临场发挥。
- **答辩严一点**。让学员习惯被追问“这个结论在什么条件下不成立”。
- **合规**：不承诺就业、薪资、论文录用；不虚构学员成果；企业数据一律脱敏。

---

## 学习安排与任务卡

# p4 · 分布式训练与 RL Infra —— 12 周学习地图 / 每周任务卡

> 用途：打印出来贴屏幕边。每周只看「目标 / 必做 / 产出 / 验收」四行，其余细节回到讲义对应章节。
> 周主题与课程大纲（`/courses/p4-training-rl-infra`）逐周一致；讲义第 5 节是同一内容的教学展开。
> 价格带 ¥12,800~19,800（课程卡为准）；需通过先修技术面试；云硬件 4×A10（24G×4）或 2×A100（80G×2），**每人每周 24h**，提前 48h 预约窗口、单次建议 ≤6h。
> 全部实验均为“对照优先”：先基线、再单变量、后结论，数据写自己测到的数。

## 十二周一览

| 周 | 主题 | 必做实验 | 当周产出 | 验收一句话 |
|---|---|---|---|---|
| W1 | 目标与先修 | Lab0 环境自检 + 训练验收单 | 验收单 + 自检记录 | 能复述“显存、通信、数据”三条独立瓶颈 |
| W2 | 显存状态 | Lab1 显存账 | 显存预算表 | 账本与实测误差 < 15%，能指出峰值在哪一步 |
| W3 | 数据供给 | Lab5 数据 IO | IO 基准报告 | 能定位瓶颈在 CPU/存储/网络，而不是猜 |
| W4 | 分布式分片 | Lab2 并行对照 | DDP/ZeRO/FSDP 对照 | batch 与数据一致，吞吐与显存齐全 |
| W5 | 多维并行 | Lab3 3D 并行 | TP/PP 配置与气泡分析 | TP=2、PP=2 可跑，能解释为什么不再加卡 |
| W6 | Collective | Lab6 NCCL 排障 | 通信排障报告 | 复现 hang、留日志、有修复与验证 |
| W7 | 性能剖析 | Lab11 性能调优 | 关键路径 + 调优报告 | MFU 提升可解释，有基线、有回归 |
| W8 | Checkpoint | Lab4 断点续训 | 容错演练记录 | 杀进程后 loss 连续、step 不重不漏 |
| W9 | 作业调度 | Lab10 调度容错 | 调度与容错记录 | 节点故障后任务恢复，RTO 可量化 |
| W10 | RL 流水线 | Lab8 + Lab9 | RL 架构图 + 采样效率报告 | rollout 与训练时间占比拆得清 |
| W11 | 监控与故障 | Lab7 混合精度 + 故障演练 | 稳定性报告 + Runbook | spike 有三手段对比，故障有防复发 |
| W12 | 结业答辩 | Capstone 终审 | 代码 + 复现报告 + 答辩 | 被追问 15 分钟不崩，数字来源说得清 |

---

## W1 · 目标与先修

| 项 | 内容 |
|---|---|
| 目标 | 对齐课程边界、硬件窗口与交付标准；确认自己已具备 PyTorch 训练与分布式基础 |
| 必做 | ① 过一遍讲义第 2、3 节（适合/前置/硬件门槛）；② 通过 45 分钟技术面试；③ 完成环境自检（`nvidia-smi`、`torch.__version__`、`nvidia-smi topo -m`）；④ 写出训练验收单（4 个可验证目标） |
| 产出 | 训练验收单 + 环境与拓扑自检记录 |
| 验收 | 能复述“显存、通信、数据”是三条独立瓶颈；窗口时间已排进未来 12 周 |
| 工时 | 8h（面试 1h + 讲义 3h + 自检与排期 4h） |
| GPU 配额 | 24h/周，提前 48h 预约；自检不计入实验窗口 |
| 常见坑 | 前置不齐硬上；不排窗口导致后续实验积压；自检只看单卡不看拓扑 |
| 记忆点 | 先证明“知道正常长什么样”，才谈得上优化 |
| 关联实验 | Lab0（讲义 5.5） |

## W2 · 显存状态

| 项 | 内容 |
|---|---|
| 目标 | 建立参数、梯度、优化器状态、激活、通信缓冲的独立预算，并能在卡上验证 |
| 必做 | ① 读完讲义 5.1（系统分层）与 5.2(1)~(2)（显存构成）；② 用 `train_mem.py` 粗算 7B 账；③ 跑 5 步真实训练，用 `nvidia-smi` 记录峰值出现在前向还是反向 |
| 产出 | 显存预算表（含公式与推导）+ 峰值记录 |
| 验收 | 理论值与实测误差 < 15%；能指出峰值出现在哪一步；结论能回答“为什么能推理却不能训练” |
| 工时 | 10~12h（讲义 3h + 实验 5~6h + 报告 2h） |
| GPU 配额 | 24h/周 |
| 常见坑 | 漏乘 2（K/V 或梯度）；把框架预分配当模型权重；只记占用不记峰值步骤 |
| 记忆点 | 显存是分层的：参数、梯度、master、Adam 各占一份，激活是变量不是常量 |
| 关联实验 | Lab1（讲义 6.1） |

## W3 · 数据供给

| 项 | 内容 |
|---|---|
| 目标 | 用分层测量区分数据加载、存储、网络与计算瓶颈，而不是直接怀疑框架 |
| 必做 | ① 读完讲义 5.2(3)（数据链路）与 5.6（数据加载慢）；② 三种存储/参数组合（workers、prefetch、缓存命中）各跑 3 分钟吞吐；③ 记录 CPU 利用率与 `iostat` |
| 产出 | IO 基准报告（CPU / 存储 / 网络三段归因） |
| 验收 | 能指出瓶颈在哪一层；给出调 workers / prefetch / 换缓存层的依据；不用 page cache 冒充存储吞吐 |
| 工时 | 10~12h |
| GPU 配额 | 24h/周 |
| 常见坑 | 用 page cache 冒充足量；只调 `num_workers` 不看存储带宽；把 GPU 等待当计算慢 |
| 记忆点 | GPU 空闲时先查数据，数据是“时间黑洞”的第一候选 |
| 关联实验 | Lab5（讲义 6.1） |

## W4 · 分布式分片

| 项 | 内容 |
|---|---|
| 目标 | 在 DDP、ZeRO-1/2/3、FSDP 之间做有证据的选择，看懂通信账单 |
| 必做 | ① 读完讲义 5.2(4)（DDP/FSDP 与通信量）；② 用 `ddp_min.py` 跑通双卡基线；③ 对照 ZeRO/FSDP 分片，保持 batch 与数据一致；④ 记录吞吐、显存与通信占比 |
| 产出 | 并行方案对比（DDP vs ZeRO vs FSDP，含 offload 取舍） |
| 验收 | 三组数据齐全；能解释分片省显存换通信的 trade-off；结论带适用边界（多少参数、多少卡） |
| 工时 | 10~12h（多卡窗口需预约） |
| GPU 配额 | 24h/周；多卡窗口单独预约 |
| 常见坑 | batch 不一致导致结论不可比；只报显存下降不报吞吐代价；offload 拖垮 step time |
| 记忆点 | 分片不是免费的：省下来的显存是用通信买的，先算通信账单 |
| 关联实验 | Lab2（讲义 6.1） |

## W5 · 多维并行

| 项 | 内容 |
|---|---|
| 目标 | 配出 TP/PP/DP 的一种可行组合，理解流水气泡与通信代价 |
| 必做 | ① 读完讲义 5.2(5)（Megatron 3D 并行）；② 跑通 TP=2、PP=2 小模型训练；③ 改变微批大小看气泡变化；④ 估算一次 step 的通信量 |
| 产出 | 3D 并行配置表 + 气泡分析 |
| 验收 | TP=2、PP=2 可跑；能解释吞吐没有线性扩展的原因；知道为什么不再加卡 |
| 工时 | 10~12h（多卡窗口需预约） |
| GPU 配额 | 24h/周 |
| 常见坑 | 微批太小气泡吞掉收益；跨节点跑 TP 用了慢链路；把“卡数翻倍吞吐不翻倍”当失败而不是常态 |
| 记忆点 | 并行维度越多，调度与通信约束越多；气泡是 PP 的学费 |
| 关联实验 | Lab3（讲义 6.1） |

## W6 · Collective

| 项 | 内容 |
|---|---|
| 目标 | 从 rank 日志与拓扑定位一次分布式卡顿，能读懂 NCCL 关键日志行 |
| 必做 | ① 读完讲义 5.2(6)（collective 与拓扑）与 5.6（hang 排障）；② 用 `nccl_bw.py` 测 all_reduce 有效带宽；③ 复现一次 hang（超时 / 掉队），保留 `NCCL_DEBUG=INFO` 日志与 `nvidia-smi topo -m` |
| 产出 | 通信排障报告（现象 / 日志 / 定位 / 修复 / 验证） |
| 验收 | 复现 hang 且不直接杀进程；日志定位到超时或链路；修复后有带宽复测数据 |
| 工时 | 10~12h |
| GPU 配额 | 24h/周；多卡窗口需预约 |
| 常见坑 | 直接杀进程没留日志；用网卡速度当有效带宽；跨交换机链路没看 |
| 记忆点 | hang 是“多个 rank 互相等”的结果，先看拓扑再改超时参数 |
| 关联实验 | Lab6（讲义 6.1） |

## W7 · 性能剖析

| 项 | 内容 |
|---|---|
| 目标 | 用时间分解与 Amdahl 定律找到关键路径，做一次可解释的 MFU 提升 |
| 必做 | ① 读完讲义 5.2(7) 与 5.5（profiler 用法）；② 用 profiler 采集 20 步 trace；③ 先排除数据 IO 与通信，再谈算子；④ 用 `mfu.py` 写清 MFU 口径 |
| 产出 | 关键路径报告 + 调优前后 MFU 对照 |
| 验收 | MFU 提升可解释；有基线、有回归；口径写清（是否含 attention / 重计算） |
| 工时 | 10~12h |
| GPU 配额 | 24h/周 |
| 常见坑 | 只报峰值不看稳定吞吐；MFU 口径没写清；跳过 IO/通信直接改 kernel |
| 记忆点 | 先找关键路径再做优化——Amdahl 说收益取决于被优化部分的占比 |
| 关联实验 | Lab11（讲义 6.1） |

## W8 · Checkpoint

| 项 | 内容 |
|---|---|
| 目标 | 让“保存文件”变成“可恢复训练”，完成一次杀进程续训演示 |
| 必做 | ① 读完讲义 5.2(8)（checkpoint 语义）与 5.3 的 `ckpt.py`；② 存全量状态（权重 / 优化器 / 调度器 / RNG / step）；③ 训练到 step 50 杀进程，恢复后对比 loss 与步数 |
| 产出 | 容错演练记录（保存内容 / 恢复步骤 / 验证结果） |
| 验收 | 恢复后 loss 连续、step 不重不漏；能回答“这套策略能承受几次连续故障”；不把 checkpoint 文件当恢复能力 |
| 工时 | 10~12h |
| GPU 配额 | 24h/周；长任务用 checkpoint 续跑，禁止挂夜 |
| 常见坑 | 只存权重不存优化器/RNG；恢复后不验证 loss 连续性；原子写没做，崩溃污染旧检查点 |
| 记忆点 | 检查点是“训练语义”的恢复，不是文件的搬运 |
| 关联实验 | Lab4（讲义 6.1） |

## W9 · 作业调度

| 项 | 内容 |
|---|---|
| 目标 | 理解在线与批作业的调度差异，能设计可恢复的抢占与排队规则 |
| 必做 | ① 读完讲义 5.2(9)（调度语义：gang / 弹性 / 抢占）；② 模拟一次节点故障，观察任务排队、重调度与恢复；③ 量化 RTO 与恢复后的收敛损失 |
| 产出 | 调度与容错记录（排队 / 抢占 / 恢复时序） |
| 验收 | 节点故障后任务恢复；RTO 可量化；抢占前能保存状态而不是直接杀任务 |
| 工时 | 8~10h |
| GPU 配额 | 24h/周 |
| 常见坑 | 没配 gang scheduling 任务半活；恢复策略没算收敛损失；把调度器日志当排障全部 |
| 记忆点 | 调度是资源分配 + 恢复策略的组合，弹性不等于能无限缩 |
| 关联实验 | Lab10（讲义 6.1） |

## W10 · RL 流水线

| 项 | 内容 |
|---|---|
| 目标 | 画出 rollout / reward / learner 的最小数据流，算清各段资源占比 |
| 必做 | ① 读完讲义 5.2(10)（RL 编排与背压）与 5.3 的 `rl_budget.py`；② 跑通最小 PPO/GRPO 流程（Verl 示例）；③ 用 `rl_budget.py` 拆 rollout 与训练时间占比；④ 记录版本、数据流与背压点 |
| 产出 | RL 架构图 + 采样效率报告（含资源账） |
| 验收 | rollout 占比拆得清；能指出背压点与版本边界；显存账按 rollout/训练分开算 |
| 工时 | 10~12h |
| GPU 配额 | 24h/周；多角色（actor/rollout/reward）窗口需预约 |
| 常见坑 | 把 rollout 当训练，显存算错；只看生成速度不看端到端；版本没锁导致复现失败 |
| 记忆点 | RL 是数据流工程：版本 + 背压 + 角色伸缩，缺一个都会在放大时爆 |
| 关联实验 | Lab8 + Lab9（讲义 6.1） |

## W11 · 监控与故障

| 项 | 内容 |
|---|---|
| 目标 | 建立训练与推理共用的故障演练：制造一次 loss spike 并系统修复，沉淀为 Runbook |
| 必做 | ① 读完讲义 5.5 与 5.6（排障清单）；② 制造一次 spike（脏数据 / lr 过大 / 数值溢出三选一）；③ 用 grad norm、异常样本、grad clip / warmup / BF16 三种手段对比；④ 写 Runbook（现象—定位—修复—防复发） |
| 产出 | 稳定性报告 + 训练 Runbook 初稿 |
| 验收 | spike 有三种手段的对照数据与数值证据；Runbook 不写“重启解决”；监控指标（吞吐 / 显存 / 故障）口径一致 |
| 工时 | 10~12h |
| GPU 配额 | 24h/周 |
| 常见坑 | 只降 lr 不查梯度与数据；Runbook 没防复发；只看 GPU 利用率不看业务吞吐 |
| 记忆点 | 稳定训练 = 可观测 + 数值断言 + 回退路径，三件套缺一不可 |
| 关联实验 | Lab7 + 故障演练（讲义 6.1 / 5.6） |

## W12 · 结业答辩

| 项 | 内容 |
|---|---|
| 目标 | 交付 Capstone（多卡训练或 RL 编排二选一），完成 15 分钟答辩 |
| 必做 | ① 汇总五件套（代码仓库 / 复现报告 / 故障记录 / 并行或编排说明 / 成本与局限）；② 提前演练被追问三题（吞吐为什么不线性、checkpoint 能承受几次故障、卡数减半先砍哪部分）；③ 互评与复核 |
| 产出 | Git 仓库 + 12 页以内报告 + 15 分钟答辩 |
| 验收 | 每一个结论都有数据，每一个取舍都有说明；数字来源说得清；被追问不崩 |
| 工时 | 10~12h（以整理与答辩为主） |
| GPU 配额 | 24h/周；答辩演示提前彩排 |
| 常见坑 | 数字来源说不清；没写局限与边界；只讲成功不讲没解决的坑 |
| 记忆点 | 复现性 + 取舍 + 边界，比结论本身更重要 |
| 关联实验 | Capstone 终审（讲义 6.2 / 7） |

---

## 结业你会带走

1. 训练显存账 + 分布式分片选择（DDP / ZeRO / FSDP 对照数据）；
2. 3D 并行与 NCCL 排障记录（拓扑、日志、修复、复测）；
3. 可恢复的训练流水线（checkpoint + 续跑脚本 + 故障 Runbook）；
4. 最小 RL/GRPO 编排与采样效率报告；
5. 一套“先基线、再变量、后结论”的可复查实验习惯。

## 合规说明

本课程不承诺就业、不承诺薪资、不承诺面试通过；交付物是代码仓库 + 实验数据 + 复现报告，能否转化看学员投入。价格、权重与 GPU 配额以课程订单说明为准；硬件超出配额部分按云平台市价自付，课程不承诺无限算力。
