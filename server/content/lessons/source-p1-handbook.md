# 完整讲义与学习安排 · vLLM / SGLang 推理优化

> 本页收录刷新后的课程讲义和学习安排。图文阅读、代码运行与实际 GPU / 多卡实验分别进行；讲义中的班型、算力和人工服务安排以购买订单实际约定为准。

[打开本课配套代码与下载](/courses/p1-inference-specialty/code)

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

本课不追求“把框架源码讲一遍”，而是用 4 周建立一套**可复用的优化方法论**：先有基线，再做单变量实验，最后把结论写成能给别人看的报告。**在整棵树里的位置**：L2-A 方向的单点专题，p2 的强制前置，也是 u4 Track A 的能力来源之一；结课交付一份“吞吐—延迟—成本”三维优化报告。

---

## 2. 适合与不适合

### 适合

- 在职后端、算法、运维，正在或即将负责模型服务部署；
- 用过 vLLM / SGLang / TGI 中的至少一个，但调参靠试、压测靠感觉；
- 需要在一个月内交出一份能说服老板或面试官的优化报告；
- 每周能投入 7 小时（直播 2.5h + 实验 4.5h），连续 4 周。

### 不适合（明确不教：CUDA kernel、模型训练与微调、K8s 平台建设）

- 没在 Linux 上跑过 GPU 任务的人 → 先补 L0/L1，或上 u2；
- 想学 CUDA kernel 开发、算子融合、手写 attention 的人 → 本课不教；
- 想学 K8s 平台建设、多租户调度的人 → 本课不教，去看 p3；
- 只想拿一份模板报告、不愿意自己跑数据的人 → 报告评审过不了。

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

- 8 题及以上直接入班，6~7 题入班 + 先导材料必做，低于 6 题建议先上 u2 或 p2 基础模块；测评只用于分班与补课，不构成任何结果承诺。

**环境**：课程提供云 GPU（A10 / L20，24G），每人每周 8 小时，单卡；镜像预置 vLLM / SGLang 与压测依赖，不自行升级 CUDA 相关包。统一使用 7B 级模型 + 量化。

---

## 4. 可验证目标

| 能力 | 可观察标准 |
|---|---|
| 机制 | 画出请求生命周期；解释 PagedAttention、Continuous Batching、Prefix Cache 的收益与开销；用公式估算 KV 显存并判断 OOM |
| 优化 | 完成 ≥3 种量化选型（吞吐、显存、精度掉点）；判断投机解码是否值得，给出接受率与加速比 |
| 测量 | 用 OpenAI 兼容接口写压测脚本；报告 TTFT、TPOT、P95 与吞吐；算出每百万 token 成本并给 2 条降本建议 |
| 表达 | 写出含基线、实验、结论、局限的优化报告，并能讲 15 分钟 |

---

## 5. 模块大纲

| 周 | 主题 | 关键内容 | 实验 | 产出 |
|---|---|---|---|---|
| W1 | 推理机制与 vLLM/SGLang 架构 | Prefill/Decode、KV Cache、PagedAttention、调度器、Prefix Cache、请求生命周期 | Lab1：请求生命周期观测 | 时序图 + 基线数据 |
| W2 | 批处理、KV Cache 与显存账 | Continuous Batching、chunked prefill、`max_num_seqs`、`gpu_memory_utilization`、显存构成与碎片 | Lab2：并发—显存—延迟曲线 | 显存账本 + 调参记录 |
| W3 | 量化与投机解码 | INT8/FP8/AWQ/GPTQ、校准与精度评测、draft model / ngram、接受率与收益衰减 | Lab3：量化对比 + 投机实验 | 选型表 + 加速结论 |
| W4 | 压测、成本核算与优化报告 | 压测设计、TTFT/TPOT/P95、SLO 拐点、每百万 token 成本、报告写作 | Lab4：完整压测与报告 | 三维优化报告 |

**每周节奏**：1 次直播（2.5h，机制 + 演示 + 数据解读）+ 1 次答疑（1h）+ 实验 3.5~4.5h，合计约 7h；4 周共 28h。实验当周提交，逾期 3 天内按 80% 计分。

### 5.1 系统架构：推理服务分层与请求生命周期

**宏观视图**：一个推理服务不是“模型文件 + 一个端口”，而是四层协作：

```text
客户端（SDK / Web / Agent）
   │  HTTPS + SSE 流式
   ▼
① 接入层：API 网关 / 负载均衡（TLS、限流、路由、鉴权）
   ▼
② 框架引擎：vLLM / SGLang（一个服务进程 = 一个引擎）
   ├─ Scheduler        每轮决定把哪些请求放进同一个 batch
   ├─ KV Cache Manager 按页管理显存中的 KV，决定能否再接新请求
   ├─ Executor         Prefill / Decode 的 kernel 调度
   └─ Sampler          logits → 采样出下一个 token
   ▼
③ 运行时：CUDA / CUDAGraph / FlashAttention
   ▼
④ 硬件：GPU（显存 = 权重 + KV Cache + 激活 + 碎片）
```

**请求生命周期与两个关键指标**：

```text
请求到达 → 排队(Pending) → 调度入批 → Prefill → Decode 循环 → 流式返回
          ├── 排队延迟 ──┤
          ├──── TTFT（首 token 时延）────┤
          ├────────── TPOT（每输出 token 时延）─────────┤
          ├──────────────── E2E（端到端总时延）──────────────────────────┤
```

- **TTFT ≈ 排队 + Prefill**：Prefill 一次性算出全部输入 token 的 KV，耗时 ∝ 输入长度与批大小；
- **TPOT ≈ Decode 单步耗时**：每步只新增 1 个 token，由模型大小、批大小与显存带宽决定；
- **吞吐 = 总输出 token ÷ 墙钟时间**：由“批大小 × 单步吞吐”决定，与 TPOT 是一对矛盾（批越大越省算力、单请求越慢）。

