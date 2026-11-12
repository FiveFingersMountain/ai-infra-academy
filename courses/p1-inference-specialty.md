# p1 · vLLM / SGLang 推理优化专题（4 周）

> 适用版本：vLLM 0.11.x / SGLang 0.5.x / PyTorch 2.8 / CUDA 12.4
> 课程编号：p1 ｜ 总学时：28h ｜ 班型：专题班 ≤40 ｜ 价格带：¥2,980~3,980
> 前置：Python + Linux + 单卡 GPU 使用经验 + 基础 Transformer 概念
> 上游文档：`CURRICULUM.md` 第 3、4、6、7 节

---

## 1. 课程定位

**一句话**：4 周把“服务能跑起来”变成“知道为什么慢、怎么变快、快了多少、代价是什么”。

市面上的推理课大多停在“装好 vLLM、调通接口”。但在真实工作里，决定一个人是否值钱的，是下面四个问题：

1. 这个服务的瓶颈在 Prefill 还是 Decode？
2. 加一张卡、换一个量化、开一个缓存，分别能带来多少收益？
3. 收益的代价是什么，什么场景下会反噬？
4. 每百万 token 到底花多少钱？

本课不追求“把框架源码讲一遍”，而是用 4 周建立一套**可复用的优化方法论**：先有基线，再做单变量实验，最后把结论写成能给别人看的报告。

**在整棵树里的位置**：L2-A 方向的单点专题，p2 的强制前置，也是 u4 Track A 的能力来源之一。课程结束交付一份“吞吐—延迟—成本”三维优化报告。

---

## 2. 适合与不适合

### 适合

- 在职后端、算法、运维，正在或即将负责模型服务部署；
- 用过 vLLM / SGLang / TGI 中的至少一个，但调参靠试、压测靠感觉；
- 需要在一个月内交出一份能说服老板或面试官的优化报告；
- 每周能投入 7 小时（直播 2.5h + 实验 4.5h），连续 4 周。

### 不适合

- 没在 Linux 上跑过 GPU 任务的人 → 先补 L0/L1，或上 u2；
- 想学 CUDA kernel 开发、算子融合、手写 attention 的人 → 本课不教；
- 想学模型训练、微调、RLHF 的人 → 本课不教；
- 想学 K8s 平台建设、多租户调度的人 → 本课不教，去看 p3；
- 只想拿一份模板报告、不愿意自己跑数据的人 → 报告评审过不了。

**明确不教**：CUDA kernel 开发、模型训练与微调、K8s 平台建设。这三项各有专门课程，本课只在必要处做概念衔接。

---

## 3. 前置与入学测评

**硬性前置**：能写 Python 脚本、会用 Linux 命令行、在单卡 GPU 上跑过至少一个模型、知道 Attention 与 KV Cache 的基本概念。

**入学测评（20 分钟，在线，10 题）**

| 模块 | 题量 | 考察点 | 低于阈值怎么办 |
|---|---|---|---|
| Python | 3 | 异步、HTTP 请求、异常处理 | 补 `asyncio` 与 `httpx` 基础 |
| Linux / GPU | 3 | `nvidia-smi`、进程、显存、日志 | 补 L0 命令行与 GPU 常识 |
| Transformer | 2 | Attention、Prefill/Decode、KV Cache | 看先导录播（1.5h） |
| 推理指标 | 2 | TTFT、TPOT、吞吐、P95 | 入班后第一周补 |

- 8 题及以上：直接入班；6~7 题：入班 + 先导材料必做；低于 6 题：建议先上 u2 或 p2 的基础模块。
- 测评不是选拔，只用于分班与补课，不构成任何结果承诺。

**环境**：课程提供云 GPU（A10 / L20，24G），每人每周 8 小时，单卡；镜像预置 vLLM / SGLang 与压测依赖，不自行升级 CUDA 相关包。统一使用 7B 级模型 + 量化。

---

## 4. 可验证目标

结课时，学员必须能独立完成以下动作：

