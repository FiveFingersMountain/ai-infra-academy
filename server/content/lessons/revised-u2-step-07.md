# 步骤⑦ 验质量 + 稳服务：RAG 评测口径与服务可靠性（墙 4）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-u2-step-07"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"u2","task":"reliability"}
```

> 本节目标：比较有上限与无上限的教学重试轨迹，计算一次业务请求的总尝试数。

```mermaid
flowchart LR
 N0["请求预算"]
 N1["超时"]
 N2["有限重试"]
 N3["失败保留"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：重试会放大负载；幂等、总时限和失败分类应先于重试次数。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.7 步骤⑦ 验质量 + 稳服务：RAG 评测口径与服务可靠性（墙 4）｜技术点 (7)(8)

#### 3.7.1 技术点 (7) RAG 评测口径：把「感觉不错」变成证据

**小王的麻烦**：老板问「机器人答得怎么样？」小王说「感觉还不错，大部分都能答」。老板不信。小王决定用 hit@k 评测，跑完发现是 **0%**——他第一反应是脚本坏了，准备改代码。

**图解：拒答混淆矩阵四格（哪一格最危险）**

```text
                应该答              不该答
拒了        该答却拒了 ✗          不该答且拒了 ✓（正确拒答）
答了        该答且答对 ✓          不该答却答了 ✗✗ 最危险（把幻觉当答案）
```

**图解：hit@k 与 MRR 各惩罚什么**

```text
检索结果 [x, a, z]，正确答案 a：
  hit@1 = 0   hit@2 = 1   hit@3 = 1     ← 前 k 条里有没有正确答案
  MRR：a 排在第 2 位 → 1/2 = 0.5         ← 第一个正确结果的排位倒数，惩罚「排得太靠后」
```

**三步推导**：

1. **为什么 hit@k 的分母只算「该答」**：不该答的查询本来就没有正确答案，放进分母会稀释检索质量分，还掩盖拒答能力；
2. **为什么还要 MRR**：hit@k 只看「有没有」，MRR 看「排第几」——正确文档排到第 5 位和第 1 位，体验差很多；
3. **代入实测算例**（labs 样本）：q1 检索 `[x,a,z]`，a 在第 2 位 → hit=1、RR=0.5；q2 检索 `[c,x]`，c 在第 1 位 → hit=1、RR=1.0；所以 hit@3=(1+1)/2=**1.0**、MRR=(0.5+1)/2=**0.75**；不该答的 q3 单独进混淆矩阵，不占检索分母。

**代码解读：`labs/rag_eval.py`（完整口径）+ `scripts/rag_eval.py`（口径反例）**

```python
# labs/rag_eval.py —— 完整口径，真实脚本，离线可跑，不调模型 API
SAMPLE = [
    {"id": "q1", "relevant": ["a", "b"], "retrieved": ["x", "a", "z"], "answerable": True,  "refused": False},
    {"id": "q2", "relevant": ["c"],      "retrieved": ["c", "x"],      "answerable": True,  "refused": True},
    {"id": "q3", "relevant": [],         "retrieved": ["x"],           "answerable": False, "refused": True},
]
# ① 参数设计：每条样本五件事——id / 正确答案(relevant) / 检索结果(retrieved) / 该不该答(answerable) / 拒没拒(refused)
#   用文档 id 对齐，不用「文档标题字符串」硬比

confusion = {"answerable_answered": 0, "answerable_refused": 0,
             "unanswerable_answered": 0, "unanswerable_refused": 0}
# ② 核心逻辑：
#   每行先归入混淆矩阵一格（该答/不该答 × 答了/拒了）
#   relevant 非空才计算 hit / recall / MRR；不该答的查询不进检索分母
top = retrieved[:k]
found = len(relevant.intersection(top))
hit = int(found > 0)                                  # hit@k：前 k 里有 = 1
rank = next((i for i, doc in enumerate(top, 1) if doc in relevant), None)
rr = 1 / rank if rank else 0                          # MRR：第一个正确结果的排位倒数
# ③ 输出判断：retrieval_denominator 才是 hit@k / MRR 的分母；
#   refusal_confusion 四格单独看，「不该答却答了」最危险

# 反例 scripts/rag_eval.py：用文档「标题字符串」做精确匹配
#   expected = {"年假 5 天起"}，top[0] = "政策：年假 5 天起" → 不相等 → 命中 0
#   这不是 bug，是口径问题：命中判定必须先用文档 id 对齐标签
```

**真实样例输出**（真实实测，标注口径）：

```bash
# 真实实测（Python 3.12 运行 labs/rag_eval.py）
$ python rag_eval.py
{
  "k": 3,
  "queries": 3,
  "retrieval_denominator": 2,        # ← 分母：只有 2 条「该答」
  "hit_at_k": 1.0,
  "recall_at_k": 0.75,
  "mrr_at_k": 0.75,
  "refusal_confusion": {
    "answerable_answered": 1,        # 该答且答对 ✓
    "answerable_refused": 1,         # 该答却拒了 ✗（样本故意留的失败例）
    "unanswerable_answered": 0,      # 不该答却答了 ✗✗（最危险，这里为 0）
    "unanswerable_refused": 1        # 不该答且拒了 ✓
  }
}

# 真实实测（Python 3.12 运行 scripts/rag_eval.py 简化版）——口径不对，如实报 0%
$ python rag_eval.py
Hit@1 = 0%   MRR = 0.00   正确拒答 = 0/3
# 原因：它用「文档标题字符串」精确匹配，标签「年假 5 天起」≠ 文档「政策：年假 5 天起」
# 这正是评测第一个要统一的东西：命中判定的口径
```

**调优注意事项（实战踩坑）**：

- ⚠️ **把「不该答」的查询塞进 hit@k 分母**：数字被稀释，且掩盖拒答能力——分母只算「该答」；
- ⚠️ **标签用字符串硬比**：上面真实复现的 0% 就是结果，改用文档 id 对齐；
- ⚠️ **只看检索分数不看拒答**：「不该答却答了」是客服场景最危险的错误，必须单独统计；
- ⚠️ **引用不回指原文**：答案里的引用必须能指回检索结果中的段落，否则是装饰品；
- ✅ **≥20 条冻结 qrel + hit@k / MRR / 拒答混淆矩阵三件套 + 引用可回指**，这是课程 Lab7 与验收表的统一口径。

---

#### 3.7.2 技术点 (8) 服务可靠性：超时、重试、限流与幂等

**小王的麻烦**：机器人偶尔卡 30 秒才回。小王把模型调用超时设成 60 秒，用户反而等得更久；限流按「请求数」算，一个超长问题就把服务打满；用户连点两次「提交」，结果重复生成、重复扣费。

**图解：时间预算要逐层递减**

```text
用户 ← 客户端（2s）← 网关（2s）← 服务（3s）← 模型调用（3s）
每一层超时只留自己那一段，加起来 ≤ 端到端预算
最坏：模型 3s 超时 + 退避 1s + 再试 3s = 7s（压进 10s 预算内）
```

**图解：按请求数限流 vs 按 token 预算限流 + 幂等**

```text
按请求数限流：1 个 8000-token 长请求 = 1 次配额 → 服务被它一个人打穿
按 token 预算：每租户 100k token / 分钟 → 长请求也吃配额，公平

幂等：请求带 id=req-123 → 下游按 id 去重
      用户连点两次同一个请求，只生成一次、只扣一次费
```

**三步推导**：

1. **为什么超时要递减**：每层重试的时间会叠加进端到端；每层都要留自己的预算，又不能超过总预算；
2. **为什么重试要退避 + 抖动、只对幂等操作**：所有客户端同时重试 = 雪崩；非幂等操作重试 = 重复下单、重复写库；
3. **代入小王算例**：模型调用超时 3s、重试 1 次退避 1s → 最坏 3+1+3=7s；按 token 限流时，一个 8000-token 长请求约等于 1000 条 8-token 短请求的预算。

**代码解读：`labs/rl_pipeline.py`（有界队列 = 限流与背压）+ `cost.py`（重试不是免费的）**

```python
# labs/rl_pipeline.py —— 有界队列的确定性模拟，真实脚本
def simulate(ticks=20, capacity=4, produce_every=1, learn_every=3, max_staleness=1):
    queue = deque(); version = 0; ...
    for tick in range(ticks):
        if tick % produce_every == 0:
            if len(queue) < capacity: queue.append(...)   # ① 参数设计：capacity = 队列上限 = 限流水位
            else: backpressured += 1                      #    满员 → 背压 +1 → 上游必须减速
        if tick % learn_every == 0 and queue:
            sample = queue.popleft()
            staleness = version - sample["policy_version"]
            if staleness > max_staleness: dropped += 1    # ② 核心逻辑：太旧的请求直接丢弃
            else: accepted += 1; version += 1             #    （过期重试的幂等语义：旧版本不再生效）
    # ③ 输出判断：backpressured > 0 → 生产端限流减速；
    #   stale_dropped > 0 → 消费端跟不上，要么扩容，要么调整丢弃策略

# 超时 / 重试预算（设计口径）：
#   下游超时 3s + 重试 1 次退避 1s → 最坏 7s，算进端到端 SLO
# cost.py 的口径提醒：成本报告必须含「闲置与失败重试」——重试不是免费的
```

**真实样例输出**（真实实测，标注口径）：

```bash
# 真实实测（Python 3.12 运行 labs/rl_pipeline.py --ticks 20 --capacity 4 --learn-every 3）
$ python rl_pipeline.py --ticks 20 --capacity 4 --learn-every 3
{
  "accepted": 5,
  "stale_dropped": 2,          # 2 条样本因为太旧被丢弃
  "producer_backpressure": 9,  # 20 个 tick 里 9 次被背压 → 生产端必须限流
  "pending": 4                 # 队列满
}

# 真实实测（scripts/cost.py）：失败重试会进成本
$ python cost.py
每千次问答成本 ≈ 20.0 元
按平均 5 QPS 24h 跑，月成本 ≈ 259,200 元
口径：单价要写清来源；成本报告必须含闲置与失败重试，才算完整
```

**调优注意事项（实战踩坑）**：

- ⚠️ **超时设成「永远等」**：一个卡住的下游能把全部请求拖死；每一段都要有超时；
- ⚠️ **重试无退避、无抖动**：请求集体重试 = 雪崩；只对幂等操作重试，且退避 + 抖动；
- ⚠️ **按请求数限流**：长请求和短请求耗能差很多，按 token 预算才公平；
- ⚠️ **没有幂等键**：重复提交会重复生成、重复扣费；请求带 id，下游按 id 去重；
- ✅ **时间预算逐层递减 + 重试退避抖动 + 按 token 限流 + 幂等 id**，四件套一起落地。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task reliability
```

比较有上限与无上限的教学重试轨迹，计算一次业务请求的总尝试数。

应留证据：总预算、每次尝试、最终状态。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
单次超时不代表整个请求预算；保留最终失败和中间尝试。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

接真实下游前先做过载与幂等验证。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/u2-foundation-camp?unit=standard-u2-project)；[查看实训与环境要求](/courses/u2-foundation-camp/practice)。

<!-- commercial-depth:start -->
## 本章实战：一次失败，为什么会变成更多失败？

模型服务偶发超时，调用方增加重试；网关也重试，下游 SDK 同样重试。一次用户问题可能触发多倍实际调用，把已经拥塞的服务继续压满。本章要把业务请求、物理尝试、时间预算和质量门禁分开记录，给出能执行的失败策略。

先修是 HTTP 失败分类、请求 ID 与基本 SLO。实验使用公开的教学时间预算执行有限策略模型；它不是实际网络压测。当前包可以另外运行本机 HTTP 503/429 响应，但模型中的毫秒数字是显式假设，不能被引用为设备实测。

### 重试必须同时回答四个问题

| 问题 | 需要明确的契约 |
| --- | --- |
| 什么错误可以重试 | 临时错误、超载、参数错误和鉴权错误分别处理 |
| 最多尝试多少次 | 写明是否包含第一次，逐层策略不能暗中相乘 |
| 最晚什么时候停止 | 单次超时与端到端 deadline 一起检查 |
| 重复执行是否可接受 | 对写操作考虑幂等键、去重和最终状态核对 |

退避与抖动能减少同步重试，但不能创造无限资源。熔断、限流、降级和队列上限解决的是不同问题，不应只把所有开关都打开就宣布可靠。对模型服务，降级到缓存或另一个模型还要满足业务质量和权限边界。

### 计算一份真实有边界的预算

教学条件是一次尝试耗费 40ms，第二次之前退避 10ms，最大两次且总 deadline 为 100ms。第一次失败、第二次成功时，总预算消耗 40+10+40=90ms，允许完成。若 deadline 变成 70ms，第二次需要的 50ms 已放不下，应在第一次后停止。

两层各“最多三次”可能把一次业务请求扩展为最多九次下游尝试；如果第三层也重复，放大还会继续。报告必须保留业务请求分母与实际尝试分母，不能把重试后最后一次成功当成前面没有失败。

### 三组实验

```bash
python run_chapter.py --case baseline --out retry-baseline
python run_chapter.py --case fault --out retry-fault
python run_chapter.py --case transfer --out retry-transfer
```

基线的 attempt_count 应为 2，elapsed_ms 为 90。故障组的 deadline 只允许一次尝试；迁移组第一条是 unauthorized，即使后续教学列表放了 ok，也不能盲目消耗下一次尝试。

先预测，再检查 attempts 逐项轨迹与最终 status。checks_passed 只代表边界行为符合这组教学规则；“故障组正确停止”同样可以通过规则检查，不表示业务请求成功。学生报告必须同时写规则验证结果与业务结果。

### 与 RAG 质量验收连接

HTTP 200 不是回答正确；重试获得一个无依据答案也不应算达标请求。质量验收至少包括可回答题、材料缺失题和无权限题。对检索遗漏、生成不支持引用、越权与系统失败分别分类，否则同一个“准确率”无法指出该修哪一层。

把真实服务接入时，保留每次尝试的状态、错误类型、开始/结束、模型或后端身份、缓存/降级标记与质量结果。若使用已有 P1 计量工具，继续遵守首文本、usage 和失败口径；不能把流式事件数直接当 token。

```answer
基线能在预算内完成第二次尝试；70ms 故障组应停止并保留失败；鉴权错误组应先修复权限而不是反复调用。反证之一是操作不幂等：同样的重试策略对只读问答可接受，对创建工单或扣费可能产生重复副作用。可靠策略必须放回具体业务契约检查，不能从本章模型推出所有请求都该重试两次。
```

### 独立迁移与验收

选择一个真实或自拟的只读接口与一个有副作用的工具调用，分别写可重试错误、尝试上限、deadline、幂等要求和降级边界。故意设计一次“时间仍够，但不应重试”的反例。提交三组原始结果、自己的策略表和一项会推翻采用决定的观察。

原始依据：[Google SRE 级联故障](https://sre.google/sre-book/addressing-cascading-failures/)、[Google SRE 过载处理](https://sre.google/sre-book/handling-overload/)、[AWS 重试、退避与抖动](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)。
<!-- commercial-depth:end -->