**必须记住的一句话**：**TTFT 与 TPOT 是两个不同瓶颈，分开测、分开治**；长 Prefill 会拖慢别人的 Decode，这正是 Chunked Prefill 要解决的问题。

### 5.2 关键技术微观拆解

#### (1) KV Cache 显存账（所有显存问题的起点）

每 token 的 KV 占用：

```text
KV_bytes/token = 2（K、V 各一份）× 层数 × KV head 数 × head_dim × 每元素字节
```

算例（Qwen2.5-7B：28 层、GQA 4 个 KV head、head_dim 128、FP16=2B）：

```text
2 × 28 × 4 × 128 × 2 = 57,344 B ≈ 56 KiB/token
```

一个 4096 token 的请求 ≈ 224 MiB；64 个并发 ≈ 14 GiB——**权重 14 GiB + KV 就能把 24G 单卡吃满**。用 5.3 的 `kv_memory.py` 把公式变成脚本，先算后跑。

#### (2) PagedAttention（vLLM 的核心）

连续显存管理要求一个请求的 KV 占连续内存，长度按最大上下文预留 → 大量浪费与碎片。PagedAttention 把 KV 切成固定大小页（16 token/页），页表把“逻辑 token 序号”映射到“物理页”，按需分配：

- **收益**：显存只装实际用到的 token，批可以更大；论文报告相对当时基线吞吐提升约 2~4 倍（SOSP 2023）；
- **代价**：页表寻址多一跳、页尾有填充；短请求场景收益小；
- **对应参数**：`--block-size`（默认 16）、`--gpu-memory-utilization`（KV 池上限，默认 0.90）。

#### (3) Continuous Batching（连续批处理，源自 NVIDIA Orca）

传统“一批跑完再换下一批”会被慢请求拖住。连续批处理改成**每轮 Decode 迭代重新组批**：完成的请求立即退出，新请求立即插入：

- **收益**：GPU 空转减少，吞吐提升 2~5 倍（课内实测区间）；
- **代价**：批大小动态变化 → 尾延迟抖动；每轮决策有开销；
- **对应参数**：`--max-num-seqs`（批内请求数上限，默认 256）。

#### (4) Chunked Prefill（长 prompt 不拖垮小请求）

把长 Prefill 切成 chunk，与 Decode 交错执行：

- **收益**：长短请求混跑时 TTFT/TPOT 更稳；
- **代价**：调度更复杂、峰值吞吐略降；纯短文本无收益；
- **对应参数**：`--chunked-prefill-size`（vLLM 0.4.2+）。

#### (5) Prefix Caching / RadixAttention（重复前缀直接命中）

RAG、固定系统提示词、多轮对话共享前缀。缓存前缀 KV，命中则跳过重复 Prefill：

- **收益**：重复前缀场景 TTFT 降 30%~70%（课内实测区间）；
- **代价**：缓存占显存；前缀命中率低时净亏损；
- **实现**：vLLM `--enable-prefix-caching`（0.4+）；SGLang **默认开启** RadixAttention。

#### (6) 量化：AWQ / GPTQ / FP8

| 方案 | 位宽 | 显存（相对 FP16） | 特点 | 对应参数 |
|---|---|---|---|---|
| GPTQ | INT4 | ≈ 28% | 逐层最小二乘量化，离线校准 | `--quantization gptq` |
| AWQ | INT4 | ≈ 28% | 按激活敏感度加权保护重要通道 | `--quantization awq` |
| FP8 | W8A8 | ≈ 50% | 硬件原生，掉点通常小于 4bit | `--quantization fp8` |

- 校准集影响极大：同模型换校准集，掉点可差一个数量级；
- **量化必须配精度回归**：同一组 prompt 集，只报“显存降了、吞吐涨了”按未完成处理。

#### (7) 投机解码（draft → verify）

小 draft 模型先生成 k 个候选，大模型一次并行验证，接受连续匹配的前缀：

- **收益**：低并发下 Decode 加速 1.5~2.5 倍（课内实测区间）；
- **代价**：draft 本身要算；高并发下收益被吃掉，**加速比 < 1 是常态（课上必演示一次）**；
- **参数**：vLLM `--speculative-config` / `--draft-model`；SGLang `--speculative-algorithm`。

#### (8) 采样参数如何影响性能：logits 与 EOS

- 无论 temperature 如何，每一步都要对**整词表**（Qwen 约 15 万）做 softmax + top-p 过滤，这个开销与序列长度无关，是固定成本；`temperature=0` 走 greedy 只省随机采样分支，省不了 logits 计算；
- `max_tokens` 决定单请求最大 Decode 步数 → 直接决定"服务时长"（p2 容量公式的 W）与 KV 预留量；**把 max_tokens 从 2048 压到 512，并发上限可以翻倍**；
- **EOS 提前终止是吞吐最大的免费午餐**：在 system prompt 里约束输出长度，比调任何 flag 都有效；压测不固定输出长度，吞吐与 TPOT 就不可比（这就是 6.3 脚本里为什么固定 `max_tokens`）；
- 同批内一次 forward 的耗时由批内**最长序列**决定（ragged batching 下 GPU kernel 仍按最大形状分配），一个超长请求会让同批短请求一起变慢 → `max-model-len` 与 `max-num-seqs` 必须一起调。

#### (9) 显存不足时引擎的三种行为：拒绝 / 换出 / 重算

- 每轮调度前，引擎先问 KV Cache Manager："这批请求的 KV 装不装得下"，装不下时按顺序：
  1. **拒绝新请求**（返回 429 或继续排队）——保已有请求稳定；
  2. **抢占已入批请求**：把它的 KV **换出到 CPU**（swap）或**重算**（recompute）；