1. 画出一次请求的完整生命周期，标出排队、Prefill、Decode、流式返回的耗时；
2. 解释 PagedAttention、Continuous Batching、Prefix Cache 各自解决什么问题，以及引入什么开销；
3. 用公式估算 KV Cache 显存，给定并发与长度判断是否会 OOM；
4. 独立完成量化选型：至少 3 种方案，含吞吐、显存、精度掉点与适用结论；
5. 判断投机解码在当前负载下是否值得，给出接受率与加速比；
6. 用 OpenAI 兼容接口写压测脚本，统计 TTFT、TPOT、P95 与吞吐；
7. 算出每百万 token 成本，并给出至少 2 条降本建议及其代价；
8. 写出一份含基线、实验、结论、局限的优化报告，并能讲 15 分钟。

---

## 5. 模块大纲

| 周 | 主题 | 关键内容 | 实验 | 产出 |
|---|---|---|---|---|
| W1 | 推理机制与 vLLM/SGLang 架构 | Prefill/Decode、KV Cache、PagedAttention、调度器、Prefix Cache、请求生命周期 | Lab1：请求生命周期观测 | 时序图 + 基线数据 |
| W2 | 批处理、KV Cache 与显存账 | Continuous Batching、chunked prefill、`max_num_seqs`、`gpu_memory_utilization`、显存构成与碎片 | Lab2：并发—显存—延迟曲线 | 显存账本 + 调参记录 |
| W3 | 量化与投机解码 | INT8/FP8/AWQ/GPTQ、校准与精度评测、draft model / ngram、接受率与收益衰减 | Lab3：量化对比 + 投机实验 | 选型表 + 加速结论 |
| W4 | 压测、成本核算与优化报告 | 压测设计、TTFT/TPOT/P95、SLO 拐点、每百万 token 成本、报告写作 | Lab4：完整压测与报告 | 三维优化报告 |

**每周节奏**：1 次直播（2.5h，机制 + 演示 + 数据解读）+ 1 次答疑（1h）+ 实验 3.5~4.5h，合计约 7h；4 周共 28h。实验当周提交，逾期 3 天内按 80% 计分。

---

## 6. 实验与结业项目

### 6.1 四个实验（必做）

| 实验 | 任务 | 验收标准 | 常见坑 |
|---|---|---|---|
| Lab1 | 起 7B 服务，记录一次请求的排队、Prefill、Decode 与流式返回耗时 | 有时序图；TTFT 与 TPOT 分开统计；基线可复现 | 把总延迟当 TTFT；不固定输入长度；不记录 warmup |
| Lab2 | 算 KV 显存账，跑并发 1/8/32 三档，调 `gpu_memory_utilization` | 账本与实测误差 < 15%；能解释 OOM 或余量来源；曲线有拐点 | 漏乘 2（K/V）；把框架预分配当模型权重；只测一档并发 |
| Lab3 | FP16/AWQ/GPTQ/FP8 至少 3 组，加一组投机解码 | 同 prompt 集、同并发；含吞吐、显存、精度掉点、接受率与加速比 | 换 prompt 直接比；量化后不测精度；忽略 draft 成本 |
| Lab4 | 用给定骨架压测 4 档并发，完成成本核算与报告 | 报告含基线、变量、P95、成本公式、2 条降本建议与代价 | 客户端先成瓶颈；只报均值；成本不含闲置与失败请求 |

**统一约束**：全部实验使用 7B + 量化，单卡 24G；禁止跑 70B 全精度；GPU 配额 8h/周，超出需说明用途并排队。

### 6.2 优化手段决策表

> 收益为课程实验中的典型区间，实际随模型、卡型、输入输出长度与并发变化，报告里必须写自己测到的数。

| 优化手段 | 预期收益 | 代价 / 风险 | 适用场景 |
|---|---|---|---|
| Continuous Batching（提高并发批） | 吞吐 2~5 倍 | 尾延迟上升、KV 显存占用增加 | 高并发在线服务 |
| Chunked Prefill | 长 prompt 下 TTFT 更稳，Decode 不被长 Prefill 阻塞 | 峰值吞吐略降，调度更复杂 | 长短请求混跑 |
| Prefix Caching | 重复前缀场景 TTFT 降 30%~70% | 用显存换命中率，命中率低时几乎无收益 | 固定系统提示词、RAG、多轮对话 |
| AWQ / GPTQ 4bit | 显存降约 50%~65%，吞吐提升 | 精度掉点，部分模型或算子不支持 | 24G 单卡、显存受限 |
| FP8（W8A8） | 吞吐提升，精度损失通常小于 4bit | 需要 Ada/Hopper，校准与算子支持 | 新卡、显存与带宽受限 |
| 投机解码（draft / ngram） | Decode 加速 1.5~2.5 倍 | draft 成本、高并发下收益衰减 | 低并发、低延迟优先 |
| TP 多卡 | 单请求延迟下降，可跑更大模型 | 通信开销、成本上升、扩展非线性 | 单卡放不下或延迟不达标 |
| 降低 `max_model_len` | KV 显存下降，可支撑更高并发 | 长文本被截断，业务受限 | 短对话、摘要、分类 |
| 限制 `max_num_seqs` | 尾延迟更稳，P95 下降 | 吞吐下降，排队增加 | SLO 严格的在线服务 |
| 多实例 + 路由 | 可用性提升，故障可隔离 | 运维复杂，缓存命中率下降 | 生产多副本 |

