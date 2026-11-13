# 步骤⑥ 看得见：可观测三件套（墙 4：坏了不知道）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-u2-step-06"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"u2","task":"observe"}
```

> 本节目标：选一条失败请求，把响应、日志和配置关联到同一ID，解释缺失证据。

```mermaid
flowchart LR
 N0["请求ID"]
 N1["日志与指标"]
 N2["异常定位"]
 N3["证据关联"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：指标看分布，日志看事件，追踪看链路；不把一个平均值当成故障根因。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.6 步骤⑥ 看得见：可观测三件套（墙 4：坏了不知道）｜技术点 (6)

**小王的麻烦**：第二周，用户说「机器人变慢了」。小王被问住：慢多少？从什么时候开始？慢在哪一段？——一个都答不上来。他只能「重启试试」。**没有指标的优化都是猜**。

**图解：三件套各回答一个问题**

```text
问题：机器人变慢了
指标（QPS / P95 / 错误率 / 饱和度）→ 现在是不是慢了？P95 从 200ms 涨到 2s？
日志（结构化 JSON + trace_id）     → 到底发生了什么？哪条请求、哪个环节 5xx？
追踪（跨服务链路）                → 慢在哪一段？检索 300ms / 生成 1.7s
```

**图解：从「不知道」到「有证据」**

```text
先定义 SLI：2s 内返回且非 5xx 的请求占比
再设 SLO：  占比 ≥ 99.5%
每天允许违反 ≈ 24h × 60min × 0.5% ≈ 7.2 分钟
告警：超过预算 → 通知 → 查日志 / 追踪 → 定位到一段 → 回滚或修复
```

**三步推导**：

1. **为什么先定 SLI 再告警**：不定义「可用」是可测的指标，阈值就是拍脑袋，告警天天误报或从不触发；
2. **为什么三个信号要分开**：指标告诉你「变了」，日志告诉你「发生了什么」，追踪告诉你「慢在哪一段」——只有指标会绕圈；
3. **代入小王算例**：SLO 定成「2s 内返回且非 5xx 的请求 ≥ 99.5%」，每天允许违反约 7.2 分钟；P95 一超阈值，先看日志里哪条请求超时，再顺着 trace_id 找是哪一段拖的。

**代码解读：`labs/qa_service.py`（教学版「指标 + 日志」）**

```python
# labs/qa_service.py —— 真实脚本：一个计数器就是指标的最小模型
METRICS = Counter()                        # ① 参数设计：内存计数器，每请求先记账

if path.path == "/healthz":
    payload = {"ok": True, "version": "cpu-lab-v1", "mode": "deterministic-retrieval"}; status = 200
elif path.path == "/ask":
    ...
elif path.path == "/metrics":              # 指标端点：把计数器吐出来
    payload = dict(METRICS); status = 200

METRICS["requests_total"] += 1            # ② 核心逻辑：先记「请求量」（QPS 的分母）
METRICS[f"status_{status}"] += 1          #    再按状态码记 → 错误率 = status_5xx / requests_total
print(json.dumps({"path": path.path, "status": status,
                  "elapsed_ms": round((time.perf_counter() - started) * 1000, 3)}))
#   ↑ 结构化日志：一行 JSON，带路径 / 状态 / 耗时，可 grep、可接采集器
# ③ 输出判断：requests_total 涨但 status_500 也涨 → 错误率上升 → 看日志定位哪条请求；
#   教学版计数器不是 Prometheus 协议，生产要 /metrics 暴露文本格式给 Prometheus 抓
```

**真实样例输出**（真实实测，标注口径）：

```bash
# 真实实测：本机 Python 3.12 起 qa_service.py，访问 /healthz、/ask、/metrics 之后
$ curl -s http://127.0.0.1:8000/metrics
{"requests_total": 4, "status_200": 4}

# 真实实测：服务端结构化日志（逐行 JSON）
{"path": "/ask", "status": 200, "elapsed_ms": 2.664}
{"path": "/metrics", "status": 200, "elapsed_ms": 0.615}

# 示意：Grafana 4 面板（QPS / P95 延迟 / 错误率 / 饱和度）+ 1 条告警，课程 Lab5 验收标准
# 示意：告警示例 —— P95 延迟 > 2s 持续 5 分钟 → 触发通知
```

**调优注意事项（实战踩坑）**：

- ⚠️ **只配 CPU / 内存面板**：服务卡成什么样、哪个业务端点在坏，面板上一个都看不出来；
- ⚠️ **日志裸 `print`、无结构、无 trace_id**：出事时没法把一次请求的多个日志串起来；
- ⚠️ **告警阈值拍脑袋**：先用历史数据算 P95 分布，再定 SLI 与阈值；阈值定错 = 狼来了或真的来了没人知道；
- ✅ **先定 SLI 再定告警**；指标、日志、追踪三件套一起上；业务指标（请求量 / 延迟 / 错误率）优先于机器指标。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task observe
```

选一条失败请求，把响应、日志和配置关联到同一ID，解释缺失证据。

应留证据：request_id、窗口、状态与配置版本。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
不同窗口或不同租户的信号不能随意拼成因果链。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

换监控实现，保持字段语义并重验标签。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/u2-foundation-camp?unit=standard-u2-project)；[查看实训与环境要求](/courses/u2-foundation-camp/practice)。

<!-- commercial-depth:start -->
## 本章实战：三个监控面板，为什么还找不到失败请求？

用户 r2 说答案一直转圈。网关面板有成功量，检索服务利用率正常，模型服务也有 token 输出，但没人能指出 r2 经过了哪些阶段。本章的目标是把聚合指标、请求日志和链路轨迹重新关联到一个具体问题，并承认缺失的证据。

先修是 HTTP 请求 ID、服务边界与 JSON。实验读取明确标为教学构造的请求/阶段记录，真实执行关联与缺失检查；它没有伪装成生产 tracing 系统。目标环境中应再验证采集配置、采样、跨服务传播和时钟条件。

### 三种观测材料回答不同问题

| 材料 | 适合回答 | 常见误用 |
| --- | --- | --- |
| 指标 | 哪类问题在什么窗口变多 | 用聚合成功率证明某个请求成功 |
| 日志 | 某个阶段记录了什么事件 | 无请求 ID 的散乱文本被当成完整链路 |
| Trace / Span | 一次请求的阶段、父子关系和时间 | 把采样缺失的阶段解释为没有执行 |

流图的主链是 gateway → retrieval → generation。旁边日志汇聚和指标采集是支撑链，业务请求不应先同步穿过三个观测数据库才能被处理。图中的虚线缺失，意味着你可能无法解释结果，不必然意味着业务阶段没发生。

### 两条请求的完整性算例

教学输入有 r1、r2 两条请求，每条应出现三个阶段，共六条阶段记录。若 r2 的 generation 记录缺失，程序应报告 r2 缺 generation、incomplete=1；它不能自动决定是模型没运行、日志丢失还是采样策略过滤。若再多出 r3 的日志，但请求清单里没有 r3，应单独报告 orphan_ids，而不是把它拼到 r2。

请求 ID 相同只建立关联线索，不证明因果。不同租户、重试尝试与父子任务还要有合适的身份字段；把所有重试都写成同一个 span 会隐藏尝试次数。时间戳来自不同主机时，也不能不校时就直接相减计算单阶段时长。

### 运行与检查

```bash
python run_chapter.py --case baseline --out trace-baseline
python run_chapter.py --case fault --out trace-fault
python run_chapter.py --case transfer --out trace-transfer
```

先预测每组的 incomplete 与 orphan_ids。运行后，逐条检查 requests 内的 stages 和 missing。故障组不能因为“剩下五条日志都正常”就判为整体正常；迁移组也不能因为有孤立记录就把两条原请求误判为失败。

### 从观察到下一项检查

面对缺失阶段，至少列出两种解释：阶段未执行；阶段已执行但观测丢失。区分它们可以检查上游发出的调用记录、下游接收计数、采样/导出错误和同一时间窗口的服务日志。先确认记录来源和采集范围，再讨论模型或网络瓶颈。

为真实 RAG 服务设计最小字段集：request_id、tenant、attempt、stage、status、开始/结束或持续时间、检索来源 ID、所用模型版本。不要记录真实密钥；用户原文和检索内容需要按实际隐私要求脱敏或摘要化。大量打印全文既可能泄漏资料，也可能制造新的性能负担。

```answer
缺一条 span 说明证据不完整，不能直接断言模型没有运行。孤立 ID 说明请求清单与日志范围不一致，也可能是采集窗口不同。正确报告保留这些不确定性，并给出能区分假设的下一项检查。只有把来源、窗口、身份和采样边界对齐，才能把“各面板都正常”升级为对这条请求的解释。
```

### 独立验收

设计一个包含两次重试的请求，分别记录业务请求 ID 与 attempt ID；故意删除一个阶段并加入一条过期窗口的日志。让同伴在不看答案的情况下指出两个缺口，并说明哪些结论暂时不能下。提交原输入、关联结果、字段定义与下一项检查，不以监控截图数量评分。

原始依据：[OpenTelemetry 信号](https://opentelemetry.io/docs/concepts/signals/)、[Trace 上下文传播](https://opentelemetry.io/docs/concepts/context-propagation/)、[Google SRE 黄金信号](https://sre.google/sre-book/monitoring-distributed-systems/)。
<!-- commercial-depth:end -->
