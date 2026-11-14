# 完整讲义与学习安排 · 分布式训练与 RL Infra

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "source-p4-handbook"}
```

## 完整课程讲义汇编：分布式训练与 RL Infra

本页将当前主线各章的完整正文、专属图示和实训说明集中，方便独立查阅。它是明确标注的汇编，不将重复内容计作新增原创课程。历史专题另有独立章节；P1保留已经批准的八节样板。

### 使用方式

先读目标地图，再按主线顺序完成；每章都有独立课包和三组案例。读完回到项目与复盘，提交原始证据、失败、迁移与决定。图片数字若为教学设定，应以对应实验的实际输入和字段定义为准。

### 本手册独立实验

下载本页课包运行 `python run_chapter.py`。它组合本课主线基线并检查字段门禁；故障改变阶段输入，迁移移除必要阶段。结果仅为方法验证，不能替代学员或真实环境验收。

---

## 课程单元 01 · 步骤① 算显存：训练显存四件套（墙 1：7B 放不进 24G）

## 步骤① 算显存：训练显存四件套（墙 1：7B 放不进 24G）


```chapter-delivery
{"uid": "revised-p4-step-01"}
```



```course-standard
{"sku":"p4","task":"memory"}
```

> 本节目标：比较DDP、分片优化器与全分片的理论字节，补齐未计入的峰值项。

```mermaid
flowchart LR
 N0["参数与精度"]
 N1["梯度与优化器"]
 N2["激活缓冲"]
 N3["设备预算"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：状态分片估算不包含全部峰值；FSDP每卡除以N不是一定能运行。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.1 步骤① 算显存：训练显存四件套（墙 1：7B 放不进 24G）｜技术点 (1)

**小王的麻烦**：小王把 7B 模型往 4 张 A10 上一放，心想"一张 24G，四张 96G，模型才 14G，绰绰有余"——结果一开训，第一张卡直接 OOM。他以为 14G 就是全部，完全没算另外三本账。

**图解：一个参数，要背 16 个字节的债**

```text
7B 参数 × 每参数 16 字节 = 112 GB（还没算激活）

┌────────────────────────────────────────────────┐
│ 参数（FP16）        7B × 2B =  14 GB   前向要用 │
│ 梯度（FP16）        7B × 2B =  14 GB   反向产生 │
│ FP32 master 权重    7B × 4B =  28 GB   更新要用 │
│ Adam 一阶动量 m     7B × 4B =  28 GB   历史积累 │
│ Adam 二阶动量 v     7B × 4B =  28 GB   历史积累 │
├────────────────────────────────────────────────┤
│ 小计：状态四件套                  112 GB        │
│ 激活（batch4 × seq2048 × 系数10）≈ 21.5 GB      │
├────────────────────────────────────────────────┤
│ 合计                            ≈ 133.5 GB      │
└────────────────────────────────────────────────┘
             对比：一张 A10 24G 可用 ≈ 22 GB
```

**图解：显存峰值出现在哪一步（报告必填）**

```text
前向              反向                    优化器 step
参数 + 激活   →   参数 + 梯度 + 激活峰值  →  +master + Adam 更新
  ~35G             ~50G                    ≈112G+     ← 峰值在这里

激活随 batch × seq 线性涨：
batch1 × seq1024 → ≈2.7G      batch4 × seq2048 → ≈21.5G
```

**三步推导**：
1. **为什么一个参数要背 16 字节**：前向反向用 FP16（2B）；更新要用 FP32 精度避免累积误差（master 4B）；Adam 还要一阶、二阶两个动量（各 4B）→ 2+2+4+4+4 = **16B/参数**（含梯度，不含梯度是 14B）；
2. **为什么梯度也占一份**：反向要为每个参数算梯度，AllReduce 之前每张卡都有一整套完整的梯度——省它是 ZeRO 的事，不是自动发生的；
3. **为什么激活不能忽略**：激活 ∝ `batch × seq × hidden × layers`，7B（hidden 4096、32 层）在 batch4×seq2048 时就到 **21.5GB**，和权重一个量级；想省就用重计算（多算一次前向换显存）。

**代入小王场景**：

```text
状态四件套：7B × 16B = 112 GB —— 4 张 A10 全加起来 96G 也不够
FSDP 分片后：每卡 112/4 = 28 GB > 22 GB 可用 → 4 卡全参仍放不下
LoRA 路线：base 14G（冻结，不算梯度/master/Adam）+ 激活 5.4G ≈ 19.4G ✅
8 卡全参（FSDP）：每卡 112/8 = 14G + 激活 5.4G ≈ 19.4G ✅
```

**代码解读：`train_mem.py` 逐段拆**（先算后跑，别拿线上 OOM 当实验）

```python
## ① 参数设计：把模型结构、batch、精度全做成入参——换模型只改参数，不改代码
ap.add_argument("--params", type=float, default=7, help="参数量（十亿）")
ap.add_argument("--seq", type=int, default=2048)
ap.add_argument("--batch", type=int, default=4)
ap.add_argument("--hidden", type=int, default=4096)
ap.add_argument("--layers", type=int, default=32)
ap.add_argument("--act_bytes", type=int, default=2, help="激活精度字节（BF16=2）")

## ② 核心逻辑：五行乘法，把 16B/参数和激活公式变成可复现的数字
P = a.params * 1e9
param = P * 2 / 1e9          # FP16 参数
grad = P * 2 / 1e9           # FP16 梯度
master = P * 4 / 1e9         # FP32 master
adam = P * 8 / 1e9           # Adam 一阶+二阶
act = a.batch * a.seq * a.hidden * a.layers * 10 * a.act_bytes / 1e9   # 系数 10 是量级估算
total = param + grad + master + adam + act

## ③ 输出判断：给出路不替人决定——分片、LoRA、重计算，三选一
print("结论：>24G 就必须分片（ZeRO/FSDP）或 LoRA；激活可用重计算压缩")
```

**真实样例输出**（真实运行：仓库 `train_mem.py` 原样执行，本机 uv+CPython 3.12 实跑）：

```bash
$ python train_mem.py --params 7 --seq 2048 --batch 4 --hidden 4096 --layers 32
参数 14.0G | 梯度 14.0G | master 28.0G | Adam 56.0G | 激活≈21.5G
→ 单卡粗算合计 ≈ 133.5 GB（未含通信缓冲与碎片）
结论：>24G 就必须分片（ZeRO/FSDP）或 LoRA；激活可用重计算压缩

$ python train_mem.py --params 7 --seq 2048 --batch 1 --hidden 4096 --layers 32
参数 14.0G | 梯度 14.0G | master 28.0G | Adam 56.0G | 激活≈5.4G
→ 单卡粗算合计 ≈ 117.4 GB（未含通信缓冲与碎片）
结论：>24G 就必须分片（ZeRO/FSDP）或 LoRA；激活可用重计算压缩
```

**调优注意事项（实战踩坑）**：

- ⚠️ **只算参数 = 少算 8 倍**：14G 是参数一本账；状态四件套是 112G。任何"7B 才 14G"的说法，面试直接扣分；
- ⚠️ **激活系数 10 是量级估算，不是精确值**：不同实现中间张量数不同，误差可能到 2 倍；Lab1 验收要求理论值与实测误差 **< 15%**，所以报告里要写清口径，并补上通信缓冲与碎片；
- ⚠️ **峰值出现在 optimizer step，不是前向**：`nvidia-smi -l 1` 每秒采一次很可能漏掉峰值——要看峰值就用 profiler 或看 step 内各阶段显存；
- ✅ **先算后跑**：算完 133.5G 再决定 4 卡走 LoRA、8 卡走 FSDP，而不是上线撞 OOM；每次改 batch/精度都重跑一次脚本（激活 2.7G→21.5G 就是 batch/seq 变的）。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task memory
```

比较DDP、分片优化器与全分片的理论字节，补齐未计入的峰值项。

应留证据：参数量、状态类型、分片数、余量。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
先说明参数、梯度和优化器各自字节假设，再换算GB/GiB。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

更换优化器或混合精度策略后重新核算与实测。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p4-training-rl-infra?unit=standard-p4-project)；[查看实训与环境要求](/courses/p4-training-rl-infra/practice)。


## 本章实战：模型状态、激活与瞬时完整参数分开记账

同一个模型能推理却不能训练，因为训练还需要梯度、优化器状态、可能存在的主权重，以及反向所需激活。分片降低某些常驻状态，不会让所有开销都自动除以卡数。本章先建立显式假设的状态表，再解释它为什么只是峰值预算的一部分。

实验实际计算字节，不分配加速卡内存。先修是参数量、dtype字节、优化器与数据并行。不要把“Adam训练固定16字节/参数”当成普遍事实：参数、梯度、master及动量状态的存储取决于具体实现和精度策略。

教学模型只有10个参数，权重2B、梯度2B、master4B、两份动量合计8B。每rank完整状态160B。两rank仅分优化器时，每rank保留40B权重/梯度，加120/2=60B优化器，共100B；全部状态理想均分则80B。四rank时相应为70B与40B。

```bash
python run_chapter.py --case baseline --out training-memory-baseline
python run_chapter.py --case fault --out training-memory-fault
python run_chapter.py --case transfer --out training-memory-transfer
```

基线检查160/100/80三个值；故障组只有一个rank，分片没有这项容量收益；迁移组四rank，理想状态进一步降低。measured_peak=null 与 activation_bytes_included=false 是公式边界，不是应删掉的缺陷。

图中激活、通信缓冲、临时完整参数和优化器更新不应都被画进同一个“参数/卡数”盒子。FSDP等机制可能在计算时materialize完整参数，并产生通信与预取峰值；activation checkpointing又在存储与重算间取舍。

```answer
分片表能比较声明状态的下界，不能证明实际峰值能放下。四rank全分片40B没有包含激活、缓冲和瞬时聚合。一个反证是峰值出现在参数聚合或优化器更新阶段，需按真实阶段测量，不能因为静态表更小就认定一定部署成功。
```

独立任务：分别改变梯度精度、是否存在master、优化器状态大小，预测哪些项改变；再写出真实训练要采集的forward、backward、通信和update峰值。昇腾环境到位后按档案核对框架/分片策略，使用真实内存证据补齐预算，避免套用另一设备的容量。

来源：[ZeRO 论文](https://arxiv.org/abs/1910.02054)、[PyTorch FSDP](https://docs.pytorch.org/docs/stable/fsdp.html)。

---

## 课程单元 02 · 步骤② 选并行：DDP / ZeRO / FSDP：分的是什么（墙 2：并行分不清）

## 步骤② 选并行：DDP / ZeRO / FSDP：分的是什么（墙 2：并行分不清）


```chapter-delivery
{"uid": "revised-p4-step-02"}
```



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
## ddp_min.py —— DDP 骨架：先 init，再按 rank 选卡，再包 DDP
dist.init_process_group("nccl")          # ① 分布式上下文必须在最前面
local_rank = int(__import__("os").environ["LOCAL_RANK"]); torch.cuda.set_device(local_rank)
model = torch.nn.Linear(1024, 1024).cuda()
ddp = DDP(model, device_ids=[local_rank])      # ② 包一层，梯度 AllReduce 由框架接管
opt = torch.optim.AdamW(ddp.parameters(), lr=1e-4)  # 注意：优化器包在 DDP 外面
## ③ 训练循环和单卡几乎一样 → DDP 解决"同步"，不解决"显存"

## fsdp_shard.py —— FSDP 三行配置，注意三处 dtype + 一个策略
mp = MixedPrecision(param_dtype=torch.bfloat16,
                    reduce_dtype=torch.bfloat16,
                    buffer_dtype=torch.bfloat16)     # ① 混合精度是"三处"，不是一处
model = FSDP(model,
             sharding_strategy=ShardingStrategy.FULL_SHARD,  # ② FULL_SHARD = ZeRO-3 等价
             mixed_precision=mp, device_id=torch.cuda.current_device())
## ③ 注意：FSDP 必须在 init_process_group 之后、每个 rank 各自构造模型再包装
```

**真实样例输出**（示意，标注口径：`ddp_min.py` 需要 2 张 GPU，本机无 GPU 未实跑；日志形状如下）：

```bash
$ torchrun --nproc_per_node=2 ddp_min.py
step 0 loss 1.0437
step 1 loss 0.9812
step 2 loss 0.9254
step 3 loss 0.8731
step 4 loss 0.8240
## 关键不是 loss，是日志只在 rank 0 打印——多卡排查时每个 rank 都要打 step 号（见 3.5）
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

---

## 课程单元 03 · 步骤③ 算通信：3D 并行与通信量估算（墙 3：并行后通信慢）

## 步骤③ 算通信：3D 并行与通信量估算（墙 3：并行后通信慢）


```chapter-delivery
{"uid": "revised-p4-step-03"}
```



```course-standard
{"sku":"p4","task":"communication"}
```

> 本节目标：改变world size与假设带宽，记录估算，再列出重叠与尾部等待。

```mermaid
flowchart LR
 N0["状态字节"]
 N1["集体通信"]
 N2["拓扑"]
 N3["时间下界"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：字节/带宽给理想下界，不能承诺真实all-reduce或多卡加速。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.3 步骤③ 算通信：3D 并行与通信量估算（墙 3：并行后通信慢）｜技术点 (3)

**小王的麻烦**：小王借到 8 卡窗口，终于全参训 7B 了。8 张卡跑起来，吞吐只有单卡的 6 倍。他以为"卡越多越快"，结果越加越不划算——到底是通信在拖，还是别的原因？

**图解：DP / TP / PP 三种通信，长得很不一样**

```text
DP：每步一次，大消息（一整份梯度）
[梯度 14GB] ──────AllReduce──────▶  8 卡 = 一次搬 ~24.5GB（ring 算法 2(N-1)/N 倍）

TP：每层两次，小消息但次数多（延迟敏感）
Layer1: [16MB] AllReduce ×2（前后各一次）
Layer2: [16MB] AllReduce ×2
... 32 层 × 前后向 ≈ 128 次/步 —— 每次都在等，矩阵还被切小，MFU 掉

PP：段间传激活，前段算完等后段 → 空泡
卡0 [微批1][微批2][ 空 ][ 空 ]
卡1 [ 空 ][微批1][微批2][ 空 ]
卡2 [ 空 ][ 空 ][微批1][微批2]
       ↑ 气泡 = (p-1)/(m+p-1)
```

**图解：加卡为什么不线性**

```text
1 卡：[============计算============]
8 卡：[===计算===][通信+等待][空泡]
      ↑ 扩展效率 = 计算时间 ÷（计算 + 通信 + 空泡）
        p=2,m=4 空泡 20% ｜ p=4,m=4 空泡 43% ｜ p=4,m=8 空泡 27%
```

**三步推导**：
1. **DP 通信量 = 参数量 × 2B**（FP16 梯度）：7B → **14GB/步**；ring all-reduce 实际搬 `2(N-1)/N × 14GB`（8 卡 ≈ 24.5GB）；
2. **TP 通信量 ∝ hidden × batch**：每层前后各一次 AllReduce，消息大小 ≈ `hidden × seq × 2B`（7B：4096×2048×2 ≈ 16.8MB），**量不大但次数多、消息小，延迟占比高**，所以 TP 只适合 NVLink，PCIe 上被延迟打死；
3. **PP 是空泡不是带宽**：气泡比 = `(p−1)/(m+p−1)`，微批 m 越多气泡越小，但微批受显存上限约束——显存账（3.1）和气泡是同一笔钱的两面。

**代入小王场景**：

```text
8×A10（PCIe，无 NVSwitch）：
FSDP 每步通信 ≈ 2 × 14GB = 28GB
有效带宽 15.6 GB/s（nccl_bw 256MB 档实测量级，见 3.5）→ 通信 ≈ 1.8s
8 卡计算：7B × 16384 tokens/步 × 6 FLOPs = 6.88e14 FLOPs
          ÷（8 × 31.2 TFLOPS × MFU 35%）≈ 7.9s
扩展效率 ≈ 7.9 / (7.9 + 1.8) ≈ 81%（示意：假设通信未完全重叠）
→ 8 卡 ≈ 单卡 6.5 倍，这就是"加卡不线性"的账
```

**代码解读：`mfu.py` 把吞吐翻译成利用率**（效率用数字说话，不靠感觉）

```python
## ① 参数设计：tokens_per_s / params / peak_tflops 三个入参——先查卡型峰值，再填自己的吞吐
ap.add_argument("--tokens_per_s", type=float, required=True)
ap.add_argument("--params", type=float, required=True, help="参数量（十亿）")
ap.add_argument("--peak_tflops", type=float, default=312, help="单卡峰值 TFLOPS（按卡型查）")

## ② 核心逻辑：训练每 token 约 6×参数量 FLOPs（前向 2 + 反向 4）
achieved = 6 * a.params * 1e9 * a.tokens_per_s   # 实际算力
mfu = achieved / (a.peak_tflops * 1e12)          # 利用率 = 实际 ÷ 峰值

## ③ 输出判断：MFU 低先查数据 IO、通信与 batch，不要先怪框架（四看顺序，见 3.5）
print("提示：MFU 低先查数据 IO、通信与 batch，不要先怪框架")
```

**真实样例输出**（真实运行脚本；其中 tok/s 为小王 4 卡观测值，属场景输入，标注示意）：

```bash
$ python mfu.py --tokens_per_s 600 --params 7 --peak_tflops 124.8   # 4×A10，起步阶段
实际算力 ≈ 25.2 TFLOPS，MFU ≈ 20.2%
提示：MFU 低先查数据 IO、通信与 batch，不要先怪框架

$ python mfu.py --tokens_per_s 900 --params 7 --peak_tflops 124.8   # 调完数据加载与 batch
实际算力 ≈ 37.8 TFLOPS，MFU ≈ 30.3%
提示：MFU 低先查数据 IO、通信与 batch，不要先怪框架

## 课程基线参考（A100 口径，讲义 5.4 一致）：
$ python mfu.py --tokens_per_s 12000 --params 1.5 --peak_tflops 312
实际算力 ≈ 108.0 TFLOPS，MFU ≈ 34.6%
```

**调优注意事项**：

- ⚠️ **加卡不涨，不一定是通信**：先量带宽（`nccl_bw.py`）再算通信占比；如果通信只占几个百分点，瓶颈多半在数据 IO 或 batch 太小——**别在通信上瞎调，先按四看顺序排除**；
- ⚠️ **TP 在 PCIe 上是延迟杀手**：小消息多、每次都在等，且矩阵被切小、单卡利用率下降；TP=2 机内可以，TP=4 跨卡在 PCIe 上基本不值；
- ⚠️ **微批太小的 PP 等于白做**：p=4、m=4 时空泡 43%，比不切还差；加微批要显存，先回去看 3.1 的账；
- ✅ **每个数字都要能复现**：MFU 用稳态吞吐算，报告写清峰值 TFLOPS 口径（是否含重计算、是否含 attention），不同口径的 MFU 不可比。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task communication
```

改变world size与假设带宽，记录估算，再列出重叠与尾部等待。

应留证据：原始字节、带宽假设、下界与未覆盖项。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
需要实际拓扑和有效带宽；小模型也可能由通信或CPU主导。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

多节点时分别测单链路、集体通信和端到端。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p4-training-rl-infra?unit=standard-p4-project)；[查看实训与环境要求](/courses/p4-training-rl-infra/practice)。


## 本章实战：用通信下界筛查假设，用真实时间轴决定瓶颈

八卡训练比两卡慢，团队准备继续增加卡数。你要先核对数据并行组、梯度payload、通信算法假设与有效链路，再说明计算/通信重叠和等待为什么需要单独观察。

本章算术使用理想ring AllReduce：每rank的传输量为 `2×(n-1)/n×payload`。它不是所有HCCL/NCCL算法的统一流量公式；实际实现可能选择不同拓扑、分桶、协议与算法。本章不执行集合通信。

```bash
python run_chapter.py --case baseline --out communication-baseline
python run_chapter.py --case fault --out communication-fault
python run_chapter.py --case transfer --out communication-transfer
```

两rank、1GiB payload、假设8GiB/s时，理想传输下界0.125秒。故障组八rank且链路假设只有1GiB/s，下界1.75秒，相对声明的0.5秒计算时间为3.5倍。迁移组提高假设带宽到16GiB/s，下界降为0.109375秒；改变的是模型输入，不是已完成硬件升级。

| 必须分开的时间 | 需要的证据 |
| --- | --- |
| 等待其他rank | 各rank进入通信前的阶段进度 |
| 实际通信 | 具体算法、payload、拓扑、开始/结束与状态 |
| 可重叠部分 | 计算/通信时间轴，不能简单相加 |
| 关键路径尾部 | 分桶、straggler、同步及最后完成的依赖 |
| 数据加载/存储 | 通信前是否已经被输入瓶颈拖慢 |

图中DP梯度聚合、TP层内交换、PP阶段传输与EP路由交换分别标注；它们的payload和参与组不同。不能把一个ring算例推广成整个3D并行训练的通信账。

```answer
下界超过计算时间提示应优先核对通信假设，但不能独立证明当前瓶颈。若实际存在充分重叠，直接将两段时间相加会高估步时；若某rank数据加载晚到，等待可能被错误记作通信慢。反证来自同一任务的真实阶段时间轴，必要时重建模型。
```

独立交付：固定payload只改变rank数，再固定rank数改变有效带宽，保留全部假设；为真实昇腾训练列出并行组、HCCL、拓扑、分桶、阶段与失败记录。环境到位后与单机参照和实际时间轴核对，不把标称带宽直接当有效链路。

来源：[PyTorch Distributed](https://docs.pytorch.org/docs/stable/distributed.html)、[Megatron-LM](https://arxiv.org/abs/1909.08053)、[Ascend PyTorch](https://github.com/Ascend/pytorch)。

---

## 课程单元 04 · 步骤④ 保一致：Checkpoint 一致性（墙 4：checkpoint 白存）

## 步骤④ 保一致：Checkpoint 一致性（墙 4：checkpoint 白存）


```chapter-delivery
{"uid": "revised-p4-step-04"}
```



```course-standard
{"sku":"p4","task":"checkpoint"}
```

> 本节目标：在标准库训练中中断并恢复，对比连续运行的参数与步数。

```mermaid
flowchart LR
 N0["参数与优化器"]
 N1["数据位置与随机状态"]
 N2["保存"]
 N3["恢复对照"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：只存权重不足以恢复训练过程；分布式各rank状态还需一致。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.4 步骤④ 保一致：Checkpoint 一致性（墙 4：checkpoint 白存）｜技术点 (4)

**小王的麻烦**：第 8 天夜间窗口，节点被调度器回收。小王很淡定——他有 checkpoint。结果恢复完一跑，loss 从 1.8 直接跳到 3.2，前几天的训练全白费。他明明存了 model.pt，为什么？

**图解：checkpoint 六件套，缺一样就白存**

```text
① 模型权重        → 不存：模型回到初始化，直接报废
② 优化器状态      → 不存：Adam 的 m/v 是历史积累，丢了 = 重新热身 → loss 跳变
③ 学习率调度器    → 不存：lr 跳回初值 → 曲线断层
④ 当前 step       → 不存：恢复后要么重跑要么漏跑
⑤ RNG 状态        → 不存：dropout/shuffle 变了 → 同一 step 输入不同
⑥ 数据位置/种子   → 不存：数据顺序变了 → loss 曲线不连续（模型没坏，是输入变了）
```

**图解：原子写 vs 写一半**

```text
错误写法：直接写 ckpt/ 目录
model.pt 写完 → 断电 → opt.pt 还是旧的
恢复 = 新模型 + 旧优化器 = 半新半旧 ❌ 比没有更危险

正确写法：写 ckpt.tmp/ → fsync → rename 成 ckpt/
断电只会留下 tmp；旧的完整 ckpt 还在 ✅
```

**三步推导**：
1. **为什么只存权重不够**：优化器状态占大头——7B 的 checkpoint ≈ 14G（FP16 参数）+ 28G（master）+ 56G（Adam m/v）≈ **98GB**；丢了它，Adam 动量归零，等于从零开始热身，loss 必然跳变；
2. **为什么 RNG 和数据位置也重要**：dropout、shuffle、数据增强都吃随机状态；不存它们，同一个 step 喂进去的样本不同，loss 曲线不连续——这不是模型坏了，是**输入变了**；
3. **为什么必须原子写**：checkpoint 是"一组文件必须同版本"，写一半断电会留下新旧混搭，加载出来比没有更危险。

**代入小王场景**：

```text
7B 全量 checkpoint ≈ 98GB；8 卡 FSDP 分片 → 每卡 ≈ 12.3GB
本地 NVMe 2GB/s → 每卡 ~6s ✅ 每 30 分钟一次，写入占比 0.3%
对象存储 300MB/s → 每卡 ~41s ⚠️ 占比 2.3%，开始拖训练 → 上异步 checkpoint
夜间窗口 8h：每 30 分钟存一次 = 16 次 × 98GB ≈ 1.6TB —— 存之前先算盘，别把盘写满
```

**代码解读：`ckpt.py` 逐段拆**（真实脚本原样，下面输出即用它实跑）

```python
## ① 参数设计：save 显式收 (model, opt, sched, step) —— 少传一个就少存一样，类型提示天然防漏
def save(ckpt_dir, model, opt, sched, step):
    os.makedirs(ckpt_dir, exist_ok=True)
    tmp = ckpt_dir + ".tmp"              # ② 核心逻辑：先写 tmp 目录
    os.makedirs(tmp, exist_ok=True)
    torch.save(model.state_dict(), f"{tmp}/model.pt")
    torch.save(opt.state_dict(),  f"{tmp}/opt.pt")
    torch.save(sched.state_dict(), f"{tmp}/sched.pt")
    torch.save({"step": step, "rng": random.getstate(),
                "np": np.random.get_state(), "torch": torch.get_rng_state()}, f"{tmp}/meta.pt")
    os.replace(tmp, ckpt_dir)            #    再原子替换：写一半不会污染旧 checkpoint
                                         # ③ load 返回 step，调用方显式决定从哪继续，不给默认值
def load(ckpt_dir, model, opt, sched):
    ...  # 读回四样 + meta["step"]，不静默"从头开始"
```

**真实样例输出**（真实运行：仓库 `ckpt.py` 原样导入，驱动演示"训练 3 步 → 保存 → 假装进程被杀 → 全新进程恢复 → 续跑 3 步 → 与从头连跑的参照逐位对比"；本机为 CPU torch 2.15）：

```bash
== 训练段：step 0~2，第 3 步后保存 ==
[train] step 0 loss 0.3377 lr 0.00091
[train] step 1 loss 0.3084 lr 0.00083
[train] step 2 loss 0.3375 lr 0.00077
== 模拟进程被杀后重启：new model / new opt / new sched，一切归零 ==
== 恢复成功：读回 step = 3（接下来从 step 3 续跑，不重不漏）==
[resume] step 3 loss 0.3123 lr 0.00071
[resume] step 4 loss 0.3327 lr 0.00067
[resume] step 5 loss 0.3393 lr 0.00063
== 验证：从头连跑一遍 step 0~5 作为参照 ==
[ref] step 0 loss 0.3377 ... [ref] step 5 loss 0.3393 lr 0.00063
== 一致性校验：恢复段(step3~5) vs 参照(step3~5) 逐位一致 → PASS ✅ ==
== step 不重不漏：存于 step 3 → 续跑从 step 3 开始，共 3 个前序步骤未重跑 ==
```

> 注：以上是真实运行输出。写这本书时我们在本机实跑同一份 `ckpt.py`，还撞到两个真坑，见下方 ⚠️ ——这正是"恢复路径必须完整测一遍"的现身说法。

**调优注意事项（实战踩坑）**：

- ⚠️ **PyTorch 2.6+ 的 `torch.load` 默认 `weights_only=True`**：包含 numpy RNG 状态的 `meta.pt` 直接抛错（我们实跑当场复现）。恢复路径必须单独测一次，别等到真断电才第一次跑 load；
- ⚠️ **跨平台目录语义差异**：Windows 上 `os.replace` 对目录的行为与 Linux 不同（Linux rename 可覆盖空目录）。在本地"验证过"不代表在集群能跑——**恢复演练必须在目标环境做**；
- ⚠️ **只存权重不存优化器 = 从零热身**：loss 跳变先对照六件套，缺哪样补哪样，别去"调小 lr"掩盖；
- ⚠️ **同步 checkpoint 会 stall 训练**：98GB 写盘几十秒到几分钟，8 小时窗口经不起几次；分片保存 + 异步 checkpoint（先拷 CPU 再后台写）是标配；
- ✅ **恢复后先跑 10 步对 loss 再放长跑**；报告写"step 不重不漏、loss 连续"两个证据，缺一个按未完成处理。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task checkpoint
```

在标准库训练中中断并恢复，对比连续运行的参数与步数。

应留证据：checkpoint、步数、数据位置、连续/恢复差异。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
该确定性CPU对照不证明GPU逐bit一致；真实环境需说明容差与非确定性。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

接框架时补优化器、调度器、随机数与分片元数据。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p4-training-rl-infra?unit=standard-p4-project)；[查看实训与环境要求](/courses/p4-training-rl-infra/practice)。


## 本章实战：让恢复后的下一步与连续运行对得上

保存了权重，恢复后loss却走向另一条轨迹。训练不只由当前权重决定，还依赖优化器动量、学习率/调度、数据位置、随机状态和分布式布局。本章让你实际中断、写文件、读取和恢复，先在可复查的CPU模型上验证状态契约。

实验使用Python浮点线性模型、带动量SGD与随机抽样，真正执行更新和JSON checkpoint文件读写；不证明设备上的逐bit确定性。先修是梯度更新、优化器状态和数据身份。

| 必须与实现对应的状态 | 缺失会影响什么 |
| --- | --- |
| 参数与优化器 | 下一步梯度对应的更新、动量与步数 |
| 学习率/调度 | 更新尺度与训练阶段 |
| 数据身份/位置 | 继续使用哪些样本，是否漏读或重复 |
| 随机状态 | 抽样、dropout及其他随机计算 |
| 分片/世界大小 | 每rank拥有的状态与恢复策略 |
| 版本和完整清单 | 文件来自哪次运行，是否齐全与一致 |

```bash
python run_chapter.py --case baseline --out resume-baseline
python run_chapter.py --case fault --out resume-fault
python run_chapter.py --case transfer --out resume-transfer
```

基线比较连续16步，与先8步、保存并读取、再8步。核对weight、bias、动量、step、data_position与RNG，exact_match应为真。故障组删除velocity_w，恢复契约应拒绝，而不是悄悄补零；迁移组改变实际待恢复数据的一个目标值，哈希与checkpoint不一致，也应停止。

比较不仅看最终loss；不同参数可能偶然产生接近的loss。加速卡上还要事先定义比较容差，说明非确定性来源，不能将CPU完全相等写成所有设备的保证。

### 完整训练环境怎样扩展

分片状态需要按框架约定保存与恢复，不能仅由rank0写一份局部状态后假定其他rank齐全。考虑写入中断、提交清单、文件完整性、模型/优化器配套和世界大小变化。不要把文件存在、哈希一致与训练可恢复混成一个检查。

```answer
基线证明本模型的状态契约足以恢复相同后续步骤；故障组和迁移组证明不能只加载权重或忽略数据身份。反证是恢复过程在加载状态后又重新初始化RNG或优化器，可能破坏契约，即使checkpoint文件本身完好也需要重新核对执行顺序。
```

独立任务：只看任务说明重新实现一次恢复对照，主动删除另一项必要状态，保留拒绝或差异。真实PyTorch/torch_npu环境使用匹配版本与分片接口，提交每rank状态清单、恢复命令、比较容差与原始结果；昇腾现场结果待环境提供后补验。

来源：[PyTorch 通用Checkpoint](https://docs.pytorch.org/tutorials/recipes/recipes/saving_and_loading_a_general_checkpoint.html)、[PyTorch Distributed Checkpoint](https://docs.pytorch.org/docs/stable/distributed.checkpoint.html)。

---

## 课程单元 05 · 步骤⑤ 排 hang：NCCL 排障（墙 5：hang 排不出）

## 步骤⑤ 排 hang：NCCL 排障（墙 5：hang 排不出）


```chapter-delivery
{"uid": "revised-p4-step-05"}
```

## 本章实战：报错的rank不是自动找到的根因

rank0报告通信超时，其他rank还在等待。直接重启可以清空现场，却不能解释是数据加载落后、某rank先异常退出，还是集合通信的组、顺序、形状或dtype不一致。本章先检查可观察的匹配条件，再设计区分根因的下一项检查。

A档真实分析明确构造的rank记录，不执行NCCL/HCCL。集合通信有参与与匹配要求，但不能把所有调用都理解成同一个全局barrier；异步返回、设备stream、Work完成与错误传播按具体后端/版本核对。

### 一份够用的日志契约

| 字段 | 为什么需要 |
| --- | --- |
| 运行/进程组/成员 | 同一序号不一定属于同一通信组 |
| rank/local_rank | 逻辑身份与本机设备选择不同 |
| step与操作序号 | 跨rank对齐进度，而不是比较最后一行 |
| collective类型/shape/dtype | 调用顺序相同仍可能数据契约不同 |
| 进入、完成、最早异常 | 区分没到达、未完成和先发生的错误 |
| 时间与时钟条件 | 不把未对齐主机时钟直接相减 |

图中先找缺失或不一致的参与，再关联计算、数据与网络证据。GPU利用率高不能单独证明正在有效训练，也不能单独证明处于通信自旋。

```bash
python run_chapter.py --case baseline --out collective-baseline
python run_chapter.py --case fault --out collective-fault
python run_chapter.py --case transfer --out collective-transfer
```

基线两rank先all-reduce再broadcast，没有记录到的顺序分歧。故障组把rank1第二项改成all-gather，应定位sequence=1；迁移组缺少rank1的第二项，应指出缺失成员。root_cause_proven=false：找到最早记录分歧，是诊断线索，不是已经证明物理网络或某段代码是唯一根因。

### 保留现场后的排查顺序

先确认运行身份、所有rank是否仍存活及最早异常，再对齐数据/计算/通信阶段；检查组成员、调用签名和设备映射；最后根据证据进入拓扑、链路或后端诊断。CUDA/NCCL与Ascend/HCCL的日志变量和工具按各自版本使用，不能机械改一个后端名就称为迁移完成。

```answer
故障组说明两个rank没有在同一序号调用匹配操作；迁移组说明证据不完整或某参与者未到达，不能自动选rank0为根因。若日志只记录了操作名，就不能证明shape/dtype匹配。反证来自更早的OOM、数据错误或进程退出，需要回溯而非只读最后的超时报错。
```

独立任务：增加一个同操作不同shape的反例，以及一个不同进程组恰好同序号的情况，说明日志还缺哪些字段。提交时间轴、至少两个候选原因、区分检查和恢复后的同任务验证。真实集群上的故障注入只在授权测试环境进行，不在生产作业上随意杀rank。

来源：[PyTorch Distributed](https://docs.pytorch.org/docs/stable/distributed.html)、[PyTorch DDP设计](https://docs.pytorch.org/docs/stable/notes/ddp.html)、[Ascend PyTorch](https://github.com/Ascend/pytorch)。

### 接回整门课项目

```course-standard
{"sku": "p4", "task": "hang"}
```

```mermaid
flowchart LR
 S0["rank状态"]
 S1["最后进度"]
 S2["集体操作顺序"]
 S3["根因假设"]
 S0 --> S1
 S1 --> S2
 S2 --> S3
```

审查构造rank日志，定位最早异常与不一致的操作序列。

要留证据：rank、操作序号、首个异常、时钟边界

在本课实训包中运行：

```bash
python run_course.py --task hang
```

本章独立包使用上文 run_chapter.py，两者对应同一机制的不同粒度。

---

## 课程单元 06 · 步骤⑥ 稳精度：混合精度稳定性（墙 6：loss spike）

## 步骤⑥ 稳精度：混合精度稳定性（墙 6：loss spike）


```chapter-delivery
{"uid": "revised-p4-step-06"}
```

## 本章实战：先理解表示范围，再解释loss spike

原稿把FP16最小正规数以下的值都写成零，并把其动态范围称为“约三个数量级”，这两点不准确。本章用实际编码与反编码验证正常值、非正规值、舍入与溢出，再把它们和训练中的梯度/损失问题分开。

FP16有5位指数、10位小数，最大有限值65504，最小正正规数约6.10e-5；格式还可表示更小的非正规值，最小正非正规值约5.96e-8。因此1e-7在格式上可以非零，1e-8经本章舍入会变成零。具体设备/算子的flush-to-zero行为需要另验。

BF16有8位指数、7位小数，正规动态范围接近FP32，精度较粗。它不是“从1e-8开始”的格式，也不意味着任何数值问题都消失。表示范围、相对精度和算法稳定性是三个相关但不同的维度。

```bash
python run_chapter.py --case baseline --out format-baseline
python run_chapter.py --case fault --out format-fault
python run_chapter.py --case transfer --out format-transfer
```

本章使用CPU的FP16编码和明确的BF16舍入方法。基线检查1e-7仍非零、1e-8舍入为零；故障组70000超出FP16有限范围，但BF16可表示一个附近值；迁移组1.001与1.002在FP16中可区分，在本章BF16舍入后相同。检查rows、half_error与pair_equal字段，不把CPU格式验证写成NPU算子实测。

### 数值稳定性不能靠换一个dtype包治

| 现象 | 候选解释 | 应补证据 |
| --- | --- | --- |
| 非有限loss/梯度 | 输入尺度、运算溢出、数据问题 | 异常batch、首个非有限算子与精度配置 |
| 很小梯度消失 | 表示范围、舍入、算子行为 | 梯度分布、缩放、实际dtype与设备行为 |
| grad norm尖峰 | 数据、优化器、归一化或超参数 | 重放、参数更新量和单变量对照 |
| 更换BF16后变化 | 范围与精度同时改变 | 固定输入、质量、收敛与失败统计 |

Loss scaling可帮助某些小梯度范围问题，不修复任意不稳定公式或脏数据。减去最大logit再做softmax属于算法稳定化，和存储成几位是不同检查。梯度裁剪限制的是梯度范数，也不保证Adam等优化器的实际参数位移按同一比例缩小。

```answer
基线推翻“所有小于6e-5的FP16值都是零”；故障组展示范围差异；迁移组展示精度损失。它们不证明某种训练dtype一定更好。反证可能来自真实设备对非正规数的处理、融合算子的累加精度或数据异常，必须用目标环境证据核对。
```

独立交付：分别给表示范围、舍入精度、算法稳定性设计一个例子，保存原始数值与解释。真实torch_npu训练时记录参数/归约/缓冲/优化器状态精度、loss scale与非有限检查；先重放异常batch，再改变一个条件，不从单次loss下降宣布训练质量通过。

来源：[PyTorch dtype信息](https://docs.pytorch.org/docs/stable/type_info.html)、[PyTorch AMP](https://docs.pytorch.org/docs/stable/amp.html)。

### 接回整门课项目

```course-standard
{"sku": "p4", "task": "precision"}
```

```mermaid
flowchart LR
 S0["输入与尺度"]
 S1["计算"]
 S2["非有限值"]
 S3["稳定性检查"]
 S0 --> S1
 S1 --> S2
 S2 --> S3
```

对大数输入比较稳定softmax与朴素形式，记录非有限值处理。

要留证据：输入、dtype假设、有限值检查、损失

在本课实训包中运行：

```bash
python run_course.py --task precision
```

本章独立包使用上文 run_chapter.py，两者对应同一机制的不同粒度。

---

## 课程单元 07 · 步骤⑦ 分资源：RL Infra（墙 7：rollout 与 training 是两套资源模型）

## 步骤⑦ 分资源：RL Infra（墙 7：rollout 与 training 是两套资源模型）


```chapter-delivery
{"uid": "revised-p4-step-07"}
```



```course-standard
{"sku":"p4","task":"rollout"}
```

> 本节目标：检查教学样本中的版本、奖励和零方差组，决定哪些能进入更新。

```mermaid
flowchart LR
 N0["策略版本"]
 N1["rollout"]
 N2["奖励与样本"]
 N3["训练更新"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：rollout与训练的资源、批次和策略时效不同，不能把总token直接当有效训练产出。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.7 步骤⑦ 分资源：RL Infra（墙 7：rollout 与 training 是两套资源模型）｜技术点 (7)

**小王的麻烦**：SFT 跑完了，小王上 RL。一开 rollout，GPU 全被生成任务占满，训练进程排队等卡；好不容易轮到训练，又报显存不够。他把 rollout 的显存按训练的四件套算了，所以永远对不上账。

**图解：RL 一步的四段流水线，段段资源类型不同**

```text
PPO / GRPO 一步：
[rollout 生成] → [reward 打分] → [算优势] → [训练更新 actor]
   推理引擎         规则/模型      CPU/GPU       训练引擎
  权重+KV cache     无梯度          很轻       四件套+激活
  （并发/长尾是命门）                      （显存四件套是命门）

GRPO 比 PPO 省在哪：去掉 critic（value 模型），
用组内相对优势 → 少一套模型状态；代价是要多采样几条才能估准
```

**图解：两套显存账 + 时间轴，分开算**

```text
时间轴（256 prompts × 512 tokens，引擎 2000 tok/s）：
rollout ████████████████████████████████████████ 65.5s (89%)
train   ████ 8s (11%)

提速后（并发加倍/引擎 6000 tok/s）：
rollout ██████████████ 21.8s (73%)
train   ████ 8s (27%)

显存轴：分开算
rollout：14GB 权重 + KV cache（推理账，没有梯度/优化器）
training：112GB 状态四件套 + 激活（训练账）——混算 = 差近 10 倍
```

**三步推导**：
1. **为什么 rollout 是大头**：生成是自回归的，512 个 token 要 512 次前向；训练一次前反向能处理整个 batch——同一批数据，生成耗时远大于更新耗时；
2. **为什么两套显存不能混算**：rollout 的显存 = 权重（可量化省）+ KV cache（随长度/并发涨）；training 的显存 = 四件套 + 激活；用训练公式算 rollout = 把 14GB 的账算成 112GB；
3. **为什么 GRPO 省显存**：没有 critic/value 模型，少一套模型状态，但要求组内采样足够多——省显存换采样量，适合显存紧的场景。

**代入小王场景**：

```text
4 卡拆分方案（示意）：
  2 卡 rollout（7B 权重 14G + KV 8G ≈ 22G/卡）
  2 卡 training（LoRA：base 14G + 激活 5.4G ≈ 19.4G/卡）
每 20 分钟换一次角色（或按时间分片）——先拆时间，再定怎么分卡
```

**代码解读：`rl_budget.py` 逐段拆**（先拆时间，再谈优化哪一段）

```python
## ① 参数设计：四个入参 = 采样量 / 生成长度 / 引擎速度 / 训练步时
ap.add_argument("--prompts", type=int, default=256)
ap.add_argument("--gen_tokens", type=int, default=512)
ap.add_argument("--gen_tps", type=float, default=2000, help="rollout 引擎总输出 token/s")
ap.add_argument("--train_step_s", type=float, default=8)

## ② 核心逻辑：生成耗时 = 总 token ÷ 引擎速度；占比 = 生成 ÷（生成 + 训练）
gen_s = a.prompts * a.gen_tokens / a.gen_tps
total = gen_s + a.train_step_s
print(f"rollout ≈ {gen_s:.1f}s，训练 ≈ {a.train_step_s:.1f}s，一步合计 ≈ {total:.1f}s")
print(f"rollout 占比 {gen_s/total*100:.0f}% —— 占比高就先优化采样并发/长度，而不是调训练超参")

## ③ 输出判断：给三条出路——缩短生成长度 / 提高并发 / 把 reward 服务与生成流水线化
print("若要提速：缩短生成长度、提高并发、把 reward 服务与生成流水线化")
```

**真实样例输出**（真实运行：仓库 `rl_budget.py` 原样执行；优化前后各一组）：

```bash
$ python rl_budget.py --prompts 256 --gen_tokens 512 --gen_tps 2000 --train_step_s 8
rollout ≈ 65.5s，训练 ≈ 8.0s，一步合计 ≈ 73.5s
rollout 占比 89% —— 占比高就先优化采样并发/长度，而不是调训练超参
若要提速：缩短生成长度、提高并发、把 reward 服务与生成流水线化

$ python rl_budget.py --prompts 256 --gen_tokens 512 --gen_tps 6000 --train_step_s 8
rollout ≈ 21.8s，训练 ≈ 8.0s，一步合计 ≈ 29.8s
rollout 占比 73% —— 占比高就先优化采样并发/长度，而不是调训练超参
若要提速：缩短生成长度、提高并发、把 reward 服务与生成流水线化
```

**调优注意事项（实战踩坑）**：

- ⚠️ **把 rollout 当训练算显存 = 预算错近 10 倍**：rollout 是推理账（权重 + KV），training 才是四件套账；两本账分开算、分开写报告；
- ⚠️ **只看生成速度，不看端到端 step 时间**：`rl_budget.py` 拆完才知道瓶颈在生成还是 reward 服务；生成快了 2 倍，如果 reward 串行 50ms×256 = 12.8s，端到端只快一点点；
- ⚠️ **reward 服务同步调用是隐藏的串行点**：一个请求一个请求等，就是白让 GPU 闲着——批量化、与生成流水线化是标配动作；
- ⚠️ **版本边界要对得上**：rollout 用的策略版本与 training 更新后的版本差太多 = off-policy 漂移，loss 曲线会出现"看似在学其实在晃"；采样与更新要能互相校准；
- ✅ **优化顺序固定**：先 `rl_budget.py` 拆时间 → 占比高先动采样并发/长度 → 再谈训练侧超参；报告写 rollout/training 两段的时间与显存，缺一段按未完成处理。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task rollout
```

检查教学样本中的版本、奖励和零方差组，决定哪些能进入更新。

应留证据：policy_version、奖励、有效样本、拒绝原因。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
保留被拒绝与过期样本；零方差奖励不能被随意除零归一。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

接真实RL框架后核对权重同步、质量与成本窗口。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p4-training-rl-infra?unit=standard-p4-project)；[查看实训与环境要求](/courses/p4-training-rl-infra/practice)。


## 本章实战：一条样本从哪个策略来，决定它能怎样进入更新

Rollout生成速度提高，Learner却在处理旧策略样本；另一个奖励组所有分数相同，归一化时出现除零。本章让你实际检查策略身份、奖励组与更新入口，同时保留吞吐、有效样本和训练质量之间的边界。

CPU代码执行版本门禁和组内归一化，不运行语言模型采样、奖励模型或RL策略训练。先修是模型版本、流水线阶段与基本均值/方差。具体on-policy/off-policy方法有各自的校正假设，不能把本章保守拒绝策略宣称为所有RL算法的规定。

### 六个对象沿业务流连接

图中Rollout使用一个明确策略版本生成轨迹，Reward记录评分规则/版本，样本缓冲保留输入与来源，Learner按所选方法更新，发布过程形成新策略身份，再进入下一轮。调度、资源与观测是支持链，不替代样本正确性。

| 样本字段 | 能帮助核对什么 |
| --- | --- |
| policy_version | 生成样本使用的模型与当前更新策略关系 |
| 输入/轨迹身份 | 是否重复、遗漏或被后处理替换 |
| reward及规则版本 | 奖励含义是否一致，是否有异常/退化 |
| group/有效长度 | 归一化、比较与损失分母 |
| 时间与处理状态 | 堆积、陈旧、失败和丢弃原因 |

```bash
python run_chapter.py --case baseline --out rollout-baseline
python run_chapter.py --case fault --out rollout-fault
python run_chapter.py --case transfer --out rollout-transfer
```

基线同版本奖励[1,2]，人口标准差0.5，标准化优势[-1,1]。故障组奖励[2,2]没有组内差异，本章拒绝归一化，不能除零；迁移组混入旧版本，按声明门禁拒绝整组。检查accepted_groups、reason与advantages，policy_updated始终为假。

真实方法也可能把零方差优势设为零或使用其他稳定化处理，关键是明确算法契约与有效样本计数。拒绝样本需要记录原因和资源代价，不能只汇总保留下来的“有效吞吐”。

```answer
生成更多token不等于产生更多有用训练信号；版本混用和奖励退化会改变可采用样本。基线只是样本规则通过，没有发生策略更新。反证可能来自具体算法允许带校正地使用旧策略数据，此时需要按该算法重写门禁和验证，而不是直接取消所有版本检查。
```

独立任务：加入重复样本、单元素奖励组和奖励版本变化，定义接受/拒绝规则及分母，再提交一次未见输入。实际昇腾RL环境到位后，核对Rollout、Reward、Learner、参数同步与状态恢复的每段证据；本章不会为未运行的策略训练预填通过。

来源：[DeepSeekMath / GRPO](https://arxiv.org/abs/2402.03300)、[verl 项目](https://github.com/volcengine/verl)、[PyTorch Distributed Checkpoint](https://docs.pytorch.org/docs/stable/distributed.checkpoint.html)。

---

## 汇编后的最终验收

重画完整系统与业务流，选择一个未见输入，再现一个故障并给出决定。对每个关键结论引用原始字段、命令与版本；哈希核对一致性，不证明真实性。没有设备时明确列出待验项。专家审查、学员试学与真实昇腾结果不预填通过。

[回到本课项目](/learn/p4-training-rl-infra?unit=standard-p4-project) · [回到复盘](/learn/p4-training-rl-infra?unit=revised-p4-review)
<!-- commercial-depth:end -->