### 6.3 压测脚本骨架（可直接套用）

```python
# bench.py —— 依赖：pip install httpx numpy
import argparse, asyncio, json, time
import httpx, numpy as np

PROMPT = "用三句话解释 KV Cache 的作用。"

async def one(client, base, model, sem, out):
    async with sem:
        t0 = time.perf_counter()
        first, n = None, 0
        async with client.stream("POST", f"{base}/v1/chat/completions", json={
            "model": model, "stream": True, "temperature": 0, "max_tokens": 256,
            "messages": [{"role": "user", "content": PROMPT}],
        }) as r:
            r.raise_for_status()
            async for line in r.aiter_lines():
                if not line.startswith("data: ") or line == "data: [DONE]":
                    continue
                delta = json.loads(line[6:])["choices"][0]["delta"]
                if delta.get("content"):
                    first = first or time.perf_counter()
                    n += 1
        end = time.perf_counter()
        ttft = (first or end) - t0
        tpot = (end - first) / max(n - 1, 1) if first else 0.0
        out.append((ttft, tpot, end - t0, n))

async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8000")
    ap.add_argument("--model", required=True)
    ap.add_argument("--concurrency", type=int, default=8)
    ap.add_argument("--requests", type=int, default=64)
    a = ap.parse_args()
    sem, out = asyncio.Semaphore(a.concurrency), []
    async with httpx.AsyncClient(timeout=300) as c:
        t0 = time.perf_counter()
        await asyncio.gather(*[one(c, a.url, a.model, sem, out) for _ in range(a.requests)])
        wall = time.perf_counter() - t0
    ttft, tpot, lat, tok = map(np.array, zip(*out))
    p95 = lambda x: float(np.percentile(x, 95))
    print(f"并发={a.concurrency} 请求={a.requests} 墙钟={wall:.1f}s")
    print(f"TTFT P50/P95 = {np.median(ttft)*1000:.0f}/{p95(ttft)*1000:.0f} ms")
    print(f"TPOT P50/P95 = {np.median(tpot)*1000:.1f}/{p95(tpot)*1000:.1f} ms")
    print(f"E2E P95 = {p95(lat):.2f}s 吞吐 = {tok.sum()/wall:.1f} tok/s")

if __name__ == "__main__":
    asyncio.run(main())
```

**使用说明**：先跑 30 秒 warmup 再采样；每个并发档至少 3 分钟或 64 个请求；脚本按 SSE delta 计数，与真实 token 数有 5% 左右误差，严谨场景改用响应末尾 `usage.completion_tokens`；客户端 CPU 或连接数不足时，先扩容压测机再下结论。

### 6.4 成本计算公式

设单卡每小时成本为 `C_h`（元/h），稳定期每小时产出 `T` 个 token，利用率为 `u`，则：

```text
成本 / 百万 token = C_h ÷ (T × u) × 1,000,000
```

示例：`C_h = 12 元/h`，`T = 2,400,000 token/h`，`u = 0.7`，则成本 ≈ `12 ÷ (2.4e6 × 0.7) × 1e6 ≈ ¥7.14/百万 token`。

若输入输出分开计价，用 `T_out` 单独算输出成本；若包含闲置与失败重试，把 `u` 换成“有效 token 时间占比”。报告中必须写清假设，否则数字没有意义。

### 6.5 结业项目

**题目**：给定一个业务负载（课程提供对话、摘要、RAG 三种流量模板，也可用脱敏的真实日志），完成一次端到端优化。