- swap 代价：CPU↔GPU 拷贝带宽有限，频繁 swap 会让 TPOT 暴涨；recompute 代价：重复一次 Prefill 算力；
- **观测信号**：`vllm:num_preemptions_total`（vLLM `/metrics` 端点）> 0 即发生抢占；报告里必须写明"当时是否有抢占"；
- 工程结论：`gpu_memory_utilization` 从 0.90 调到 0.95 看似省显存，挤掉的是 KV 池余量 → 更容易触发抢占。**KV 池余量才是抗并发波动的缓冲**。

#### (10) 为什么框架比原生 HF 快：FlashAttention / CUDAGraph / 引擎级调度

原生 `model.generate()` 每步重新分配激活显存、逐个 kernel 启动；vLLM/SGLang 的提速来自三层：

- **FlashAttention**：attention 按块计算，避免 O(N²) 中间矩阵写回显存，既省显存又提高带宽利用率；
- **CUDAGraph**：把 Decode 计算图离线捕获、在线重放，把每步 kernel 启动开销从 ~100μs 压到 ~20μs 量级；
- **引擎级调度**：迭代级组批 + 显存池化 + 前缀缓存，让 GPU 永远在算、而不是在等。

理解这三点后，"为什么换框架延迟能差 2~3 倍"就有了答案：**差的不是模型权重，是这三层有没有做全**。

#### (11) 多轮对话与长上下文的工程细节

- 多轮对话天然共享前缀（system + 历史轮）：开 Prefix Caching 后，第二轮起 TTFT ≈ 0，因为已算过的 KV 直接复用；
- KV 只进不退：对话越长 KV 越大，直到触及 `max-model-len` 被截断或报错；
- 三种对策：**会话窗口滑动**（只保留最近 N 轮）、**历史摘要压缩**（把长历史压成一条 system 消息）、**换长上下文模型**（KV 池翻倍，代价是单 token KV 变大）；
- 压测必须带"多轮对话形状"，否则测到的是"第一轮速度"，不是业务真实速度。

#### (12) 把公式连起来：显存 → 并发 → SLO

```text
KV 池可用量 ÷（每 token KV × 平均上下文）= 理论并发上限
理论并发上限 ÷ 服务时长（≈ TTFT + 输出 × TPOT）= 不排队前提下的最大 QPS
```

- 显存不够 → 并发掉 → 排队 → TTFT/TPOT 全涨，这是同一根链条；
- 这就是 p2 容量规划的起点：**先算显存账，再谈吞吐，最后定卡数**。

### 5.3 代码样例（可运行，中文注释）

#### 样例 1：KV 显存估算脚本（无需 GPU，先算后跑）

```python
# kv_memory.py —— 估算 KV Cache 显存，预判并发上限
# 用法：python kv_memory.py --layers 28 --kv_heads 4 --head_dim 128 --context 4096 --concurrency 64
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--layers", type=int, required=True, help="Transformer 层数")
    ap.add_argument("--kv_heads", type=int, required=True, help="GQA 的 KV head 数")
    ap.add_argument("--head_dim", type=int, required=True, help="每个 head 的维度")
    ap.add_argument("--dtype", default="fp16", choices=["fp16", "fp32"])
    ap.add_argument("--context", type=int, required=True, help="单请求最大上下文（输入+输出）")
    ap.add_argument("--concurrency", type=int, default=32, help="并发请求数")
    ap.add_argument("--weights_gib", type=float, default=14.0, help="权重显存（量化后按实际填）")
    ap.add_argument("--overhead_gib", type=float, default=1.5, help="激活 + 碎片 + 框架开销")
    ap.add_argument("--gpu_gib", type=float, default=24.0, help="显卡可用显存")
    a = ap.parse_args()

    bpe = 2 if a.dtype == "fp16" else 4                      # FP16=2B，FP32=4B
    per_token = 2 * a.layers * a.kv_heads * a.head_dim * bpe  # 字节 / token
    kv_gib = per_token * a.concurrency * a.context / (1024 ** 3)
    free_gib = a.gpu_gib - a.weights_gib - a.overhead_gib

    print(f"每 token KV = {per_token / 1024:.1f} KiB")
    print(f"并发 {a.concurrency} × 上下文 {a.context} → KV 合计 {kv_gib:.2f} GiB")
    print(f"权重 {a.weights_gib} GiB + 开销 {a.overhead_gib} GiB → 可用于 KV 的显存 {free_gib:.2f} GiB")
    print(f"理论并发上限 ≈ {max(0, int(free_gib * 1024**3 / per_token / a.context))} 请求")
    if kv_gib > free_gib:
        print("结论：KV 放不下 → 降并发、减上下文、加量化，或上 TP 多卡")

if __name__ == "__main__":
    main()
```

#### 样例 2：vLLM / SGLang 启动参数（对应 5.2 的技术开关）

```bash
# vLLM：Prefix Caching + Chunked Prefill + 限制批大小保尾延迟
python -m vllm.entrypoints.openai.api_server \
  --model Qwen/Qwen2.5-7B-Instruct \
  --quantization awq --dtype float16 \
  --gpu-memory-utilization 0.85 \
  --max-model-len 8192 \
  --max-num-seqs 64 \
  --enable-prefix-caching

# SGLang：RadixAttention 默认开启；--mem-fraction-static 控制 KV 池
python -m sglang.launch_server --model-path Qwen/Qwen2.5-7B-Instruct \
  --quantization awq --context-length 8192 --mem-fraction-static 0.85
```

#### 样例 3：量化加载 + 精度冒烟（最小闭环）

