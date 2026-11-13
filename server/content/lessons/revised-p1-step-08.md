# 步骤⑧ 写报告：为什么框架快 + 一页公式链（把 12 个点连成一条线）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p1-step-08"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"p1","task":"report"}
```

> 本节目标：从样板真实采集或标注教学记录中选一组，提交采用、拒绝或补测。

```mermaid
flowchart LR
 N0["原始请求"]
 N1["统一窗口"]
 N2["质量时延成本"]
 N3["决定"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：成功输出速率、达标请求吞吐和单位有效成本是不同口径。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.8 步骤⑧ 写报告：为什么框架快 + 一页公式链（把 12 个点连成一条线）｜技术点 (10)(12)

**小王的麻烦**：面试官/老板问小王："同样的模型，为什么 vLLM 比原生 HF 快 2~3 倍？" 小王说"因为它是 vLLM"——自己都觉得没说服力。

**图解：框架的提速来自三层，不是魔法**

```text
原生 model.generate()：每步重新分配激活显存 + 逐个 kernel 启动 → 大量时间在"等"

vLLM / SGLang 三层：
① FlashAttention：attention 按块计算，避免 O(N²) 中间矩阵写回显存
   → 省显存 + 提高带宽利用率
② CUDAGraph：把 Decode 计算图离线捕获、在线重放
   → 每步 kernel 启动开销从 ~100μs 压到 ~20μs
③ 引擎级调度：迭代级组批 + 显存池化 + 前缀缓存
   → GPU 永远在算、而不是在等

差的不是模型权重，是这三层有没有做全。
```

**图解：把全章公式串成一条链（技术点 (12)）**

```text
显存账（3.1）：   KV 池可用量 ÷（每 token KV × 平均上下文）= 理论并发上限
调度账（3.3）：   并发上限 ÷ 服务时长（≈ TTFT + 输出 × TPOT）= 不排队最大 QPS
SLO 账：          显存不够 → 并发掉 → 排队 → TTFT/TPOT 全涨
```

**代码解读：`bench.py` 一个函数拿全 TTFT / TPOT / E2E**（写报告的数据来源）

```python
async def one(client, base, model, sem, out):
    async with sem:
        t0 = time.perf_counter()
        first, n = None, 0
        async with client.stream("POST", f"{base}/v1/chat/completions", json={
            "model": model, "stream": True, "temperature": 0, "max_tokens": 256,
            "messages": [{"role": "user", "content": PROMPT}],
        }) as r:
            ...
        end = time.perf_counter()
        ttft = (first or end) - t0
        tpot = (end - first) / max(n - 1, 1) if first else 0.0
        out.append((ttft, tpot, end - t0, n))
```

**调优注意事项（也是报告的验收标准）**：
- ⚠️ **报告必须写"当时是否有抢占"**：`num_preemptions > 0` 时测到的 TPOT 不算数；
- ⚠️ **一次只动一个变量**，否则你不知道是哪一步让它变快的；
- ⚠️ **先证伪客户端与网络，再怀疑引擎**；
- ✅ **写自己测到的数，不是论文的数**——别人的提升区间是参考系，不是你的结论；
- ✅ 这条公式链就是 p2 容量规划的起点：**先算显存账，再谈吞吐，最后定卡数**。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task report
```

从样板真实采集或标注教学记录中选一组，提交采用、拒绝或补测。

应留证据：原始记录、失败、重复波动、一页决定。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
SHA只核对文件一致；计量、数据来源和实验公平需要独立审查。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

换业务目标先另立问题，不事后放宽旧门槛。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p1-inference-specialty?unit=standard-p1-project)；[查看实训与环境要求](/courses/p1-inference-specialty/practice)。

<!-- commercial-depth:start -->
## 本章实战：用一页决定，解释为什么拒绝更高的吞吐

负责人只问一句“这个改动要不要保留”。你需要把同一条件、真实口径、质量、失败和成本连回原始请求，而不是把参数名与性能图堆在一起。本章的最终产物是一页采用/拒绝/补测决定，任何关键数字都应能回查。

本章实际汇总显式构造的请求记录，不是 NPU 压测结果。延迟使用教学秒数，质量标签是教学标注。真实服务的数据采集沿用已确认的可信压测样板；换数据来源时必须在报告中重新标明。

### 先约定达标，而不是先挑一个好看的数

基线四次尝试中三条成功且满足 0.5 秒和质量要求，另一条超时；观察窗口 2 秒，Goodput=3/2=1.5 次达标请求/秒。候选四条都返回，但两条超时延、一条质量失败，只有一条达标，Goodput=0.5。HTTP 完成率提高，没有抵消质量与用户等待的退化。

```bash
python run_chapter.py --case baseline --out decision-baseline
python run_chapter.py --case fault --out decision-fault
python run_chapter.py --case transfer --out decision-transfer
```

迁移组使用相同候选记录，却把允许时延改为 1.5 秒，Goodput 又变成 1.5。它说明阈值会改变判定，不说明候选被优化了。若业务契约确实变化，应建立新方案比较，不能悄悄改门槛后继续沿用原结论。

核对 all_attempts、failures、latency_denominator、quality_and_latency_passed 和 goodput_requests_s。完成请求的 P95 不包括超时的具体时长时，必须同时报告失败；不能删除失败后把剩下的低 P95 当成全体体验。

### 一页决定的证据结构

| 段落 | 必须回答 |
| --- | --- |
| 问题与契约 | 谁的什么请求，要解决哪类等待或成本 |
| 改变与不变 | 只改了什么，哪些条件被实际核对 |
| 原始证据 | 输入、环境、全部请求与失败在哪里 |
| 收益与代价 | 分组时延、达标产出、质量及同窗口费用 |
| 决定与反证 | 采用/拒绝/补测，什么观察会推翻它 |
| 局限与下一步 | 没测到什么，最优先补哪一项 |

费用使用与产出相同的时间窗口。设备小时单价未知就写未知；真实资源占用、计费起止、闲置和有效任务不能混成一项“成本”。本章不预填厂商价格或客户收益。

```answer
按原契约应拒绝只改善完成率却降低 Goodput 的候选，或继续查清退化来源。迁移组改变的是验收规则，因此不能作为同门槛优化成功的证据。一个可推翻决定的观察是：重新核对发现质量标签错误，或两组并非同一工作量；应修订证据后重做比较，而不是保住原报告结论。
```

独立答辩：三分钟内只展示一张图和三个原始文件入口，回答最强证据、最弱假设、一个反证和下一项补测。验收者随机点一个数字，你应能回到输入与原始记录。没有真实设备数据时，报告明确是教学方法验证，不能冒充生产优化项目。

来源：[Google SRE SLO](https://sre.google/sre-book/service-level-objectives/)、[vLLM 指标口径](https://docs.vllm.ai/en/latest/design/metrics/)。
<!-- commercial-depth:end -->