**必须包含**：基线（默认参数）；至少 3 项优化及单变量对比；TTFT/TPOT/P95/吞吐四类指标；SLO 拐点与推荐配置；每百万 token 成本；代价与不适用场景；一页结论摘要。

**提交形式**：Git 仓库 + README + 8 页以内报告 + 15 分钟录屏或现场评审。数据必须来自自己跑的实验，模板数据按 0 分计。

---

## 7. 考核与结业

| 项目 | 权重 | 评分要点 |
|---|---|---|
| 作业/实验（4 次） | 30% | 跑通、可复现、指标口径正确、有结论 |
| 结业项目 | 50% | 按 `CURRICULUM.md` 6.3 五项 rubric，各 10 分 |
| 报告评审 | 20% | 结构、数据、取舍、成本、表达与局限 |

- 及格线：65 分；缺勤超过总直播次数的 1/3 不予结业。
- 未通过：6 个月内可免费重读一次（仅一次）。
- 证书：结业证书，注明“非学历教育、非职业资格证书、不构成就业或薪资承诺”。

---

## 8. 交付物清单

**给学员**

- 4 周讲义（Markdown + PDF）与演示录屏
- 4 个实验手册、起始代码、压测脚本、报告模板
- 优化手段决策表、成本计算表、显存估算表
- 常见故障 FAQ（OOM、端口、流式断连、量化加载失败）
- 回放（12 个月）

**给讲师/助教**

- 讲师版讲义与时间分配、演示 checkpoint
- 实验参考答案、评分 rubric、优秀报告样例（脱敏）
- 学员环境问题库与每周高频问题清单
- 版本升级回归记录（vLLM / SGLang）

---

## 9. 首课 90 分钟逐段脚本

> 目标：让学员第一眼看到“默认配置”和“优化后”的差距，并建立“先基线、再变量、后结论”的习惯。

| 时间 | 环节 | 内容 | 讲师动作 |
|---|---|---|---|
| 0~5 | 开场 | 真实履历、课程边界、实验与报告要求 | 明确不教 CUDA、训练、K8s |
| 5~15 | 三个慢场景 | 首 token 很慢、并发一高就崩、账单超预期 | 让学员投票选最想解决的问题 |
| 15~30 | 请求生命周期 | 排队、Prefill、Decode、流式返回与 KV Cache | 用一张图讲清 TTFT 与 TPOT 的来源 |
| 30~45 | 现场演示 | 默认参数 vs 调优参数，同一负载两组数据 | 提前录屏备份，展示真实波动 |
| 45~55 | 指标口径 | TTFT、TPOT、吞吐、P95、错误率怎么定义 | 强调“口径不一致，数据全作废” |
| 55~65 | 实验环境 | 镜像、配额、7B + 量化、禁止事项 | 带学员跑一次环境自检 |
| 65~75 | Lab1 说明 | 观测请求生命周期，交时序图与基线 | 展示及格版与优秀版 |
| 75~85 | 报告标准 | 五段结构、必须有的表与图、常见扣分点 | 用一份反例讲“没有基线” |
| 85~90 | 答疑 | 收集问题，约定答疑时间 | 高频问题记入 FAQ |

**首课成功标准**：≥90% 学员完成环境自检；全员能分清 TTFT 与 TPOT；每人知道 Lab1 的截止时间与验收标准。

---

## 10. 讲师提示

- **先讲因果，再讲参数**。学员记不住 20 个 flag，但能记住“KV 不够就会掉并发”。
- **每节课只留一个结论**。W1 是“Prefill 决定 TTFT，Decode 决定 TPOT”，W2 是“显存是算出来的”，W4 是“没有成本的优化不完整”。
- **压测先排除客户端**。QPS 上不去时，先看压测机 CPU、连接池与 DNS，再怀疑服务端。
- **强制单变量**。一次改三个参数的报告直接退回，这是本课最重要的工程习惯。
- **量化必须配精度评测**。只报“显存降了、吞吐涨了”而不报掉点的作业，按未完成处理。
- **提醒投机解码的边界**。高并发下 draft 成本会吃掉收益，课堂上要展示一次“加速比小于 1”的结果。
- **报告要有代价**。每条优化建议后面必须跟一句“什么场景不适用”，否则视为不合格。
- **合规**：不承诺就业、不承诺薪资、不承诺面试通过；统一说“作品集 + 面试讲解 + 内推机会，不承诺结果”。