```python
# quant_check.py —— 量化模型加载后，先跑几条样本做精度冒烟
# 依赖：pip install vllm
import time
from vllm import LLM, SamplingParams

llm = LLM(model="Qwen/Qwen2.5-7B-Instruct", quantization="awq", dtype="float16")
prompts = ["用一句话解释 KV Cache。", "3 与 5 的最大公约数是？", "把这句话翻成英文：你好世界"]
params = SamplingParams(temperature=0, max_tokens=32)

t0 = time.perf_counter()
outs = llm.generate(prompts, sampling_params=params)
wall = time.perf_counter() - t0
for o in outs:
    print(o.outputs[0].text.strip())
print(f"{len(prompts)} 条样本耗时 {wall:.2f}s —— 冒烟通过，可进入正式压测")
```

> 注：vLLM Python API 跨版本基本稳定；若字段改名，以课程锁定版本为准。正式压测用 6.3 的 `bench.py`。

#### 样例 4：单请求生命周期观测（直观看到 Prefill 与 Decode 的分界）

```python
# observe_lifecycle.py —— 逐 token 打印到达时间戳，第一个 token 即 TTFT
# 依赖：pip install httpx
import argparse, json, time
import httpx

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8000")
    ap.add_argument("--model", required=True)
    ap.add_argument("--prompt", default="写一段 300 字的产品介绍。")
    a = ap.parse_args()

    t0 = time.perf_counter()
    first = None
    with httpx.stream("POST", f"{a.url}/v1/chat/completions", json={
        "model": a.model, "stream": True, "temperature": 0, "max_tokens": 200,
        "messages": [{"role": "user", "content": a.prompt}],
    }, timeout=120) as r:
        r.raise_for_status()
        for line in r.iter_lines():
            if not line.startswith("data: ") or line == "data: [DONE]":
                continue
            ts = time.perf_counter()
            delta = json.loads(line[6:])["choices"][0]["delta"]
            if delta.get("content") and first is None:
                first = ts                      # 第一个 token 到 = Prefill 结束 = TTFT
            if delta.get("content"):
                print(f"t={ts - t0:8.4f}s  dt={(ts - first):7.4f}s  {delta['content']!r}")
    print(f"\nTTFT = {(first - t0) * 1000:.0f} ms；之后每行间隔就是 Decode 步（TPOT）")

if __name__ == "__main__":
    main()
```

#### 样例 5：并发矩阵自动实验（多档并发 → CSV → 找 SLO 拐点）

```python
# sweep.py —— 对多个并发档自动压测并输出 CSV
# 依赖：pip install httpx numpy；结果用 Excel/图表画"并发-吞吐/延迟"曲线
import argparse, asyncio, csv, json, time
import httpx, numpy as np

PROMPT = "用三句话解释 KV Cache 的作用。"
OUT = "sweep_results.csv"

async def one(client, base, model, sem, out):
    async with sem:
        t0 = time.perf_counter(); first = None; n = 0
        async with client.stream("POST", f"{base}/v1/chat/completions", json={
            "model": model, "stream": True, "temperature": 0, "max_tokens": 128,
            "messages": [{"role": "user", "content": PROMPT}],
        }) as r:
            r.raise_for_status()
            async for line in r.aiter_lines():
                if not line.startswith("data: ") or line == "data: [DONE]":
                    continue
                d = json.loads(line[6:])["choices"][0]["delta"]
                if d.get("content"):
                    first = first or time.perf_counter(); n += 1
        end = time.perf_counter()
        out.append((first - t0, (end - first) / max(n - 1, 1), end - t0, n))

async def run(base, model, conc, reqs):
    sem, out = asyncio.Semaphore(conc), []
    async with httpx.AsyncClient(timeout=300) as c:
        t0 = time.perf_counter()
        await asyncio.gather(*[one(c, base, model, sem, out) for _ in range(reqs)])
        wall = time.perf_counter() - t0
    ttft, tpot, lat, tok = map(np.array, zip(*out))
    p95 = lambda x: float(np.percentile(x, 95))
    return {
        "concurrency": conc, "requests": reqs, "wall_s": round(wall, 1),
        "throughput_tok_s": round(float(tok.sum() / wall), 1),
        "ttft_p50_ms": round(float(np.median(ttft)) * 1000, 0),
        "ttft_p95_ms": round(p95(ttft) * 1000, 0),
        "tpot_p50_ms": round(float(np.median(tpot)) * 1000, 1),
        "tpot_p95_ms": round(p95(tpot) * 1000, 1),
        "e2e_p95_s": round(p95(lat), 2),
    }

async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8000")
    ap.add_argument("--model", required=True)
    ap.add_argument("--concs", default="1,4,8,16,32")
    ap.add_argument("--requests", type=int, default=64)
    a = ap.parse_args()
    rows = [await run(a.url, a.model, int(c), a.requests) for c in a.concs.split(",")]
    with open(OUT, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
    for r in rows:
        print(f"并发{r['concurrency']:>3} 吞吐{r['throughput_tok_s']:>8.1f} tok/s  "
              f"TTFT P50/P95={r['ttft_p50_ms']:.0f}/{r['ttft_p95_ms']:.0f}ms  "
              f"TPOT P50/P95={r['tpot_p50_ms']:.1f}/{r['tpot_p95_ms']:.1f}ms")
    print(f"结果已写 {OUT} —— 用这份 CSV 画曲线，找 SLO 拐点")

if __name__ == "__main__":
    asyncio.run(main())
```

#### 样例 6：成本核算（对应 6.4 的公式，脚本化）

