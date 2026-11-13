# 步骤② 算上限：KV Cache 显存账（墙 2：算不出上限）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-u3-step-02"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"u3","task":"memory"}
```

> 本节目标：为作品写一份原始字节预算，标明未实测的模型与设备。

```mermaid
flowchart LR
 N0["模型与长度"]
 N1["状态预算"]
 N2["并发假设"]
 N3["容量边界"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：容量估算是规划输入，不是已实现服务上限。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.2 步骤② 算上限：KV Cache 显存账（墙 2：算不出上限）｜技术点 (2)

**小王的麻烦**：模拟面试第一问就把小王干倒了——"Qwen2.5-7B 在 24G 单卡上，能扛多少并发？"小王只会说"看情况"。面试官追问"那你给我一个公式"，小王当场愣住。

**图解：24G 显存是四本账，模型只占一小本**

```text
24 GiB 显存
┌────────────────────────────────────────┐
│ ① 权重 4.5 GiB   ← AWQ 4bit 的 7B，"死账"，加载后不变 │
├────────────────────────────────────────┤
│ ② 激活 + 框架 1.5 GiB ← 相对固定（脚本里留的开销）     │
├────────────────────────────────────────┤
│ ③ KV 池 ≈ 18.0 GiB ← "活账"，随"并发 × 上下文"线性涨  │
├────────────────────────────────────────┤
│ ④ 碎片 + 余量 ← 必须留，抗波动                        │
└────────────────────────────────────────┘
     面试官要的就是 ③：可用 KV 18.0 GiB 能装下多少请求
```

**图解：每个 token 在 28 层各存一份 K 和 V**

```text
输入里每个 token，都要在 28 层各存一份 K 和 V
┌───────────────────────────────────────────┐
token│ Layer 1 : [K][V]  ← 4 个 KV head × 128 维 × 2 字节
  │  │ Layer 2 : [K][V]
  │  │   ...
  │  │ Layer 28: [K][V]
  ▼  └───────────────────────────────────────────┘
     单 token = 2 × 28 × 4 × 128 × 2 = 57,344 字节 = 56 KiB
```

**三步推导**：
1. **为什么 ×2**：K 答"我是谁"、V 给"内容"，两个都得留；
2. **为什么 ×层数**：每层注意力各存各的，不共享；
3. **为什么只乘 KV head（4 个）**：GQA 下 Q 头多、KV 头少，真正落显存的是 KV 头——这就是 GQA 存在的理由。

**代入小王场景**：

```text
每请求 KV = 56 KiB × 上下文
  4096 → 224 MiB/请求    8192 → 448 MiB/请求
可用 KV = 24 − 4.5 − 1.5 = 18.0 GiB
  4096 上下文 → 上限 ≈ 18 GiB ÷ 224 MiB ≈ 82 并发
  8192 上下文 → 上限 ≈ 18 GiB ÷ 448 MiB ≈ 41 并发
→ 面试标准答案：上下文翻倍，并发上限减半——答案是"函数"，不是"一个数"
账本与实测误差应 < 15%，否则先查口径（u3 5.2 的结论）
```

**代码解读：`kv_memory.py` 逐段拆**（先算后跑，别拿线上 OOM 当实验）

```python
# ① 参数设计：把模型结构、卡、上下文、权重全做成入参
#    —— 换模型只改参数不改代码；weights_gib 默认 4.5 就是 AWQ 4bit 的 7B
ap.add_argument("--layers", type=int, default=28)
ap.add_argument("--kv_heads", type=int, default=4)
ap.add_argument("--head_dim", type=int, default=128)
ap.add_argument("--context", type=int, default=8192)
ap.add_argument("--concurrency", type=int, default=32)
ap.add_argument("--weights_gib", type=float, default=4.5)   # AWQ 4bit 的 7B
ap.add_argument("--gpu_gib", type=float, default=24.0)

# ② 核心公式三行：per_token → 整批 KV → 可用显存（脚本的全部价值在这三行）
per_token = 2 * a.layers * a.kv_heads * a.head_dim * 2       # FP16 的 K/V
kv = per_token * a.concurrency * a.context / 1024**3
free = a.gpu_gib - a.weights_gib - 1.5                       # 留激活与框架开销

# ③ 输出判断：给"理论上限"，不替你决定——上限还要受算力、队列与 SLO 约束（见 3.3）
print(f"扣除权重后的可用 ≈ {free:.1f} GiB → 理论上限 ≈ {max(0,int(free*1024**3/per_token/a.context))} 请求")
```

**真实样例输出**（真实脚本运行，两笔账当场可复现）：

```bash
$ uv run python kv_memory.py --context 4096 --concurrency 50 --weights_gib 4.5 --gpu_gib 24
每 token KV = 56.0 KiB
并发 50 × 上下文 4096 → KV ≈ 10.94 GiB
扣除权重后的可用 ≈ 18.0 GiB → 理论上限 ≈ 82 请求

$ uv run python kv_memory.py --context 8192 --concurrency 32
每 token KV = 56.0 KiB
并发 32 × 上下文 8192 → KV ≈ 14.00 GiB
扣除权重后的可用 ≈ 18.0 GiB → 理论上限 ≈ 41 请求
```

> 口径标注：以上为真实脚本运行输出（CPU 可跑）。4096 上下文上限 82、8192 上限 41，是"显存账"的物理上限，不是实测能跑到的并发——实测还受算力、队列与 SLO 约束。

**调优注意事项（实战踩坑）**：
- ⚠️ **`--context` 必须填真实业务值**：业务是 RAG，上下文 = 检索片段数 × 片段长 + system prompt；用 128 的假短上下文算账，得到的是假并发；
- ⚠️ **漏乘 2（K 和 V 各一份）**：算成 28 KiB/token，答案翻倍错——这是 L1 联考和面试里最常见的一类错；
- ⚠️ **量化前后必须各算一遍**：FP16 权重 14 GiB → 可用 KV 只有 8.5 GiB（上限 38）；AWQ 4bit 权重 4.5 GiB → 可用 KV 18.0 GiB（上限 82）。简历写"做了量化"，就要报得出来这一组前后对比；
- ✅ **余量也是预算**：`gpu_memory_utilization` 从 0.90 顶到 0.95，挤掉的是抗波动余量 → 更容易触发抢占；
- ✅ **每次改完重算 + 实测确认**：脚本说 82 上限 ≠ 线上真能到 82，还要受 TPOT 与队列约束（见 3.3）。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task memory
```

为作品写一份原始字节预算，标明未实测的模型与设备。

应留证据：预算、假设、待测项。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
不用显存余量直接承诺并发人数；实际输出与运行缓冲需测量。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

接真实昇腾后保存配置与峰值记录。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/u3-employment-camp?unit=standard-u3-project)；[查看实训与环境要求](/courses/u3-employment-camp/practice)。

<!-- commercial-depth:start -->
## 独立交付实训：把“能撑多少并发”拆成有单位的显存账

对 decoder-only 普通全注意力模型，未压缩 KV 的理论字节量可写成 `2 × 层数 × KV头数 × 每头维度 × 每元素字节 × 活跃token数`。这里的 2 是 Key 与 Value，GQA 应使用 KV 头数；不能拿 Query 头数替代。模型采用滑窗、混合注意力、MLA 或压缩缓存时需使用对应布局，不能机械套公式。

教学模型设 32 层、8 KV 头、128 维、2 字节，每 token 为 131072 字节。每请求 1024 活跃 token、16 个请求占 2 GiB；若每请求增长到 8192，同样 16 个请求占 16 GiB。设备预算 24 GiB，权重 12 GiB、其他预留 4 GiB，则 KV 剩 8 GiB：第二种场景理论只能容纳 8 条。预留不是实际内存峰值测量，理论正好放下也不保证引擎能稳定服务。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

先预测 `raw_kv_gib`、`theoretical_max_sequences`、`fits`，再核对结果。故障保持并发却增加长度，迁移通过准入限制修正并发。不要把 HTTP 客户端并发直接当作同时驻留设备的序列数；排队中的请求尚未都持有完整 KV。

答辩常见追问：“为什么实测比公式少？”依次核对权重/运行时/图捕获/临时张量/通信/块分配浪费，再检查请求长度与缓存布局。没有内存时间序列，只凭 OOM 字样不能判断是哪一类。独立作业将 FP16 KV 改为 1 字节，仅报告理论变化，并列出量化元数据、质量与实际内核支持三个待验项。昇腾环境的权重、KV格式和引擎版本从适配配置读取，公式假设必须随配置保存。

参考：[vLLM 优化与调优](https://docs.vllm.ai/en/latest/configuration/optimization/)。
<!-- commercial-depth:end -->
