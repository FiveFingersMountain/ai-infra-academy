# 步骤② 选并行：DDP / ZeRO / FSDP：分的是什么（墙 2：并行分不清）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p4-step-02"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"p4","task":"gradient"}
```

> 本节目标：运行不等量分片反例，将正确加权梯度与直接平均比较。

```mermaid
flowchart LR
 N0["数据分片"]
 N1["局部梯度"]
 N2["按样本聚合"]
 N3["更新"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：分片样本数不等时，rank均值的均值不同于全体样本均值。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.2 步骤② 选并行：DDP / ZeRO / FSDP：分的是什么（墙 2：并行分不清）｜技术点 (2)

**小王的麻烦**：算完账，小王喊同事帮忙。同事说"上 DDP 就行"——上了，显存一点没降，4 张卡照样 OOM。又有人喊"用 FSDP"，一开吞吐掉一截。他完全不知道这三个东西各在分什么。

**图解：三种切法，切的东西不一样**

```text
DDP：每张卡都是完整一份，只把梯度做 AllReduce
卡0 [参数|梯度|master|Adam] ──┐
卡1 [参数|梯度|master|Adam] ──┤→ 反向结束 → 梯度 AllReduce
卡2 [参数|梯度|master|Adam] ──┤   （通信量 = 一整套梯度）
卡3 [参数|梯度|master|Adam] ──┘

ZeRO-1：只把优化器状态（master+Adam）切开分到各卡
ZeRO-2：再把梯度切开（反向的 reduce-scatter）
ZeRO-3 / FSDP：连参数也切开，用到哪层，哪层临时 all-gather

FSDP 的时序（参数随用随取、算完释放）：
前向：Layer1 all-gather → 算 → 释放 → Layer2 all-gather → 算 → 释放 ...
反向：LayerN all-gather → 算梯度 → reduce-scatter → 释放 ...
      ↑ 通信与计算重叠做得好才快；做得不好就是在等
```

**三步推导**：
1. **按"每卡留多少"算账**：设每参数 16B（含梯度）。DDP 全留 = 16；ZeRO-1 = 4 + 12/N；ZeRO-2 = 2 + 14/N；FSDP = 16/N；
2. **代入 7B**（状态四件套 112GB）：

| 方案 | 每卡状态（7B） | N=4 | N=8 | 结论 |
|---|---|---|---|---|
| DDP | 16B/参数 | 112 GB | 112 GB | 完整保留模型状态，峰值另测 |
| ZeRO-1 | 4 + 12/N | 49 GB | 38.5 GB | ❌ 只省优化器 |
| ZeRO-2 | 2 + 14/N | 38.5 GB | 26.3 GB | ❌ 4 卡仍超 |
| ZeRO-3 / FSDP | 16/N | 28 GB | 14 GB | 4 卡理想状态28 GB；8卡14 GB，仍须加激活/缓冲并实测 |

3. **为什么分片有代价**：参数被切开后，前向要 all-gather 回来、反向要 reduce-scatter 梯度——**分得越碎，通信越多**；这是 FSDP 与 DDP 吞吐需要结合通信和容量实测的原因，不是玄学。

**代入小王场景（当场算给你看）**：

```text
4 张 A10：FSDP 每卡也要 28GB > 22GB 可用 → 全参 4 卡训不了 7B
正确选择：4 卡走 LoRA（只训 adapter，base 冻结 14G + 激活 5.4G ≈ 19.4G ✅），
         梯度同步量从 14GB 变成 adapter 的几 MB → DDP 就够
8 卡全参：FSDP FULL_SHARD，每卡 14G + 激活 5.4G ≈ 19.4G ✅，通信 28GB/步
```

**代码解读：`ddp_min.py` 与 `fsdp_shard.py` 逐段拆**

```python
# ddp_min.py —— DDP 骨架：先 init，再按 rank 选卡，再包 DDP
dist.init_process_group("nccl")          # ① 分布式上下文必须在最前面
local_rank = int(__import__("os").environ["LOCAL_RANK"]); torch.cuda.set_device(local_rank)
model = torch.nn.Linear(1024, 1024).cuda()
ddp = DDP(model, device_ids=[local_rank])      # ② 包一层，梯度 AllReduce 由框架接管
opt = torch.optim.AdamW(ddp.parameters(), lr=1e-4)  # 注意：优化器包在 DDP 外面
# ③ 训练循环和单卡几乎一样 → DDP 解决"同步"，不解决"显存"

# fsdp_shard.py —— FSDP 三行配置，注意三处 dtype + 一个策略
mp = MixedPrecision(param_dtype=torch.bfloat16,
                    reduce_dtype=torch.bfloat16,
                    buffer_dtype=torch.bfloat16)     # ① 混合精度是"三处"，不是一处
model = FSDP(model,
             sharding_strategy=ShardingStrategy.FULL_SHARD,  # ② FULL_SHARD = ZeRO-3 等价
             mixed_precision=mp, device_id=torch.cuda.current_device())
# ③ 注意：FSDP 必须在 init_process_group 之后、每个 rank 各自构造模型再包装
```

**真实样例输出**（示意，标注口径：`ddp_min.py` 需要 2 张 GPU，本机无 GPU 未实跑；日志形状如下）：

```bash
$ torchrun --nproc_per_node=2 ddp_min.py
step 0 loss 1.0437
step 1 loss 0.9812
step 2 loss 0.9254
step 3 loss 0.8731
step 4 loss 0.8240
# 关键不是 loss，是日志只在 rank 0 打印——多卡排查时每个 rank 都要打 step 号（见 3.5）
```

**调优注意事项**：

- ⚠️ **"上了 DDP 显存没降"不是 bug**：DDP 的设计就是每卡全量 + 梯度同步；要省显存必须换 ZeRO/FSDP 或 LoRA——选型错了调什么都没用；
- ⚠️ **FSDP 不是免费午餐**：all-gather/reduce-scatter 的通信量 ≈ 2×参数量/步，PCIe 拓扑上尤其贵；**先量带宽（3.3）再决定分多细**；
- ⚠️ **优化器要包在 DDP 外面**：把优化器包进 DDP 里会导致每卡重复建优化器状态、显存和语义都错；
- ✅ **选择次序背下来**：单卡能放下 → DDP；放不下 → ZeRO-2/FSDP；再大 → TP/PP；LoRA 是"不想分片又想训大模型"的第四条路，4 卡场景默认先考虑它。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task gradient
```

运行不等量分片反例，将正确加权梯度与直接平均比较。

应留证据：每片样本数、局部和、全局梯度、更新。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
默认DDP与损失缩放需要匹配批次语义；教学验证不能代替分布式通信实测。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

用真实DDP/HCCL比较单进程参考，检查采样与同步。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p4-training-rl-infra?unit=standard-p4-project)；[查看实训与环境要求](/courses/p4-training-rl-infra/practice)。

<!-- commercial-depth:start -->
## 本章实战：两个rank的平均梯度，不总是全局平均梯度

一个rank处理1个样本，另一个处理2个，训练代码各自对本地loss取均值后直接平均两rank。它看起来像正常DDP，却与全局三个样本的平均不一致。本章把数据分片、loss归一化与状态分片放回各自的位置。

CPU实验对明确的样本梯度贡献执行归约算术，不运行HCCL。等量样本时，平均局部均值可以等于全局均值；不等量时必须按样本数或实际损失归一化口径处理。若损失还按token/权重归一化，分母也要相应变化。

| 概念 | 分的是什么 | 不能直接推断什么 |
| --- | --- | --- |
| DDP | 各rank数据与同步梯度 | 单卡模型状态一定减少 |
| ZeRO/FSDP | 某些参数/梯度/优化器状态 | 数据归一化自动正确或通信更少 |
| 梯度累积 | 多次microbatch的本地贡献 | 每次本地均值直接相加就等于目标大批次 |

教学不等量分片为 [1] 与 [3,5]：局部均值1和4，直接平均得2.5；全局和9除以3得3。若后端平均各rank梯度，要让局部均值按 `world_size×local_count/global_count` 缩放，这里是2/3与4/3。具体框架和loss归约需实际核对，不能不看语义地照抄系数。

```bash
python run_chapter.py --case baseline --out gradient-baseline
python run_chapter.py --case fault --out gradient-fault
python run_chapter.py --case transfer --out gradient-transfer
```

基线等量分片时两种方法一致；故障组不等量时unweighted_rank_mean=2.5、weighted_mean=3；迁移组 [2,4,6] 与 [8] 的全局平均为5，直接平均rank均值却为6。核对sample_counts、ddp_loss_scales和full_batch_mean。

图中的数据分片与状态分片使用不同支撑关系；梯度聚合后才执行对应优化器更新。不要把“参数已经分片”当成loss分母正确的证据，也不要因为loss下降就跳过数值参照。

```answer
等量场景的正确结果不能外推到不等量、变长token或梯度累积。样本数是本例的正确权重，真实loss可能需要token数等分母。反证之一是padding被计入loss，表面的batch计数相同，实际有效贡献仍然不同。应与单进程全量参照比较，而不是只核对两个分布式实现彼此一致。
```

独立任务：增加第三个不等量分片，再构造“样本相等但有效token不等”的情况，写出正确分母。真实PyTorch/torch_npu实验先验证单进程参照，再执行分布式；保留输入、loss归约、梯度与更新差异，不宣称CPU算术已经验证HCCL。

来源：[PyTorch DDP 设计](https://docs.pytorch.org/docs/stable/notes/ddp.html)、[DDP API](https://docs.pytorch.org/docs/stable/generated/torch.nn.parallel.DistributedDataParallel.html)。
<!-- commercial-depth:end -->
