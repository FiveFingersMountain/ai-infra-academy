# 步骤④ 选并行：TP / PP / EP 总览与三个深入（墙 2：多卡反而慢）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p2-step-04"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"p2","task":"parallel"}
```

> 本节目标：计算教学切分与通信下界，列出拓扑、带宽和利用率假设。

```mermaid
flowchart LR
 N0["模型状态"]
 N1["并行切分"]
 N2["通信"]
 N3["端到端验证"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：TP/PP/EP分割对象不同；多卡可装下也可能因通信变慢。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.4 步骤④ 选并行：TP / PP / EP 总览与三个深入（墙 2：多卡反而慢）｜技术点 (1)(8)(9)(10)

> 这一节一次讲四个点：先看三种并行怎么选（(1)），再分别拆 TP 的通信账（(8)）、PP 的气泡（(9)）、EP 的 All-to-All（(10)）。四个点共用一句主线：**加卡不是免费的，通信会吃掉收益。**

#### 3.4.1 (1) TP / PP / EP 总览：切什么、怎么通信、什么时候用｜技术点 (1)

**小王的麻烦**：单卡放不下，小王第一反应是"那就上多卡"。可同事提醒他："TP、PP、EP 是三种完全不同的切法，选错了加卡反而更慢。" 小王懵了：不都是"多卡"吗？

**图解：三种并行切的东西不一样**

```text
【TP 张量并行】把一个权重矩阵按行/列切开，每张卡算一部分
   权重矩阵 W ──┬── W 的左半 ──→ 卡 0
                └── W 的右半 ──→ 卡 1
   每层算完要 AllReduce 把两半的部分和加起来
   适合：单卡放不下 / 单请求要更快（TPOT 不达标），且卡在同一台机器（NVLink）

【PP 流水并行】按"层"切，前几层在卡 0，后几层在卡 1
   卡 0: Layer 1~14 ──→ 卡 1: Layer 15~28
   数据像流水线一样一段段往后传（P2P send/recv）
   适合：模型大到跨机器、单机 TP 也装不下

【EP 专家并行】只对 MoE 模型：把不同的"专家"分到不同卡
   卡 0: 专家 1,2   卡 1: 专家 3,4   卡 2: 专家 5,6   卡 3: 专家 7,8
   每个 token 只激活少数专家 → 要把 token 按专家重新分发（All-to-All）
   适合：Mixtral / DeepSeek / Qwen-MoE 这类稀疏模型
```

**图解：三种并行的"通信账单"对比**

```text
              切什么            通信模式              典型场景
TP     每个权重矩阵按行/列   每层 2 次 AllReduce     单卡放不下 / TPOT 不达标
PP     按层切，micro-batch   P2P send/recv          跨节点超大模型
EP     MoE 的专家分卡        All-to-All             Mixtral / DeepSeek / Qwen-MoE

通信成本排序（同机内）：TP 的 AllReduce 最快（NVLink），PP 的 P2P 次之，EP 的 All-to-All 最贵
```

**三步推导**：
1. **为什么先试 TP**：TP 的通信发生在每层内部、走机内 NVLink（约 900GB/s+），延迟最低；它同时解决"装不下"和"单请求慢"两个问题；
2. **为什么 PP 排在后面**：PP 解决"装不下"，但每段之间的 P2P 延迟会叠加进每个 token 的 TPOT，在线推理不划算；只有模型大到跨机、TP 也切不动时才用；
3. **为什么 EP 只给 MoE**：稠密模型没有"专家"，用不上 EP；MoE 用 EP 能省显存，但 All-to-All 的通信量随 token 数和专家数增长，是三种里最贵的。

**代码解读：`llm-serve.yaml` 里并行是怎么声明的**（真实脚本，一行参数定并行）

```yaml
# ① 参数设计：并行度就是启动参数，不是代码里写死的
args: ["--model", "Qwen/Qwen2.5-7B-Instruct", "--tensor-parallel-size", "2",
       "--max-model-len", "8192", "--gpu-memory-utilization", "0.85"]
resources:
  limits: {nvidia.com/gpu: "2"}       # ② 资源声明必须和并行度对齐：TP=2 就要 2 张卡

# ③ 输出判断：readinessProbe 等模型加载完才接流量——
#    多卡实例加载更慢，没就绪就接流量 = 把用户打到冷启动上
readinessProbe:
  httpGet: {path: /v1/models, port: 8000}
  initialDelaySeconds: 60
```

**真实样例输出**（示意，口径：K8s 与 nvidia-smi 输出为示意，显存数与 3.3 的 10.9 GiB/卡 对上）：

```bash
$ kubectl get pods -l app=llm-serve
NAME                        READY   STATUS    RESTARTS
llm-serve-6d9f7c8b5-abcde   1/1     Running   0

$ nvidia-smi --query-gpu=index,memory.used --format=csv
index, memory.used [MiB]
0, 11100 MiB      ← TP=2 的两张卡，各约 10.9 GiB（权重 7 + KV 2.85 + 开销）
1, 11080 MiB
```

**调优注意事项**：
- ⚠️ **加卡不加批 = 误判**：batch 不变时，TP=2 只是"单请求更快"，吞吐未必翻倍；对比 TP=1/2/4 必须固定 batch，否则你测的是"单请求延迟"，不是"服务能力"；
- ⚠️ **TP 跨节点 = 掉一个量级**：NVLink 约 900GB/s，跨节点走 PCIe 只有 32~64GB/s；TP=2 的两张卡必须在同一台机器，跨机就退回 PP；
- ⚠️ **不要一上来就 TP=8**：通信占比会吃掉收益（3.4.2 有公式），先 TP=2 看数据，再加；
- ✅ **选择次序**：TP 解决"装不下 / TPOT 不达标" → 跨机再用 PP → MoE 才用 EP；每一步都用数据证明比上一步好。

#### 3.4.2 (8) TP 深入：切分方式与通信公式｜技术点 (8)

**小王的麻烦**：小王按 6.3 上了 TP=2，单请求 TPOT 从 90ms 降到 60ms，很满意。可老板说"再加到 TP=4 应该更快吧"，一加——TPOT 只降到 55ms，吞吐几乎没动。多花两张卡，买了个寂寞？

**图解：TP=2 时每层要多做一次 AllReduce**

```text
一张卡算整个矩阵：Y = X · W                （没有通信）

TP=2：W 按列切成 W0、W1
  卡 0：Y0 = X · W0       卡 1：Y1 = X · W1
        └──────── AllReduce（把 Y0、Y1 加起来）────────┘
  → 每层多一次"跨卡求和"；28 层就是 28 次（注意力 + MLP 各一次，共约 56 次）

关键：计算被切成两半，但通信量不会跟着"减半"，反而随卡数增长
```

**图解：TP 从 2→4，为什么边际收益会掉**

```text
设单层：计算时间 T_comp、通信时间 T_comm
通信占比 = T_comm ÷ (T_comp + T_comm)

TP=1：T_comp 1.00  T_comm 0.00  → 占比  0%     ← 基线
TP=2：T_comp 0.50  T_comm 0.20  → 占比 29%     ← 计算省一半，通信开始显形
TP=4：T_comp 0.25  T_comm 0.40  → 占比 62%     ← 通信量随卡数涨，占比跳升
TP=8：T_comp 0.13  T_comm 0.80  → 占比 86%     ← 几乎在等通信，加卡没意义

（以上为示意比例，用于说明趋势；真实值随 hidden_size、batch、NVLink/PCIe 变化）
```

**三步推导**：
1. **为什么每层要 AllReduce**：TP 把矩阵按列切开后，每张卡只算出"部分和"，必须跨卡相加才是完整结果——这是 TP 的固有成本；
2. **为什么通信量随卡数涨**：每层的 AllReduce 数据量与 hidden_size × batch 成正比，卡数越多、ring 上要搬的份数越多，通信开销不会随计算一起减半；
3. **为什么 TP=8 常常不比 TP=4 快**：TPOT ≈ 计算时间 + 通信时间；计算按卡数缩小，通信却变大，两者相加后边际收益骤降，这就是"加卡不加批"被误判的根源。

**代入小王场景**：

```text
hidden ≈ 3584、batch = 16、FP16：
单次 AllReduce 数据 ≈ 3584 × 16 × 2B ≈ 112 KiB
28 层 × 2 次 ≈ 56 次 → 每步约 6.1 MiB 跨卡搬数据
NVLink ≈ 900 GB/s → 纯搬运 ≈ 6.8 μs/步（很小，但计算也小的时候占比就上来了）
结论：TP=2 值得；TP=4 要看带宽与 batch，不能凭"多两张卡"拍脑袋。
```

**代码解读：`capacity.py` 怎么把 TP 的账算进卡数**（显存约束同样适用于 TP 切分）

```python
# ① 参数设计：gpu_gib 是"单卡可用显存"，TP 后每卡权重 = weights_gib / TP
ap.add_argument("--gpu_gib", type=float, default=21.0, help="单卡可用显存")
ap.add_argument("--weights_gib", type=float, default=14.0)

# ② 核心逻辑：显存约束 = 总需求 ÷ 单卡可用 → 向上取整得到"卡/副本"
cards_mem = math.ceil(mem / a.gpu_gib)   # mem = 权重 + KV + 开销

# ③ 输出判断：cards_mem 是"最少几张卡放得下"，不是"加几张卡更快"
print(f"显存约束 → {cards_mem} 卡/副本；输出需求 {out_need:.0f} tok/s → {replicas} 副本")
```

**真实样例输出**（示意，口径：TP=1/2/4 对比为课内压测示意值，趋势与公式一致；不是线上实测）：

```text
# 同一 batch=16、同一模型、同一张 A10，只改 TP
TP=1  单步 TPOT ≈ 90ms   吞吐 ≈ 145 tok/s   显存 单卡 21GiB 爆
TP=2  单步 TPOT ≈ 60ms   吞吐 ≈ 285 tok/s   ← 6.3 采用的方案
TP=4  单步 TPOT ≈ 55ms   吞吐 ≈ 300 tok/s   ← 多花 2 卡，收益只有 ~5%
```

**调优注意事项**：
- ⚠️ **TP 只解决"装不下 / 单请求慢"，不自动解决"吞吐"**：吞吐要靠 batch 与副本；TP=4 后单请求快 5%，但两张卡被锁在一个实例里，反而少了横向扩展的弹性；
- ⚠️ **跨节点 TP 必查拓扑**：`nvidia-smi topo -m` 看 NVLink/PCIe，`NCCL_DEBUG=INFO` 看实际走 `P2P` 还是 `SHM`；掉到 PCIe 档，TP=2 可能比单卡还慢；
- ⚠️ **gpu-memory-utilization 0.85 不是越高越好**：多卡时每卡都要留余量，0.90→0.95 会把抗波动余量吃光，抢占更容易；
- ✅ **对比实验固定 batch，单变量**：TP=1/2/4 各跑一遍，记录 TPOT、吞吐、NCCL 路径，结论才可归因。

#### 3.4.3 (9) PP 深入：bubble 与 1F1B 调度｜技术点 (9)

**小王的麻烦**：TP=4 收益太小，小王听说"PP 能把层切开、省显存"，就试了 PP=2。结果显存是省了，可每个 token 的输出都慢了一截，像排队过收费站。为什么？

**图解：PP 是流水线，启动和排空时有空转（气泡）**

```text
PP=2，把 28 层切成两段，micro-batch 依次流过：
时间 →
卡0（前 14 层）: [m1][m2][m3][m4]
卡1（后 14 层）:     [m1][m2][m3][m4]
                      ↑ 卡1 等卡0 传完 m1 才能开工 = 启动气泡
                                ↑ 卡0 全做完后卡1 还在跑 = 排空气泡
气泡比例 = (p−1) / (m+p−1)
  p=2, m=4 → 1/5 = 20%
  p=2, m=8 → 1/9 ≈ 11%
  p=4, m=8 → 3/11 ≈ 27%    ← 段数越多、micro-batch 越少，气泡越大
```

**图解：训练用 1F1B 摊平气泡，推理只有前向**

```text
训练（有前向 + 后向）：
  1F1B = One Forward One Backward：每段做一次前向、紧接着做一次后向，
  把前向和后向交错排，让 GPU 一直有活干 → 气泡被摊平（Megatron 提出）

推理（只有前向）：
  没有后向可以交错，气泡主要来自"启动 + 排空"；
  但每段之间的 P2P 延迟会叠加进每个 token 的 TPOT——
  在线推理的 PP 代价不在气泡，而在"每个 token 都要过一遍流水线"。
```

**三步推导**：
1. **为什么有气泡**：流水线启动时，后面的段在等前面的段；排空时，前面的段已经没活、后面的段还在跑——两头都有空转；
2. **为什么 micro-batch 越多气泡越小**：m 越大，启动/排空占总时长的比例越小，公式 `(p−1)/(m+p−1)` 直接体现；
3. **为什么在线推理优先 TP**：PP 的 P2P 延迟是"每 token 都付一次"，直接抬高 TPOT；TP 的 AllReduce 在机内、延迟低，所以先 TP、后 PP。

**代入小王场景**：

```text
7B 模型单卡放得下 → 根本不需要 PP；PP 只会让 TPOT 变差。
什么时候才用 PP：模型大到单机 TP 也放不下（例如 70B+ 跨机），
  此时 p=4、m=16 → bubble = 3/19 ≈ 16%，可接受；
  并且要接受"每 token 多一跳 P2P"的固定延迟。
```

**代码解读：为什么 `llm-serve.yaml` 里只有 TP、没有 PP 参数**（真实脚本，没有的参数本身就是结论）

```yaml
# 这份 Deployment 只声明了 tensor-parallel-size=2，没有 pipeline-parallel-size
args: ["--model", "Qwen/Qwen2.5-7B-Instruct", "--tensor-parallel-size", "2",
       "--max-model-len", "8192", "--gpu-memory-utilization", "0.85"]
# 解读：7B 在 A10 上 TP=2 已放得下，推理侧加 PP 只会把 P2P 延迟叠进 TPOT；
#       真要 PP，才加 --pipeline-parallel-size，并重新压 TPOT 与 bubble。
```

**真实样例输出**（示意，口径：气泡比例为公式计算值，输入 p、m 为假设参数）：

```text
bubble = (p−1)/(m+p−1)
p=2, m=4   → 20.0%
p=2, m=8   → 11.1%
p=4, m=8   → 27.3%
p=4, m=16  → 15.8%

结论：推理侧 m 通常不大（在线并发受限），p 一大气泡就压不住；
      所以 PP 留给"单机放不下"的超大模型，不拿来抠 TPOT。
```

**调优注意事项**：
- ⚠️ **把训练的 1F1B 直接套到推理 = 错**：推理没有后向，1F1B 的"前后向交错"用不上；推理的 PP 优化点是减段数、加 micro-batch、缩短 P2P；
- ⚠️ **PP 的延迟是"每 token 都付"**：不是一次性启动成本；对话越长，累计延迟越明显；
- ⚠️ **段数 p 不是越大越好**：p 大省显存，但气泡和 P2P 都涨，在线服务的 TPOT 会先崩；
- ✅ **先问"单卡/单机 TP 够不够"**：够就别上 PP；不够再算 bubble，把 p 和 m 代进公式给数字。

#### 3.4.4 (10) EP 深入：MoE 的 All-to-All｜技术点 (10)

**小王的麻烦**：公司想上一个 MoE 模型（稀疏激活、总参数量大但每 token 只走一小部分专家）。小王听说"EP 能省显存"，就按稠密模型的经验切了卡。结果一压测，卡之间疯狂传数据，TPOT 飙到 200ms。专家并行到底特殊在哪？

**图解：MoE 的 token 要先"按专家重新分发"**

```text
稠密模型：每个 token 走同一套权重 → 卡之间只需 TP 的 AllReduce

MoE 模型：每个 token 被路由到 top-k 个专家（比如 top-2）
  卡0: 专家1,2   卡1: 专家3,4   卡2: 专家5,6   卡3: 专家7,8

  一个 batch 的 token 进来：
    token A → 专家 1、5     token B → 专家 3、7
    token C → 专家 2、6     token D → 专家 4、8
        │
        ├─ Dispatch：把 token 按目标专家发到对应卡   ← All-to-All
        ├─ 各卡本地算自己的专家
        └─ Combine：把结果按原路收回               ← 又一次 All-to-All
```

**图解：EP 越大，显存越省、通信越贵**

```text
EP=1（不切）：每卡装全部专家 → 显存最费，通信 0
EP=2：每卡一半专家 → 显存省一半，All-to-All ×2
EP=4：每卡 1/4 专家 → 显存再省，All-to-All 规模 ×2（要跨更多卡）
       ↑ 省下的显存，是用"每个 token 多跳几次网络"换来的
```

**三步推导**：
1. **为什么 MoE 要 All-to-All**：token 属于哪个专家是动态决定的，必须先把 token 送到专家所在的卡，算完再收回来——这是 EP 独有的两次全交换；
2. **为什么通信量随规模涨**：All-to-All 的数据量 ∝ token 数 × 每个 token 路由到的专家数；EP 越大，参与交换的卡越多、单次交换的规模越大；
3. **为什么在线 MoE 要限并发**：batch 越大，All-to-All 的数据量越大，TPOT 越容易爆；限制并发（或限制 batch）是控制 All-to-All 规模最直接的手段。

**代入小王场景**：

```text
假设 batch=32、hidden=3584、FP16、top-2 路由：
单次 Dispatch 数据 ≈ 32 token × 2 专家 × 3584 × 2B ≈ 448 KiB
Dispatch + Combine 两轮 ≈ 0.9 MiB/步（还要乘上网络跳数）
对比 TP 的 6.1 MiB/步——单看量级不大，但 All-to-All 的延迟对拓扑更敏感，
跨机、跨交换机时会被放大，这就是"MoE 在线上更难调"的原因。
```

**代码解读：`capacity.py` 的参数化设计让 MoE 也能进同一套账**

```python
# ① 参数设计：模型结构被抽象成三个数——
#    weights_gib（EP 切分后的单卡权重）、kv_gib_per_tok（单卡 KV）、gpu_gib（单卡可用）
ap.add_argument("--weights_gib", type=float, default=14.0)
ap.add_argument("--kv_gib_per_tok", type=float, default=56 / 1024 / 1024)
ap.add_argument("--gpu_gib", type=float, default=21.0)

# ② 核心逻辑：MoE 不需要改公式，只要把"EP 切分后每卡实际权重"填进 weights_gib
kv = c * (a.in_tokens + a.out_tokens) * a.kv_gib_per_tok
mem = a.weights_gib + kv + a.overhead_gib
cards_mem = math.ceil(mem / a.gpu_gib)

# ③ 输出判断：EP 省的是"权重账"，省不了 All-to-All 的延迟账——
#    脚本只算显存，通信代价要另外压测，别把"算得下"当"跑得快"
```

**真实样例输出**（示意，口径：All-to-All 数据量为按公式的估算，拓扑延迟随环境变化）：

```text
MoE 显存账（EP=4，总权重 40 GiB）：每卡权重 ≈ 10 GiB
  KV 5.7 + 权重 10 + 开销 1.5 = 17.2 GiB < 21 GiB → 显存放得下 ✅
通信账（batch=32, top-2, hidden=3584）：
  Dispatch ≈ 448 KiB + Combine ≈ 448 KiB = 0.9 MiB/步
  跨机 All-to-All 延迟可比同机高 5~10 倍 → TPOT 从 60ms 抬到 200ms（示意）
结论：EP 解决"放得下"，不解决"跑得快"；在线 MoE 必须限并发控 All-to-All。
```

**调优注意事项**：
- ⚠️ **EP 只给 MoE**：稠密模型没有专家，EP 参数填了也不生效；别把 TP 的经验硬套到 EP；
- ⚠️ **All-to-All 对拓扑极敏感**：跨机、跨交换机时延迟会被放大；`NCCL_DEBUG=INFO` 看路径，能同机就别跨机；
- ⚠️ **batch 是 MoE 的隐形杀手**：batch 翻倍，All-to-All 数据量也翻倍；在线服务要用限流（3.6）把 batch 控在可控范围；
- ✅ **先用 capacity.py 算"放得下"，再压测算"跑得快"**：两本账分开算，报告里各占一行。


---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task parallel
```

计算教学切分与通信下界，列出拓扑、带宽和利用率假设。

应留证据：world size、切分对象、字节与通信假设。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
估算不含所有协议、重叠与不均衡代价，不能当实测加速比。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

昇腾多卡补HCCL与实际拓扑证据。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p2-inference-system?unit=standard-p2-project)；[查看实训与环境要求](/courses/p2-inference-system/practice)。

<!-- commercial-depth:start -->
## 本章实战：把 TP、PP、EP 的代价分别算一遍

“八张卡比两张卡快”不是架构结论。TP 拆张量并引入层内通信，PP 拆阶段并出现流水气泡，EP 按专家路由产生不同的数据交换与负载不均。你需要先指出模型如何分、数据在哪里流，再选择最小验证。

本章执行三种明确假设下的算术模型，不执行多卡或 HCCL。图上的层内集合通信、阶段间激活传输、专家 dispatch/combine 必须分开，不能用一条“多卡通信”箭头代替。

| 路径 | 本章可算的部分 | 未覆盖的关键因素 |
| --- | --- | --- |
| TP 的集合通信 | 声明 payload 的理想 ring AllReduce 字节下界 | 实际算子、拓扑、重叠、链路竞争 |
| PP 的填充/排空 | 等时阶段、简单流水的利用率 m/(m+n-1) | 阶段不均、具体训练/推理调度、激活内存 |
| EP 的路由交换 | 声明 remote fraction 下 dispatch+combine 总量 | 热专家、每链路拥塞、路由分布与容量限制 |

```bash
python run_chapter.py --case baseline --out parallel-baseline
python run_chapter.py --case fault --out parallel-fault
python run_chapter.py --case transfer --out parallel-transfer
```

基线两 rank、集合通信 payload=128MiB，理想链路 16GiB/s，本例 AllReduce 下界为 0.0078125 秒，不是实际端到端耗时。故障组四阶段却只有一个 microbatch，理想利用率 1/4，气泡 3/4。迁移组 1024 token、hidden=4096、每值2字节、75%远端路由，dispatch+combine 声明总量为12MiB。

三组数字属于不同模型，不能放在同一坐标轴上宣布谁最快。先用它们识别缺口：容量不足、通信主导、气泡严重还是路由不均，再安排真实实验。

```answer
加卡改变容量、计算切分与通信，不保证线性提速。PP 小 microbatch 数会让阶段闲置，EP 总字节少也可能因热点链路而慢。反证可以来自 profiler：实际关键路径在 CPU/存储，而不是图中假设的通信，此时应回到证据重新排序优化优先级。
```

独立任务：固定模型与业务目标，分别写一个选择 TP、PP、EP 的必要条件和拒绝条件；为真实昇腾环境列卡间拓扑、HCCL、并行组、峰值内存与质量核对项。提交算式、单位、三组原始结果和一个未被本章模型覆盖的瓶颈。

来源：[Megatron-LM 论文](https://arxiv.org/abs/1909.08053)、[GPipe 论文](https://arxiv.org/abs/1811.06965)、[PyTorch 分布式概览](https://docs.pytorch.org/tutorials/beginner/dist_overview.html)。
<!-- commercial-depth:end -->