```python
# cost.py —— 每百万 token 成本核算
# 用法：python cost.py --tok_per_h 2400000 --gpu_cost_h 12 --gpus 1 --util 0.7
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tok_per_h", type=float, required=True, help="稳定期每小时输出 token（从压测推）")
    ap.add_argument("--gpu_cost_h", type=float, required=True, help="单卡每小时成本（元）")
    ap.add_argument("--gpus", type=int, default=1, help="使用卡数")
    ap.add_argument("--util", type=float, default=0.7, help="有效利用率（含闲置与失败重试）")
    a = ap.parse_args()
    cost = (a.gpu_cost_h * a.gpus) / (a.tok_per_h * a.util) * 1e6
    print(f"每小时总成本 {a.gpu_cost_h * a.gpus:.2f} 元（{a.gpus} 卡 × {a.gpu_cost_h} 元/h）")
    print(f"有效产出 {a.tok_per_h * a.util:,.0f} token/h（吞吐 {a.tok_per_h:,.0f} × 利用率 {a.util}）")
    print(f"→ 每百万 token 成本 ≈ {cost:.2f} 元")
    print("推演：利用率 0.7 → 0.9 成本降多少？这正是降本报告的切入点")

if __name__ == "__main__":
    main()
```

#### 样例 7：拉取 vLLM /metrics 诊断抢占与队列

```python
# metrics.py —— 检查 vLLM 的抢占/队列/缓存指标（vLLM 默认暴露 :8000/metrics）
import argparse, urllib.request

KEY = ["vllm:num_preemptions_total", "vllm:num_requests_running",
       "vllm:num_requests_waiting", "vllm:gpu_cache_usage_perc"]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8000/metrics")
    a = ap.parse_args()
    text = urllib.request.urlopen(a.url, timeout=10).read().decode()
    lines = text.splitlines()
    for line in lines:
        for k in KEY:
            if line.startswith(k + " "):
                print(f"{k:<38} {line.split()[-1]}")
    print("\n判断：num_preemptions > 0 → 正在抢占（TPOT 会抖）；"
          "gpu_cache_usage_perc 接近 1.0 → KV 池吃紧，随时可能拒绝/抢占")

if __name__ == "__main__":
    main()
```

### 5.4 业界实践（真实可查，注明口径）

> 原则：只引用论文、官方仓库与官方文档；所有“提升 X 倍”都注明出处口径，不当作通用结论。

