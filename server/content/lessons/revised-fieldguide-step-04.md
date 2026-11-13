# 卡 4 · TTFT：首 token 时间

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-fieldguide-step-04"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"fieldguide","task":"ttft"}
```

> 本节目标：用首文本、末文本、结束时刻算例计算TTFT，并处理空输出。

```mermaid
flowchart LR
 N0["请求开始"]
 N1["首个非空文本"]
 N2["差值"]
 N3["异常检查"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：本课TTFT是客户端首文本延迟，不当作纯Prefill或GPU时间。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

### 卡 4 · TTFT：首 token 时间

**① 一句话定义**：TTFT（Time To First Token，首 token 时间）＝从请求发出到收到第一个 token 的等待时间。它由"排队 + Prefill"两段组成——对应你最直接的感受：按下去之后等了多久才开始出字。

**② 关键数字/口径**：

- TTFT、ITL/TPOT、吞吐、错误率，是导读"学习自检"明确要求"用相同负载比较"的四个维度（出处：导读自检）；
- TTFT 的两段组成：排队（生命周期 ②）＋ Prefill（生命周期 ④）——排队在 Prefill 之前（出处：导读第 1 步的七位置顺序；具体测法含不含排队，以你使用框架的官方文档为准）；
- 示意数字（教学算例，非真实测量）：同样的请求从 10 并发升到 50 并发，TTFT 变长的常见原因是"排队段"变长——示意，实际以你自己控制变量的实验为准（出处：导读第 4 步要求保留并发等条件写实验计划）。

**③ 一张小图**：

```text
TTFT = 排队时间 + Prefill 时间

首 token 慢 ── 拆成两段查：
  排队慢？      → 队列/调度/名额（卡 8、卡 2）
  Prefill 慢？  → 输入长、KV 分配卡住（卡 1 ③④、卡 6）

拆完才知道该动哪个环节，而不是调一个参数碰运气
```

**④ 常见错误**：

- ⚠️ 首 token 慢就只盯"TTFT 这一个数"，不拆排队与 Prefill 两段——两段的解法完全不同；
- ⚠️ 只改一个参数就断言"首 token 会变快"——导读第 4 步：要保留输入长度、输出长度、并发、版本、硬件和质量条件做对比实验；
- ⚠️ 拿不同负载下测的 TTFT 直接比——导读自检口径：需要用相同负载比较。

**⑤ 相关卡片**：卡 1（生命周期 ②④）、卡 2（名额）、卡 7（"并发变大首 token 慢"的入口卡）、卡 8（排队）。

**⑥ 适用版本/边界**：TTFT 的测法（服务端还是客户端计时、含不含排队）各框架口径略有差异；以你使用版本的官方文档为准。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task ttft
```

用首文本、末文本、结束时刻算例计算TTFT，并处理空输出。

应留证据：时刻、事件、单位与未知状态。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
空输出为未知，不填0；角色或usage-only帧不当首文本。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

经过网关后重新核对缓冲与透传。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/ai-infra-fieldguide?unit=standard-fieldguide-project)；[查看实训与环境要求](/courses/ai-infra-fieldguide/practice)。

<!-- commercial-depth:start -->
## 独立交付实训：真正接收一条流，并找准首文本

TTFT 在本课定义为客户端发起请求到收到第一个非空 content 的时间。角色帧、心跳、usage-only 帧都不算首文本。它包含客户端、传输、排队与服务端计算的综合影响，不等于设备 prefill 时间。本地课包启动真实回环 HTTP SSE 服务并由客户端逐行解析，验证计量代码，服务内容由教学帧生成，没有模型推理。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线先发角色再发两个文本帧；故障只发角色与 usage，返回 empty_output=true、ttft_s=null；迁移先发 usage-only 帧再发文本，仍以真实文本时刻计首输出。真实本机时延不设置固定合格线，因为操作系统调度会变化；验收检查事件解释、完成标志和未知状态。

### 常见错误与答案

从调用开始到函数最终返回测到的是端到端时间；从HTTP响应头到首文本省略了部分等待；把空字符串记为首token会低估延迟。代理缓冲可能将多帧一起交给客户端，看似“首输出慢、随后很快”，需要同时核对直连与经网关的时间线，不能立即断言模型计算慢。

独立任务：给收集器增加 request_id 和服务端版本字段，将原始事件与派生指标分文件保存。接入昇腾服务时只替换 endpoint、鉴权和模型名配置，先运行本地边界测试，再运行真实模型探针。提交一条正常流、一条空输出和一条usage前置流，逐条解释首文本判定，不能只提交一张平均延迟截图。

参考：[WHATWG Server-sent events](https://html.spec.whatwg.org/multipage/server-sent-events.html)。
<!-- commercial-depth:end -->
