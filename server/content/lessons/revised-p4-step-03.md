# 步骤③ 算通信：3D 并行与通信量估算（墙 3：并行后通信慢）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p4-step-03"}
```

<!-- commercial-depth:end -->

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
# ① 参数设计：tokens_per_s / params / peak_tflops 三个入参——先查卡型峰值，再填自己的吞吐
ap.add_argument("--tokens_per_s", type=float, required=True)
ap.add_argument("--params", type=float, required=True, help="参数量（十亿）")
ap.add_argument("--peak_tflops", type=float, default=312, help="单卡峰值 TFLOPS（按卡型查）")

# ② 核心逻辑：训练每 token 约 6×参数量 FLOPs（前向 2 + 反向 4）
achieved = 6 * a.params * 1e9 * a.tokens_per_s   # 实际算力
mfu = achieved / (a.peak_tflops * 1e12)          # 利用率 = 实际 ÷ 峰值

# ③ 输出判断：MFU 低先查数据 IO、通信与 batch，不要先怪框架（四看顺序，见 3.5）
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

# 课程基线参考（A100 口径，讲义 5.4 一致）：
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

<!-- commercial-depth:start -->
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
<!-- commercial-depth:end -->
