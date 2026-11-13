# 卡 5 · ITL / TPOT：后续 token 速度

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-fieldguide-step-05"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"fieldguide","task":"tpot"}
```

> 本节目标：改变同一输出的分块方式，确认token依据不变；检查单事件边界。

```mermaid
flowchart LR
 N0["首文本"]
 N1["末文本"]
 N2["usage"]
 N3["平均估计"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：平均TPOT不是逐token ITL分布，SSE块数不是token数。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

### 卡 5 · ITL / TPOT：后续 token 速度

**① 一句话定义**：这是"出字速度"的两个口径：ITL（inter-token latency，相邻两个输出 token 的间隔）和 TPOT（time per output token，每个输出 token 的平均时间）。它们衡量 Decode 阶段（生命周期 ⑤）每走一步快不快。

**② 关键数字/口径**：

- 与 TTFT 并列，是"相同负载比较"的四个维度之一（出处：导读自检——"需要用相同负载比较 TTFT、ITL/TPOT、吞吐和错误率"）；
- 对应生命周期第 ⑤ 步 Decode（出处：卡 1 七位置；ITL/TPOT 的具体计算公式以你使用框架的官方文档为准）；
- 示意数字（教学算例，非真实测量）：ITL/TPOT 变慢的常见来源——每轮 token 工作量调大（卡 3）、单轮里混进了长 Prefill、资源竞争；具体毫秒数以你自己的测量为准。

**③ 一张小图**：

```text
Decode 阶段（生命周期 ⑤）：一轮出一个 token

token1 ──间隔── token2 ──间隔── token3
              ↑ ITL/TPOT 在这一段量

输出"一个字一个字地挤"        → 看本卡（卡 5）
输出"很久才开始、一开始就正常" → 看卡 4（TTFT）
```

**④ 常见错误**：

- ⚠️ 把"开始慢"和"输出慢"混为一谈——开始慢是 TTFT（卡 4），输出慢才是 ITL/TPOT（本卡）；
- ⚠️ 只测平均值不看分布——同一批请求里，个别请求被长 Prefill 拖慢，平均值会掩盖掉；导读自检口径：要同时看四个维度；
- ⚠️ 调大每轮 token 工作量后只高兴"排队少了"，不回头量 ITL/TPOT 是否变慢（回看卡 3 的小图）。

**⑤ 相关卡片**：卡 3（每轮工作量影响单步速度）、卡 4（TTFT 分工）、卡 1（Decode 环节）、卡 10（瓶颈转移到本卡）。

**⑥ 适用版本/边界**：ITL 与 TPOT 的具体定义和计算公式各框架口径略有差异；以你使用版本的官方文档为准。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task tpot
```

改变同一输出的分块方式，确认token依据不变；检查单事件边界。

应留证据：usage、事件数、首末时刻。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
多token只有一个文本事件时平均TPOT不定义，不能当0ms。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

新模型reasoning token要重新核对语义。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/ai-infra-fieldguide?unit=standard-fieldguide-project)；[查看实训与环境要求](/courses/ai-infra-fieldguide/practice)。

<!-- commercial-depth:start -->
## 独立交付实训：ITL、平均TPOT与文本块间隔分开报告

一帧 SSE 可以携带零个、一个或多个 token。客户端看到文本块，不自动看到逐 token 时间。若可靠 usage 报 N 个输出token，至少两个文本事件，首末文本时差为Δt，可给出平均TPOT估计 Δt/(N-1)，同时记录其假设；它不是逐token ITL 分布。reasoning token、工具输出和 usage 口径需按实际服务核对。

同一段6个token的输出，可以分成两块也可以分成三块。假设首末时间相同，TPOT估计相同，但块间隔均值不同。仅一个文本事件时无法从客户端重建生成跨度，不能将其报告成0毫秒TPOT。没有usage时保留未知，不能直接用字符数或块数冒充token数。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

本课使用真实回环SSE：基线多文本帧且usage完整；故障只一个文本帧；迁移多帧但没有usage。检查 text_events、completion_tokens、estimated_mean_tpot_s、per_token_itl_observed。最后一项应为false，明确表明我们没有逐token观测。

独立任务：保持文本及usage一致，只调整分块方式，比较哪些指标应稳定、哪些允许变化。参考答案必须指出网络合并、SDK缓冲与解析方式都可能改变文本事件时间；若业务关心屏幕刷新，应另报用户可见块间隔，而不是混作模型生成速度。新引擎接入先复核usage是否包含额外token类别，再决定哪些指标可比较。

参考：[WHATWG Server-sent events](https://html.spec.whatwg.org/multipage/server-sent-events.html)。
<!-- commercial-depth:end -->
