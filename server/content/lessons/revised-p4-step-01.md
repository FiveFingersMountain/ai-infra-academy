# 步骤① 算显存：训练显存四件套（墙 1：7B 放不进 24G）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p4-step-01"}
```

<!-- commercial-depth:end -->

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
# ① 参数设计：把模型结构、batch、精度全做成入参——换模型只改参数，不改代码
ap.add_argument("--params", type=float, default=7, help="参数量（十亿）")
ap.add_argument("--seq", type=int, default=2048)
ap.add_argument("--batch", type=int, default=4)
ap.add_argument("--hidden", type=int, default=4096)
ap.add_argument("--layers", type=int, default=32)
ap.add_argument("--act_bytes", type=int, default=2, help="激活精度字节（BF16=2）")

# ② 核心逻辑：五行乘法，把 16B/参数和激活公式变成可复现的数字
P = a.params * 1e9
param = P * 2 / 1e9          # FP16 参数
grad = P * 2 / 1e9           # FP16 梯度
master = P * 4 / 1e9         # FP32 master
adam = P * 8 / 1e9           # Adam 一阶+二阶
act = a.batch * a.seq * a.hidden * a.layers * 10 * a.act_bytes / 1e9   # 系数 10 是量级估算
total = param + grad + master + adam + act

# ③ 输出判断：给出路不替人决定——分片、LoRA、重计算，三选一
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

<!-- commercial-depth:start -->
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
<!-- commercial-depth:end -->
