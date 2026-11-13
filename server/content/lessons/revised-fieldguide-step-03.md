# 卡 3 · max-num-batched-tokens：管"每轮调度搬多少 token 活"的上限

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-fieldguide-step-03"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"fieldguide","task":"budget"}
```

> 本节目标：比较长短请求的教学预算轨迹，指出哪类请求受到等待影响。

```mermaid
flowchart LR
 N0["排队工作"]
 N1["每轮预算"]
 N2["计算竞争"]
 N3["等待"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：max_num_batched_tokens与在途序列数量控制不同维度。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

### 卡 3 · max-num-batched-tokens：管"每轮调度搬多少 token 活"的上限

**① 一句话定义**：max-num-batched-tokens 约束"每一轮调度，所有请求加起来的 token 工作量上限"——它管"一次搬多少活"，不管"多少人"（那是卡 2）。

**② 关键数字/口径**：

- 定义出处：导读第 3 步——"后者约束调度轮次中的 token 工作量"；
- 与 max-num-seqs **不是同一个维度**（出处：导读第 3 步原话）；
- 提高预算 ≠ 所有请求延迟都降——导读"学习自检"原话：预算会影响每轮工作量与批处理机会；长 Prefill、资源竞争、实际调度策略以及工作负载可能改变首 token 和后续 token 延迟，不能用单一参数直接推断固定收益。

**③ 一张小图**：

```text
每一轮调度，系统会同时问两个问题：
① 多少人？  → max-num-seqs（卡 2）     管"并发序列数量"
② 多少活？  → max-num-batched-tokens（本卡）管"这一轮所有请求加起来的 token 数"

┌─ 一轮调度 ──────────────────────────────────┐
│ 请求A 输入 2000 token                         │
│ 请求B 输入 800 token，还要生成 200 个          │
│ 请求C 输入 500 token                         │
│ 加起来的 token 数 ≤ max-num-batched-tokens   │
│ 才允许一起进批                                 │
└──────────────────────────────────────────────┘

调大它 → 每轮搬的活更多 → 排队的人少一些（卡 8）
       但同时单轮算得更久 → ITL/TPOT 可能变慢（卡 5）
```

**④ 常见错误**：

- ⚠️ 以为调大它就一定更快——导读自检：不能用单一参数直接推断固定收益，还要看长 Prefill、资源竞争、实际调度策略和工作负载；
- ⚠️ 把它和 max-num-seqs 混着乱调——先分别确认是"名额不够"（卡 2）还是"每轮工作量不够"（本卡），一次只动一个；
- ⚠️ 调完只看"首 token"或只看"吞吐"——导读自检口径：要用相同负载同时比较 TTFT、ITL/TPOT、吞吐和错误率。

**⑤ 相关卡片**：卡 2（人数维度）、卡 5（ITL/TPOT 会受影响）、卡 8（排队与调度轮次）、卡 10（改参数后瓶颈转移到哪）。

**⑥ 适用版本/边界**：参数名与默认值因框架而异；以你使用版本的官方文档为准。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task budget
```

比较长短请求的教学预算轨迹，指出哪类请求受到等待影响。

应留证据：工作量、轮次、等待与待测项。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
预算增大可能改变短请求等待，应结合业务门槛验证。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

在实际版本上核对参数默认值和生效日志。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/ai-infra-fieldguide?unit=standard-fieldguide-project)；[查看实训与环境要求](/courses/ai-infra-fieldguide/practice)。

<!-- commercial-depth:start -->
## 独立交付实训：每轮 token 预算如何改变请求之间的竞争

max-num-batched-tokens 约束调度迭代中的 token 工作量，与序列数量上限控制不同维度。一个长输入和多个短 decode 会争用预算；允许长 prefill 一次处理更多 token，可能减少该请求的轮数，却增加其他请求等待。实现还受 chunked prefill、优先级与模型支持限制，不能把参数名字当作完整算法。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

课包实际执行简化调度轨迹：每轮 decode 先计入预算，剩余量处理 prefill。预算分别4、64、16，检查第一轮 prefill 和短请求等待。固定 token 成本为教学假设，没有模拟设备并行、内核效率或实际注意力复杂度，因此结果只用于机制解释。

读结果时先核对每轮总 token 不超过预算，再看哪些请求被延后。若只用 prefill 预算不扣 decode，会得到与定义不符的“超额轮次”，这是需要主动检查的实现错误。真实引擎调度策略可能不同，应从对应版本源码、文档与 trace 验证。

独立任务：画出前五轮每类 token 的占用，再加入一个新的短请求。提前写出你预期的收益、损失与停止条件，最后用输出反驳或支持预测。迁移到昇腾时只更新环境组和引擎参数映射，保留请求集、到达时间与评价规则。验收不能以总耗时减少替代短请求的分组等待与失败统计。

参考：[vLLM 优化与调优](https://docs.vllm.ai/en/latest/configuration/optimization/)。
<!-- commercial-depth:end -->
