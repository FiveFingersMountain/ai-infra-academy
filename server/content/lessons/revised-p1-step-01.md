# 步骤① 先算账：KV Cache 显存账（墙 1：一涌就 OOM）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p1-step-01"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"p1","task":"memory"}
```

> 本节目标：用GiB预算表改变长度与并发，记录哪项首先越界，并与样板课实际档案对应。

```mermaid
flowchart LR
 N0["权重与精度"]
 N1["KV需求"]
 N2["额外缓冲"]
 N3["可用预算"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：权重、KV、激活和运行缓冲共同占用设备；估算可放下不是稳定运行证明。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.1 步骤① 先算账：KV Cache 显存账（墙 1：一涌就 OOM）｜技术点 (1)

**小王的麻烦**：上线第一天中午，50 个员工同时提问，服务直接 OOM。小王看着 `nvidia-smi` 疑惑：模型才 14G，24G 的卡怎么会爆？

**图解：显存是四本账**

```text
24 GiB 显存
┌────────────────────────────────────────┐
│ ① 权重 14.0 GiB  ← "死账"，加载后不变     │
├────────────────────────────────────────┤
│ ② 激活 + 框架 1.5 GiB ← 相对固定          │
├────────────────────────────────────────┤
│ ③ KV 池 ≈ 8.5 GiB ← "活账"，随对话长度涨  │
│    每个请求占一块，50 个请求 = 50 块     │
├────────────────────────────────────────┤
│ ④ 碎片 ← 连续分配留下的空隙              │
└────────────────────────────────────────┘
     ↑ 崩溃发生在 ③：50 块 KV 把 8.5G 吃穿了
```

**图解：每个 token 在 28 层各存一份 K 和 V**

```text
     输入 "年假几天" 的每个 token，都要在 28 层各存一份 K 和 V
     ┌───────────────────────────────────────────┐
token│ Layer 1 : [K][V]  ← 4 个 KV head × 128 维 × 2B
  │  │ Layer 2 : [K][V]
  │  │   ...
  │  │ Layer 28: [K][V]
  ▼  └───────────────────────────────────────────┘
     单 token = 2 × 28 × 4 × 128 × 2 = 56 KiB
```

**三步推导**：
1. **为什么 ×2**：Q 问"该看谁"、K 答"我是谁"、V 给"内容"，K、V 都得留；
2. **为什么 ×层数**：每层注意力各存各的，不共享；
3. **为什么只乘 KV head**：GQA 下 Q 头多、KV 头少（7B 是 4 个），真正落显存的是 KV 头。

**代入小王场景**：

```text
每个请求的 KV = 56 KiB × 上下文长度
  2048 → 112 MiB / 请求    4096 → 224 MiB / 请求
50 人：按 2048 算约 5.47 GiB（装得下 ✅）｜按 4096 算约 10.94 GiB（爆 ❌）
8.5 GiB 上限：2048 → ≈77 并发 ｜ 4096 → ≈38 并发（50 人扛不住）
```

**代码解读：`kv_memory.py` 逐段拆**（先算后跑，别拿线上 OOM 当实验）

```python
# ① 命令行参数：把模型结构、卡、上下文都变成入参——换个模型只改参数，不改代码
ap.add_argument("--layers", type=int, required=True, help="Transformer 层数")
ap.add_argument("--kv_heads", type=int, required=True, help="GQA 的 KV head 数")
ap.add_argument("--context", type=int, required=True, help="单请求最大上下文（输入+输出）")
ap.add_argument("--weights_gib", type=float, default=14.0, help="权重显存（量化后按实际填）")

# ② 核心公式三行：per_token → 整批 KV → 可用 KV（脚本的全部价值在这三行）
bpe = 2 if a.dtype == "fp16" else 4                       # FP16=2B，FP32=4B
per_token = 2 * a.layers * a.kv_heads * a.head_dim * bpe  # 字节 / token
kv_gib = per_token * a.concurrency * a.context / (1024 ** 3)
free_gib = a.gpu_gib - a.weights_gib - a.overhead_gib

# ③ 输出判断：KV 放不下 → 给四条出路，不替你做决定
if kv_gib > free_gib:
    print("结论：KV 放不下 → 降并发、减上下文、加量化，或上 TP 多卡")
```

**真实样例输出**（小王上线前的算账，真实运行）：

```bash
$ python kv_memory.py --layers 28 --kv_heads 4 --head_dim 128 --context 4096 --concurrency 50 --weights_gib 14 --gpu_gib 24
每 token KV = 56.0 KiB
并发 50 × 上下文 4096 → KV 合计 10.94 GiB
权重 14.0 GiB + 开销 1.5 GiB → 可用于 KV 的显存 8.50 GiB
理论并发上限 ≈ 38 请求
结论：KV 放不下 → 降并发、减上下文、加量化，或上 TP 多卡
```

**调优注意事项（实战踩坑）**：
- ⚠️ **`--context` 必须填真实业务值，不是模型最大长度**：用 128 短请求算账，得到的是假并发；业务是 RAG，上下文由"检索片段数 × 片段长 + system"决定；
- ⚠️ **`--weights_gib` 量化后要按实际填**：14G 是 FP16 的账，AWQ INT4 后约 4G，`free_gib` 立即多出 10G——**量化前后必须各算一遍**；
- ⚠️ `gpu_memory_utilization` 从 0.90 调到 0.95，看似多给 KV，挤掉的是抗波动余量 → 更容易触发抢占；**余量也是预算的一部分**；
- ✅ **每次调参后重算 + 实测确认**：脚本说 77 并发 ≠ 线上真能 77，还要受 TPOT 与队列约束（见 3.3）。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task memory
```

用GiB预算表改变长度与并发，记录哪项首先越界，并与样板课实际档案对应。

应留证据：原始字节、模型维度、长度、余量。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
输出上限和实际生成不同；GQA的KV头数不能直接用注意力头数代替。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

换模型或卡型重新取参数并实际测峰值。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p1-inference-specialty?unit=standard-p1-project)；[查看实训与环境要求](/courses/p1-inference-specialty/practice)。

<!-- commercial-depth:start -->
## 本章实战：把显存预算算成带前提的上限

一次长文请求没有 OOM，不代表八个长文并发也能放下。你要为一组已声明形状建立权重、KV、运行时余量的独立账本，再指出公式没有覆盖的峰值，而不是直接用“参数量乘两字节”宣告可以部署。

本章实际执行精确字节算术，不分配 NPU 显存。先修是 GiB 与 GB、注意力层数、KV 头数和头维度。图中区分权重常驻区、按请求增长的 KV 和运行时缓冲；观测到的峰值用于回查预算，不是预算公式凭空生成的测量值。

### 算清 GQA 的 KV，而不是错用 Q 头数

基础公式为 `2 × layers × kv_heads × head_dim × dtype_bytes × tokens × sequences`，前面的 2 对应 K 与 V。GQA/MQA 的 KV 头数可能与 Query 头数不同；使用模型配置核对，不从模型名字猜。

教学形状：32 层、8 个 KV 头、头维 128、每值 2 字节。每 token 的 KV 为 131072 字节，即 128KiB；2048 token 每序列 0.25GiB，8 条序列为 2GiB。假设设备预算 16GiB、权重 8GiB、另留 2GiB，其余 6GiB 理论上可容纳 24 条这样的序列。

这个 24 不是生产容量承诺：它没有包含碎片、临时激活峰值、工作区、并行复制和引擎预分配。Prefill 与 Decode 的峰值也可能不同。把输出上限加到输入长度预算时要写明当前长度与最大长度的区别。

```bash
python run_chapter.py --case baseline --out kv-baseline
python run_chapter.py --case fault --out kv-fault
python run_chapter.py --case transfer --out kv-transfer
```

基线结果为 2GiB；故障组把长度改为 8192，8 条序列需要 8GiB，超过可用的 6GiB。迁移组只将 KV 头数改为 4，同样长度/并发的原始 KV 降为 4GiB。这说明容量依赖真实形状，但不能说明改模型以后质量相同。

核对 raw_kv_bytes、available_kv_bytes、theoretical_max_sequences 与 fits。先手算，再运行；若单位错了，即使图表看起来合理也应退回。

```answer
基线可在所声明的理想预算内放下，故障组越界；迁移组表明 KV 头数不同会改变斜率。不能将 fits=true 等同于部署成功。真实服务若提前按比例预分配 KV 池，还需核对启动参数、池大小与当前占用，不能把空闲显存数字直接换算成新增并发。
```

独立任务：另选一组不具名教学形状，分别将长度、并发与 KV 精度加倍或减半，预测哪项线性变化、哪些开销不随之变化。提交算式、单位、三组原始结果、至少三项未覆盖峰值，以及真实环境最小补测计划。

昇腾迁移时记录实际卡型/内存、CANN、引擎与模型配置，使用环境档案替换硬件假设，重新采集 Prefill/Decode 峰值。来源：[PagedAttention 论文](https://arxiv.org/abs/2309.06180)、[GQA 论文](https://arxiv.org/abs/2305.13245)。
<!-- commercial-depth:end -->