| 技术 | 业界出处（可核查） | 示例口径 |
|---|---|---|
| PagedAttention | vLLM 论文（SOSP 2023，[arXiv:2309.06180](https://arxiv.org/abs/2309.06180)）；[github.com/vllm-project/vllm](https://github.com/vllm-project/vllm) | 论文报告相对当时基线吞吐提升约 2~4 倍，来源是显存浪费下降、批可更大；如今 TensorRT-LLM、LMDeploy、SGLang、TGI 均实现 KV 分页 |
| Continuous Batching | NVIDIA Orca 论文（OSDI 2022，[USENIX 官网](https://www.usenix.org/conference/osdi22/presentation/yu)） | 论文报告相对“等整批完成”的调度吞吐大幅提升；vLLM/TGI 默认迭代级调度 |
| Prefix Caching | vLLM 文档 `--enable-prefix-caching`；SGLang RadixAttention（[arXiv:2312.07104](https://arxiv.org/abs/2312.07104)，NeurIPS 2024） | SGLang 论文报告 ShareGPT 等重复前缀场景下 TTFT 与吞吐显著改善；**收益依赖前缀重复率，须自测命中率** |
| 量化 | GPTQ（[arXiv:2210.17323](https://arxiv.org/abs/2210.17323)，ICLR 2023）；AWQ（[arXiv:2306.00978](https://arxiv.org/abs/2306.00978)，MLSys 2024）；FP8（[NVIDIA 白皮书](https://resources.nvidia.com/en-us-tensor-core)） | HF Hub 上主流开源模型官方发布 AWQ/GPTQ 权重；4bit 通常省约 60% 显存，**掉点因模型与校准集而异** |
| 投机解码 | [arXiv:2211.17192](https://arxiv.org/abs/2211.17192)（ICML 2023）；Medusa / EAGLE（[GitHub 可查](https://github.com/FasterDecoding/Medusa)） | 公开实现多报告 Decode 加速 2~3 倍；**高并发收益衰减，vLLM/SGLang 文档均有说明** |

#### 主流框架横向对比（面试与选型都靠它）

| 框架 | 出处 | 特色 | 前缀缓存 | 投机解码 | 典型场景 |
|---|---|---|---|---|---|
| vLLM | [github.com/vllm-project/vllm](https://github.com/vllm-project/vllm) | PagedAttention 开山，OpenAI 兼容 API，生态最大 | `--enable-prefix-caching` | 支持 | 通用在线服务、多租户 |
| SGLang | [github.com/sgl-project/sglang](https://github.com/sgl-project/sglang) | RadixAttention 前缀树，结构化并发（multi-turn/工具调用） | 默认开启 | 支持 | 多轮对话、Agent、高 QPS |
| TGI | [github.com/huggingface/text-generation-inference](https://github.com/huggingface/text-generation-inference) | HuggingFace 原生，连续批处理，量化一键 | 支持 | 支持 | HF 生态快速部署 |
| TensorRT-LLM | [github.com/NVIDIA/TensorRT-LLM](https://github.com/NVIDIA/TensorRT-LLM) | 编译期优化，in-flight batching，FP8 最成熟 | 支持 | 支持 | 极致延迟/吞吐、NVIDIA 卡 |
| LMDeploy | [github.com/InternLM/lmdeploy](https://github.com/InternLM/lmdeploy) | 国内生态，AWQ 权重友好，TurboMind 引擎 | 支持 | 支持 | InternLM/Qwen 国产链 |

> 选型结论不是"谁最好"，而是：**场景决定框架**。要求 OpenAI 兼容 + 生态 → vLLM；多轮/工具调用密集 → SGLang；NVIDIA 卡上要榨干性能 → TensorRT-LLM；换框架前后必须用同一套 `bench.py` 数据说话。

#### 业界实践详解（每条都可点击核对）

- **vLLM 的诞生与扩散**：PagedAttention 论文（SOSP 2023，[arXiv:2309.06180](https://arxiv.org/abs/2309.06180)）解决 KV 显存碎片问题；论文报告相对当时基线（FasterTransformer 等）吞吐提升约 2~4 倍。如今 KV 分页已事实成为推理框架标配（TensorRT-LLM 的 KV Manager、LMDeploy 的显存管理、TGI 的 paged attention 都走同一条路）。
- **Orca 的迭代级调度**：[OSDI 2022 论文](https://www.usenix.org/conference/osdi22/presentation/yu)提出"连续批处理"，vLLM/TGI/SGLang 的调度器都是它的后代；理解 Orca = 理解所有现代推理引擎的心脏。
- **RadixAttention 的多轮优化**：SGLang 论文（[arXiv:2312.07104](https://arxiv.org/abs/2312.07104)，NeurIPS 2024）用前缀树让"多请求共享前缀"成为一等公民；报告在 ShareGPT 等场景下 TTFT 与吞吐显著改善——**口径：收益来自前缀重复，命中率要自测**。
- **量化落地**：HF Hub 上主流开源模型（Qwen、Llama、Mistral）官方发布 AWQ/GPTQ 权重，社区基准（如 [Open LLM Leaderboard](https://huggingface.co/spaces/open-llm-leaderboard/open_llm_leaderboard)）可查掉点分布；FP8 是 NVIDIA Ada/Hopper 卡的硬件原生格式，TensorRT-LLM 与 vLLM 均已支持。
- **投机解码的产品化**：TGI 与 vLLM 均提供 `draft model` / ngram 实现；Medusa（[github.com/FasterDecoding/Medusa](https://github.com/FasterDecoding/Medusa)）与 [EAGLE](https://github.com/SafeAILab/EAGLE) 是社区最活跃的改进方案；公开报告 decode 加速 2~3 倍，**高并发衰减是普遍结论，不是个例**。

**使用方法**：每项技术进 Lab 前，先看论文摘要或官方文档的“限制”小节，再在自己的 7B + 量化环境复测——报告里写的是自己测到的数，不是论文的数。

### 5.5 测试与验收（命令 + 检查清单）

**环境自检（每节课前 5 分钟）**

```bash
nvidia-smi    # 驱动、卡型、显存
python -c "import vllm, sglang; print(vllm.__version__, sglang.__version__)"
curl -s http://127.0.0.1:8000/v1/models | python -m json.tool   # 服务活着
python bench.py --url http://127.0.0.1:8000 --model Qwen/Qwen2.5-7B-Instruct \
  --concurrency 8 --requests 64                                  # 冒烟压测（骨架见 6.3）
```

**验收检查清单（Lab 与 Capstone 通用）**

| # | 检查项 | 通过标准 | 证据形式 |
|---|---|---|---|
| 1 | 基线可复现 | 同参数重跑 3 次，P95 波动 < 10% | 3 组原始输出 |
| 2 | 指标口径 | TTFT/TPOT 分开统计；warmup 不计入 | 脚本 + 原始日志 |
| 3 | 单变量 | 一次只改一个参数，结论可归因 | 参数对照表 |
| 4 | 量化评测 | 同 prompt 集测掉点，列出失败样本 | 对比表 + 样本 |
| 5 | 成本完整 | 含闲置与失败重试假设；写不适用场景 | 成本公式 + 假设清单 |
| 6 | 边界意识 | 每条优化都写“什么场景不适用” | 报告“局限”节 |

**验收不过的处理**：先定位“口径错 / 变量混 / 客户端瓶颈”，再重跑；讲师只打回不代跑。

### 5.6 常见坑与排障清单（照着查，不用猜）

| 现象 | 最可能原因 | 排查命令/动作 | 处理 |
|---|---|---|---|
| 启动即 OOM | `max-model-len`/`gpu-memory-utilization` 过大；量化权重不匹配 | 看启动日志的 "KV cache blocks" 数 | 降 `max-model-len`、降 `gpu-memory-utilization` 到 0.85、换 AWQ |
| TTFT 很高 | 前缀未命中、排队、Prefill 长 | `/metrics` 看 `num_requests_waiting`；对比开/关 prefix cache | 开前缀缓存、限 `max-num-seqs`、缩短输入 |
| TPOT 抖动大 | 抢占发生、批太大、客户端瓶颈 | `vllm:num_preemptions_total`；`nvidia-smi` 看 SM | 降并发/降 `max-num-seqs`、加 KV 余量、先排除客户端 |
| 吞吐上不去 | 客户端 CPU/连接池不足、warmup 未做 | 压测机 `top`、连接数 | 扩容压测机、连接复用、先 warmup 30s |
| 量化后答非所问 | 校准集不匹配、4bit 太激进 | 同 prompt 集对比 FP16 输出 | 换校准集、改 GPTQ→AWQ、或回退 8bit/FP16 |
| 投机解码反而更慢 | 高并发、draft 质量差 | 对比开/关的 TPOT 与吞吐 | 关掉投机；只在低并发场景用 |
| 流式输出中途断 | 代理超时、SSE 缓冲 | 看网关 timeout、`proxy_buffering` | 调大超时、关缓冲 |
| 换量化后加载失败 | 权重格式与 `--quantization` 不匹配 | 核对模型 config 的 quant_method | 用官方 AWQ/GPTQ 仓库，或用 `--quantization` 自动探测 |

**排障顺序（万能三步）**：① 服务端 `/metrics` 看队列与抢占 → ② `nvidia-smi` 看显存与 SM → ③ 客户端看是否先成瓶颈。**永远先证伪客户端，再怀疑服务端。**

### 5.7 扩展阅读与工具链

- **论文**：PagedAttention（[arXiv:2309.06180](https://arxiv.org/abs/2309.06180)）、Orca（[OSDI 2022](https://www.usenix.org/conference/osdi22/presentation/yu)）、SGLang（[arXiv:2312.07104](https://arxiv.org/abs/2312.07104)）、GPTQ（[arXiv:2210.17323](https://arxiv.org/abs/2210.17323)）、AWQ（[arXiv:2306.00978](https://arxiv.org/abs/2306.00978)）、Speculative Decoding（[arXiv:2211.17192](https://arxiv.org/abs/2211.17192)）；
- **官方文档**：vLLM [docs.vllm.ai](https://docs.vllm.ai/en/latest/)（含[性能调优页](https://docs.vllm.ai/en/latest/configuration/optimization/)）、SGLang [docs.sglang.ai](https://docs.sglang.ai/)、TGI [huggingface.co/docs/text-generation-inference](https://huggingface.co/docs/text-generation-inference)；
- **基准与工具**：vLLM `benchmarks/` 目录、`genai-perf`（NVIDIA）、`llmperf`、`locust`（HTTP 压测）；
- **监控**：vLLM `/metrics`（Prometheus 格式）、`nvidia-smi dmon`、`nvidia-smi topo -m`；
- **建议的下一步**：做完 Lab4 后，把 `sweep.py` 结果画成"并发—吞吐—P95"三线图，这张图就是面试时最有说服力的一页。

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

设单卡每小时成本为 `C_h`（元/h），稳定期每小时产出 `T` 个 token，利用率为 `u`，则 **成本/百万 token = C_h ÷（T × u）× 1,000,000**。

示例：`C_h = 12 元/h`、`T = 2,400,000 token/h`、`u = 0.7`，成本 ≈ `12 ÷ (2.4e6 × 0.7) × 1e6 ≈ ¥7.14/百万 token`。若输入输出分开计价，用 `T_out` 单算输出成本；若含闲置与失败重试，把 `u` 换成“有效 token 时间占比”，报告中必须写清假设。

### 6.5 结业项目

**题目与必交内容**：给定一个业务负载（课程提供对话、摘要、RAG 三种流量模板，也可用脱敏的真实日志），完成一次端到端优化；必须包含基线（默认参数）、至少 3 项优化及单变量对比、TTFT/TPOT/P95/吞吐、SLO 拐点与推荐配置、每百万 token 成本、代价与不适用场景、一页结论摘要。

**提交形式**：Git 仓库 + README + 8 页以内报告 + 15 分钟录屏或现场评审。数据必须来自自己跑的实验，模板数据按 0 分计。

---

## 7. 考核与结业

| 项目 | 权重 | 评分要点 |
|---|---|---|
| 作业/实验（4 次） | 30% | 跑通、可复现、指标口径正确、有结论 |
| 结业项目 | 50% | 按 `CURRICULUM.md` 6.3 五项 rubric，各 10 分 |
| 报告评审 | 20% | 结构、数据、取舍、成本、表达与局限 |

- 及格线：65 分，缺勤超过总直播次数的 1/3 不予结业；未通过者 6 个月内可免费重读一次（仅一次）；证书为结业证书，注明“非学历教育、非职业资格证书、不构成就业或薪资承诺”。

---

## 8. 交付物清单

**给学员**

- 4 周学习地图 / 每周任务卡（`p1-weekly-map.md`，每周目标/必做/产出/验收）
- 4 周讲义（Markdown + PDF）与演示录屏
- 4 个实验手册、起始代码、压测脚本、报告模板
- 常见故障 FAQ（OOM、端口、流式断连、量化加载失败）
- 回放（12 个月）

**给讲师/助教**

- 讲师版讲义与时间分配、演示 checkpoint
- 实验参考答案、评分 rubric、优秀报告样例（脱敏）
- 学员环境问题库与每周高频问题清单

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
| 55~75 | 环境与 Lab1 | 镜像、配额、7B + 量化、禁止事项；观测请求生命周期，交时序图与基线 | 带学员跑一次环境自检，展示及格版与优秀版 |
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

---

## 学习安排与任务卡

# p1 · vLLM / SGLang 推理优化 —— 4 周学习地图 / 每周任务卡

> 用途：打印出来贴屏幕边。每周只看「目标 / 必做 / 产出 / 验收」四行，其余细节回到讲义对应章节。
> 周主题与课程大纲（`/courses/p1-inference-specialty`）逐周一致；讲义第 5 节是同一内容的教学展开。
> 价格带 ¥2,980~3,980（课程卡为准）；云 GPU A10/L20（24G）单卡，**每人每周 8 小时**，7B 级模型 + 量化。

## 四周一览

| 周 | 主题 | 必做实验 | 当周产出 | 验收一句话 |
|---|---|---|---|---|
| W1 | 请求生命周期与可信基线 | Lab1 请求生命周期观测 | 时序图 + 基线数据 | 能分清 TTFT 与 TPOT，基线可复现 |
| W2 | 显存与调度 | Lab2 并发—显存—延迟曲线 | 显存账本 + 调参记录 | 账本与实测误差 < 15%，曲线有拐点 |
| W3 | 缓存、量化与投机 | Lab3 量化对比 + 投机实验 | 选型表 + 加速结论 | 有吞吐、显存、精度掉点三列，不含只报收益 |
| W4 | 成本决策与交付 | Lab4 完整压测与报告 | 三维优化报告 | 基线 + 变量 + P95 + 成本公式 + 2 条降本建议 |

---

## W1 · 请求生命周期与可信基线

| 项 | 内容 |
|---|---|
| 目标 | 看懂一次推理请求的排队、Prefill、Decode 与流式返回；建立"先基线、再变量、后结论"的习惯 |
| 必做 | ① 读完讲义 5.1（请求生命周期）与 5.2(1)~(4)；② 起 7B + 量化服务，跑通 vLLM 与 SGLang 两种启动方式；③ 用 `observe_lifecycle.py` 逐 token 计时，固定输入/输出长度 |
| 产出 | 请求时序图 + 基线数据（TTFT / TPOT / 吞吐）+ 服务启动参数清单 |
| 验收 | 时序图标注 Prefill 与 Decode 分界；TTFT 与 TPOT 分开统计；换一个人按你的清单能复现同一组数 |
| 工时 | 8h（讲义 3h + 实验 3.5h + 报告 1.5h） |
| GPU 配额 | 8h/周，单卡；超出需说明用途并排队 |
| 常见坑 | 把总延迟当 TTFT；不固定输入长度；不做 warmup；直接改多个参数 |
| 记忆点 | Prefill 决定 TTFT，Decode 决定 TPOT——这是后面所有公式的起点 |
| 关联实验 | Lab1（讲义 6.1） |

## W2 · 显存与调度

| 项 | 内容 |
|---|---|
| 目标 | 能算出 KV 显存账（权重 / KV / 激活 / 碎片），理解连续批处理与 `max_num_seqs`、`gpu_memory_utilization` 的杠杆 |
| 必做 | ① 读完讲义 5.2(5)~(7) 与 5.5；② 用 `kv_memory.py` 算出单 token KV，核对框架日志；③ 并发 1/8/32 三档压测，调 `gpu_memory_utilization` 看 OOM 与余量；④ 用 `sweep.py` 产出并发矩阵 CSV |
| 产出 | 显存账本（含公式推导）+ 并发—显存—延迟曲线 + 调参记录 |
| 验收 | 账本与实测误差 < 15%；能解释 OOM 或余量从哪来；曲线有明显拐点并指出原因 |
| 工时 | 8h（讲义 2.5h + 实验 4h + 报告 1.5h） |
| GPU 配额 | 8h/周，单卡 |
| 常见坑 | 漏乘 2（K/V 各一份）；把框架预分配当模型权重；只测一档并发 |
| 记忆点 | 显存是算出来的，不是猜的——KV 池余量才是抗并发波动的缓冲 |
| 关联实验 | Lab2（讲义 6.1） |

## W3 · 缓存、量化与投机

| 项 | 内容 |
|---|---|
| 目标 | 用同 prompt 集、同并发验证 Prefix Cache 命中、三种量化与投机解码的收益边界，并测出代价 |
| 必做 | ① 读完讲义 5.2(8)~(10) 与 5.4（框架对比与业界实践）；② 完成 FP16/AWQ/GPTQ 至少 3 组对照 + 一组投机解码；③ 每组都测吞吐、显存、精度掉点；④ 计算接受率与加速比 |
| 产出 | 量化选型表（吞吐 / 显存 / 精度掉点 / 适用场景）+ 投机解码结论 |
| 验收 | 同 prompt 集、同并发；每组数据可复现；结论带"什么场景不适用"；投机必须给出加速比与代价 |
| 工时 | 8h（讲义 3h + 实验 4h + 报告 1h） |
| GPU 配额 | 8h/周，单卡 |
| 常见坑 | 换 prompt 直接比；量化后不测精度；忽略 draft 成本；高并发下把投机收益当恒定 |
| 记忆点 | 量化只报"显存降了"而不报掉点 = 未完成；投机解码的收益在高并发下会衰减 |
| 关联实验 | Lab3（讲义 6.1） |

## W4 · 成本决策与交付

| 项 | 内容 |
|---|---|
| 目标 | 完成一次可复查的完整压测与成本核算，把前三周的实验连成一份能讲 15 分钟的优化报告 |
| 必做 | ① 读完讲义 6.3（压测骨架）、6.4（成本公式）与 5.6（排障清单）；② 用 `bench.py` 压 4 档并发，找出 SLO 拐点；③ 用 `cost.py` 核算每百万 token 成本；④ 按报告模板写出基线、变量、结论、局限与 2 条降本建议 |
| 产出 | 三维优化报告（基线 / 实验 / 容量成本）+ 原始数据与脚本 |
| 验收 | 报告含基线、变量、P95、成本公式、2 条降本建议且每条都带"代价"；数据可复现；能口头讲 15 分钟并被追问 |
| 工时 | 8h（讲义 2h + 实验 3h + 报告 3h） |
| GPU 配额 | 8h/周，单卡；若需补测提前说明并排队 |
| 常见坑 | 客户端先成瓶颈；只报均值不报 P95；成本不含闲置与失败请求；结论没有适用边界 |
| 记忆点 | 没有成本的优化不完整；报告里写的是自己测到的数，不是论文的数 |
| 关联实验 | Lab4 + 结业项目（讲义 6.1 / 6.5） |

---

## 结业你会带走

1. 可信基线报告（TTFT / TPOT / P95 口径）；
2. 三项单变量优化实验（显存 / 缓存 / 量化，含精度对照）；
3. 容量与成本建议（并发 / 卡数 / 每百万 token 成本）；
4. 全部可复现脚本与原始数据（`bench.py`、`sweep.py`、`kv_memory.py`、`quant_check.py`、`observe_lifecycle.py`、`metrics.py`、`cost.py`）。

## 合规说明

本课程不承诺就业、不承诺薪资、不承诺面试通过；交付物是作品集 + 实验数据 + 报告，能否转化看学员投入。价格、权重与 GPU 配额以课程订单说明为准。
