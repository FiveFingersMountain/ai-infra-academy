# 步骤⑦ 上平台 + 看成本：K8s GPU 调度 + 监控、容量与成本（墙 7：平台追问全崩、成本口径乱）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-u3-step-07"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"u3","task":"portfolio"}
```

> 本节目标：生成证据索引，主动删除一个必要产物，检查门禁能否发现，再修复并解释。

```mermaid
flowchart LR
 N0["原始产物"]
 N1["证据索引"]
 N2["失败复盘"]
 N3["答辩"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：项目证据必须可定位且不混淆数据来源，评分不代表就业能力认证。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.7 步骤⑦ 上平台 + 看成本：K8s GPU 调度 + 监控、容量与成本（墙 7：平台追问全崩、成本口径乱）｜技术点 (7)(8)

**小王的麻烦**：最后一轮模拟面试，面试官连环问："GPU 资源怎么声明？探针为什么配两个？HPA 为什么不用 CPU？冷启动算不算 SLO？每百万 token 多少钱？拐点在哪？"小王全崩。前六步讲的是"让单服务更快更省"，这两步讲的是"让服务在平台上活得稳、成本算得清"。

#### 3.7.1 技术点 (7)：K8s GPU 调度——声明、探针与弹性

**图解：从"代码能跑"到"平台可调度"，中间隔四件事**

```text
Device Plugin：把 GPU 设备变成 K8s 可调度的资源（nvidia.com/gpu）
      ↓
资源声明：requests 决定能不能被调度；limits 是运行时上限
          GPU 一般二者相等（整卡占用，不超卖）
      ↓
探针：readiness（就绪才接流量）≠ liveness（活着才不重启）
      ↓
弹性：HPA 用队列深度/TPOT，不用 CPU——推理瓶颈在显存与算力，不在 CPU
```

**图解：探针配错的时间线（灰度 5xx 的标准事故）**

```text
新版本上线 → 镜像在拉、权重在加载（冷启动 1~2 分钟）
没配 readiness：Service 立即把流量打进新 Pod → 请求全 502
配了 readiness：就绪检查通过才接流量 → 零 5xx
配了 liveness：卡死时自动重启 → 不把故障留在线上
冷启动要算进 SLO：就绪前的时间，是扩容的"不可服务时间"
```

**三步推导**：
1. **为什么 requests = limits**：推理服务按整卡规划，GPU 不超卖；只写 limits 不写 requests，调度器不知道这台节点够不够显存，可能把 Pod 塞进装不下的机器；
2. **为什么 HPA 不看 CPU**：GPU 推理的瓶颈在显存/KV/算力，CPU 指标和真实负载错位——队列深度（`vllm_num_requests_waiting`）直接反映排队；
3. **为什么冷启动算 SLO**：扩容触发到新 Pod 就绪，中间有模型加载时间；HPA 反应快但"就绪"慢，扩了也白扩（除非提前预热/预留）。

**代码解读：`infer.yaml` 逐段拆**（本章最完整的真实脚本）

```yaml
# ① 资源声明：GPU 必须显式要，不写 = 永远调度不上
resources:
  limits: {nvidia.com/gpu: "1", memory: "24Gi"}
  requests: {nvidia.com/gpu: "1", memory: "24Gi"}   # GPU 二者相等

# ② 双探针：readiness 决定"接不接流量"，liveness 决定"要不要重启"
readinessProbe: {httpGet: {path: /v1/models, port: 8000}, initialDelaySeconds: 60, periodSeconds: 10}
livenessProbe:  {httpGet: {path: /health, port: 8000}, initialDelaySeconds: 120, periodSeconds: 20}

# ③ HPA：扩缩容看队列深度，不是 CPU——target 4 = 平均排队 4 个请求就扩
metrics:
  - type: Pods
    pods:
      metric: {name: vllm_num_requests_waiting}   # 队列深度，不是 CPU
      target: {type: AverageValue, averageValue: "4"}
```

**真实样例输出**（示意，标注口径——部署后观测命令来自 `snippet_04.sh`）：

```bash
# snippet_04.sh：上线前必跑三连（真实脚本，命令本身可直接用）
curl -s http://127.0.0.1:8000/v1/models | python -m json.tool   # 服务活着
curl -s http://127.0.0.1:8000/metrics | grep -E "num_requests|preempt|gpu_cache"  # 队列/抢占/KV
nvidia-smi --query-gpu=memory.used,utilization.gpu --format=csv -l 1              # 显存与 SM
# 输出形状示意（数字以你部署环境为准）：
# vllm:num_requests_waiting 3     ← HPA 的扩缩容依据
# vllm:num_preemptions_total 0    ← 有抢占 = TPOT 不算数
# gpu_cache_usage_perc 0.82       ← KV 池吃紧程度
```

> 口径标注：命令为真实脚本 `snippet_04.sh` 原文；后面的指标数值是示意（不同环境不同数字），但"看哪几个指标"是口径本身。

**调优注意事项（实战踩坑）**：
- ⚠️ **只写 limits 不写 requests**：调度器无法决策，Pod 可能被塞进显存不够的节点 → OOM；
- ⚠️ **readiness 与 liveness 共用同一路径**：liveness 挂了会重启，而 readiness 挂了只是不接流量——探针口径混用会"频繁重启"；
- ⚠️ **HPA 用 CPU 指标扩推理服务**：推理瓶颈在显存与算力，CPU 与真实负载错位——扩容要么不触发要么乱触发；
- ⚠️ **冷启动不算进 SLO**：扩了 10 个副本，5 分钟内都在加载模型，请求照样排队——预热/预留是扩容的一部分；
- ✅ **灰度期间先查 `kubectl describe pod` 的 events**：5xx 排查路径 = readiness → 冷启动 → events（u3 5.6 排障表）。

#### 3.7.2 技术点 (8)：监控、容量与成本——五类指标、SLO 拐点、每百万 token 成本

**图解：五类指标 = 一张"体检单"，五格都要有数**

```text
① GPU 利用率      nvidia-smi / DCGM → 算力有没有打满
② 显存            gpu_cache_usage_perc → KV 池吃紧程度
③ 队列长度        vllm_num_requests_waiting → 排队（HPA 依据）
④ TTFT           P50/P95 → 首字承诺
⑤ 错误率          ok=0 的比例 → 有分母的

缺任何一格，容量与成本都算不实
```

**图解：SLO 拐点 = 单实例的实际承载上限**

```text
P95 TTFT
1300ms ┤                          ● 64
       │                       ●
 460ms ┤                 ● 32
 275ms ┤           ● 8
 235ms ┤     ● 1
       └──┬────┬────┬────┬──────
          1    8   32   64   并发
       ← 拐点：32→64 之间 P95 陡升 → 单实例实际承载 ≈ 32~64 之间
       容量建议：把并发压在拐点左侧，留余量
```

**三步推导（成本公式）**：
1. **为什么 ×1e6**：token 按"百万"为单位报价，先把单位对齐；
2. **为什么含利用率与失败重试**：卡买了不用 = 闲置浪费；请求失败了重试 = 白烧卡时——只算"分配"不算"使用"是常见错（u3 5.6 排障表）；
3. **代入算例**（示意，标注口径）：卡小时单价 **¥15/小时**（演示假设，不是报价）、单卡有效吞吐 500 tok/s、利用率 80%、无重试：

```text
讲义公式：每百万 token 成本 =（卡小时单价 × 卡数）÷（有效吞吐 × 利用率）× 1e6
先把吞吐换算成"每小时产出"（单位对齐）：
  1 小时产出 = 500 tok/s × 3600s × 0.8（利用率）= 1,440,000 token
  每百万 token 成本 = 15 元 ÷ 1.44 ≈ ¥10.4 / 百万 token（示意）
加失败重试：有效产出再打折，成本按比例上升
```

**代码解读：监控取数看 `snippet_04.sh`，拐点判断看 `results.csv`，成本教训看 `snippet_03.txt`**

```bash
# ① 参数设计：一行命令挑出五类指标里的②③④⑤（显存/队列/抢占）
curl -s http://127.0.0.1:8000/metrics | grep -E "num_requests|preempt|gpu_cache"
```

```text
# ② 核心逻辑：results.csv（样例数据）演示的就是拐点判读
并发 1→8→32 P95 平缓（235→275→460ms），32→64 陡升（460→1300ms）
→ 拐点在 32~64 之间 → 容量建议"压在拐点左侧"
```

```markdown
# ③ 输出判断：snippet_03.txt 的故障演练 #03 超时级联，是成本口径的活教材
- 根因：超时预算没预留排队时间；客户端未限制并发
- 修复：超时分层设置（网关 > 客户端 > 下游），加连接池上限
- 教训：排队时间不预留 → 错误率 12% → 重试再烧一轮卡时
```

**真实样例输出**（真实脚本运行——拐点判读的依据数据）：

```bash
$ uv run python summarize.py results.csv
并发   1  错误率  0.0%  TTFT P50/P95 220/235ms  TPOT P50/P95 45.0/48.0ms
并发   8  错误率  0.0%  TTFT P50/P95 260/275ms  TPOT P50/P95 52.0/55.0ms
并发  32  错误率  0.0%  TTFT P50/P95 420/460ms  TPOT P50/P95 78.0/85.0ms
并发  64  错误率  0.0%  TTFT P50/P95 1100/1300ms  TPOT P50/P95 220.0/260.0ms
结论写法：先指拐点，再说瓶颈在 Prefill 还是 Decode，最后给容量建议
```

> 口径标注：summarize.py 输出为真实脚本运行（样例 CSV）；成本算例为示意，卡小时单价 ¥15/小时 是演示假设不是报价，你的单价与利用率必须用自己环境的真实数。合规：本课不承诺任何性能提升或成本节省幅度。

**调优注意事项（实战踩坑）**：
- ⚠️ **只算"分配"不算"使用"**：按租了 10 张卡算成本，实际只用 3 张的算力 → 成本虚高；要用 DCGM 利用率积分算"使用"；
- ⚠️ **成本不含闲置与失败重试**：请求失败重试 = 白烧卡时；超时级联（`snippet_03.txt`）就是"排队不预留 → 错误率 12% → 重试烧钱"的完整案例；
- ⚠️ **均价掩盖一切**：报"每百万 token 成本 ¥10"不说明并发档、利用率、是否含重试——和基线一样，成本也要条件齐全；
- ✅ **拐点就是容量建议**：`summarize.py` 的"结论写法"三句 = 先指拐点 → 再说瓶颈在 Prefill 还是 Decode → 最后给容量建议；
- ✅ **五类指标先齐再谈优化**：少一格，就有一个"快"是假的。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task portfolio
```

生成证据索引，主动删除一个必要产物，检查门禁能否发现，再修复并解释。

应留证据：文件清单、哈希、门禁、局限与答辩。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
哈希一致不是内容真实；还需要同伴复现与口头追问。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

在另一环境复现作品并记录人工帮助。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/u3-employment-camp?unit=standard-u3-project)；[查看实训与环境要求](/courses/u3-employment-camp/practice)。

<!-- commercial-depth:start -->
## 独立交付实训：平台答辩要把容量、资源时间与业务价值连起来

租户 A 分配1卡10秒，B分配2卡20秒，已分配资源时间为50卡秒。这不是50秒墙钟，也不是设备实际忙碌50秒，更不是费用50元。若 B 缺少持续时间，报告只能给已知部分并标为不完整；不得把缺失时长补成0来美化成本。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线累计50设备秒；故障暴露时长缺失；迁移缩紧B配额，B任务被拒绝，已分配时间仅10。此时更低的资源时间不意味着方案更优，因为完成的业务变少。price 保持空值，直到给出价格单位、计费周期、空闲成本、预留资源与折扣规则。

### 从平台信号走到可交付报告

画出用户请求→网关准入→租户配额→任务放置→模型服务→结果与证据的链路。业务指标报告合格任务数与延迟；平台指标报告分配/等待/拒绝、节点碎片、实际设备状态；成本按同一时间窗归集。配额控制不等于安全隔离，资源已分配不等于算子正在执行，设备利用率不等于有效业务吞吐。

独立任务：构造“减少资源却导致更多拒绝”的候选方案，写一份拒绝上线意见；再提出一个有验证计划的改进，例如分桶准入或布局优化。提交包含原始任务记录、统一单位、缺失数据表、环境清单及一页三分钟答辩稿。对追问先给证据，再给局限，最后给下一步区分实验。真实昇腾验收由适配配置提供设备资源键与观测器，课程中的业务分母和判定合同保持稳定。

参考：[Kubernetes Resource Quotas](https://kubernetes.io/docs/concepts/policy/resource-quotas/)，[Google SRE：容量与负载](https://sre.google/sre-book/handling-overload/)。
<!-- commercial-depth:end -->
