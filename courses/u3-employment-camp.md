# u3 · Infra 实战就业营（12 周）

> 适用版本：vLLM 0.11.x / SGLang 0.5.x / PyTorch 2.8 / CUDA 12.4 / Kubernetes 1.32 / Prometheus 3.x
> 课程编号：u3 ｜ 总学时：120~144h ｜ 班型：小班 ≤50 ｜ 价格带：¥4,980~6,980
> 前置：u2 结业或等价能力，且通过 L0+L1 联考（60 分及格）
> 上游文档：`CURRICULUM.md` 第 3、4、6、7、10 节

---

## 1. 课程定位

**一句话**：把“能部署一个服务”的人，训练成“能让推理服务更快、更省、更稳，并且能在面试里讲清每一步取舍”的候选人。

招聘方看 Infra 候选人，通常只看三件事：有没有真跑过的服务、有没有可复现的数据、能不能解释故障。本课围绕这三点组织 12 周：前 6 周把单机推理吃透，第 7~9 周上多卡与 K8s、做故障演练，最后 3 周把成果整理成作品集与面试表达。

**在整棵树里的位置**：L2 的 A 方向主课 + L3 的作品与面试训练。它是 u4 的直通前置，也是 p2 的等价能力来源之一。

**演示级与生产级的差距**（本课每周都在补其中一项）：

| 维度 | 演示级（多数人止步于此） | 生产级（本课要求） | 覆盖周次 |
|---|---|---|---|
| 部署 | `docker run` 起来就算完成 | 版本锁定、健康检查、优雅退出、可回滚 | W2、W8 |
| 性能 | 只说“能跑、挺快” | 有基线、有并发梯度、有 P95/P99 | W3、W6 |
| 显存 | 能加载模型就行 | 算得清 KV 账，留得住安全余量 | W4 |
| 成本 | 不算账 | 每百万 token 成本、SLO 拐点、扩容策略 | W10 |
| 稳定性 | 挂了重启 | 四类故障可复现、可定位、可防复发 | W9 |
| 发布 | 手工改配置、停机更新 | 探针、灰度、弹性、一键回滚 | W8 |
| 表达 | 讲“我用了 vLLM” | 讲清瓶颈、变量、代价与局限 | W11、W12 |

这门课不培养“会调 API 的人”，而是培养“能被追问三层还不崩的人”。

---

## 2. 适合与不适合

### 适合

- 大三、大四、研一，已有 u2 级项目，准备投推理、模型服务、平台方向实习；
- 做过部署，但没做过压测、量化选型、故障演练，简历上只有一句“部署过 vLLM”；
- 能保证每周 10~12 小时（直播 2h + 答疑 1h + 实验 7~9h），连续 12 周；
- 愿意接受“代码 + 数据 + 表达”三重验收，而不是交个 demo 就结课。

### 不适合

- 没有独立部署过任何服务的人 → 先上 u2，联考通过再来；
- 想学 Prompt 工程、Agent、RAG 应用开发的人 → 本课不教，去看 D 方向；
- 想学 CUDA kernel、训练、微调的人 → 本课不教，去看 p4；
- 只想要一张证书、不愿意做故障演练的人 → 不建议报名，结业答辩过不了；
- 每周投入不足 8 小时的人 → 建议顺延一期，否则大概率在 W6 掉队。

**合规说明**：本课交付作品集、面试讲解与内推机会，不承诺就业结果，不承诺薪资，不承诺通过任何面试。效果因人而异。

---

## 3. 前置与入学测评

**硬性前置**：u2 结业，或通过等价能力认定；同时通过 L0+L1 联考，60 分及格（依据 `CURRICULUM.md` 第 4 节）。

**L0+L1 联考（60 分钟，在线，题库随机）**

| 模块 | 题量 | 考察点 | 未达标处理 |
|---|---|---|---|
| L0 命令行与 Git | 10 | 管道、权限、日志过滤、分支与冲突 | 补预科材料，延期一周 |
| L0 Python | 8 | 函数、异常、文件、依赖管理 | 同上 |
| L1 Transformer | 10 | Attention、KV Cache、Prefill/Decode | 先看 u2 的 W7 回放 |
| L1 容器与 K8s | 8 | 镜像、探针、资源限制、Service | 先上 u2 或 p3 基础模块 |
| L1 性能与成本 | 4 | TTFT/TPOT、吞吐、每百万 token 成本 | 入班后第一周补齐 |

- 总分 ≥ 60 入班；50~59 入班，但须在 W1 结束前补交一份基线报告；< 50 建议先上 u2。
- **等价能力认定**：提交一个可访问的服务 + 监控截图 + 一份压测报告，助教 30 分钟面谈核验，通过后视为满足 u2 前置。

**环境**：GPU 由课程云实验室提供（A10 / L20，24~48G），每人每周 10 小时，单卡为主，多卡实验 2 小时需预约。本地只需浏览器与 VS Code，不需要安装 CUDA。

---

## 4. 可验证目标

结课时，学员必须能独立完成以下动作（对应 L2-A 与 L3 验收标准）：

1. 用 vLLM 起一个 OpenAI 兼容服务，锁定镜像 tag，README 可被他人 30 分钟复现；
2. 设计并发梯度压测，报告 TTFT、TPOT、P95/P99、吞吐与错误率，并判断瓶颈在 Prefill 还是 Decode；
3. 算清显存账（权重、KV Cache、激活、碎片），给定 `max_model_len` 与并发反推所需显存；
4. 完成至少 3 种量化方案对比，给出吞吐—精度—成本三角结论；
5. 用投机解码做出可复现的加速实验，说明接受率、加速比与不适用场景；
6. 起一个 TP=2 的多卡服务，解释扩展效率与通信开销，并做最小路由与故障转移；
7. 在 K8s 上部署推理服务，配置 GPU 资源、探针、弹性与回滚；
8. 复现并修复 4 类故障（OOM、KV 打爆、超时、调度死锁），留下定位路径与防复发措施；
9. 用 10 分钟讲清架构、瓶颈、取舍与数据，扛住 5 轮追问。

**不包含**：CUDA kernel 开发、模型训练与微调、K8s 源码级原理、RDMA/IB 调优（只做概念认知）。

---

## 5. 模块大纲

| 周 | 主题 | 关键内容 | 实验 | 产出 |
|---|---|---|---|---|
| W1 | 岗位对标与基线测评 | JD 拆解、能力雷达、SLO 口径、基线部署与指标采集 | Lab1 | 基线报告 + 环境自检 |
| W2 | vLLM 部署与 OpenAI 兼容接口 | 引擎参数、接口契约、流式输出、健康检查、优雅退出 | Lab1 | 可复现部署仓库 |
| W3 | 压测方法与 TTFT/TPOT/吞吐 | 压测设计、warmup、并发梯度、客户端瓶颈、指标口径 | Lab2 | 压测报告 v1 |
| W4 | 显存、KV Cache、Continuous Batching | 显存构成、KV 公式、分页、chunked prefill、调度参数 | Lab3 | 显存账本 |
| W5 | 量化（INT8/FP8/AWQ/GPTQ）与精度评测 | 量化原理、卡型支持、评测集设计、掉点归因 | Lab4 | 量化选型报告 |
| W6 | 投机解码与调度策略 | draft model / ngram、接受率、调度策略、SLO 权衡 | Lab5 | 加速实验报告 |
| W7 | 多卡 TP/PP 与路由 | TP/PP 切分、通信开销、扩展效率、实例路由与健康检查 | Lab6 | 多卡部署 + 路由 |
| W8 | K8s GPU 调度与弹性 | Device Plugin、资源声明、探针、HPA/队列、灰度与回滚 | Lab7 | K8s 推理服务 |
| W9 | 故障演练 | OOM、KV 打爆、超时级联、调度死锁；现象、定位、修复、防复发 | Lab8 | 故障演练手册 |
| W10 | 监控、容量规划与成本 | DCGM/Prometheus 指标、SLO 拐点、扩容策略、每百万 token 成本 | Capstone | 容量与成本模型 |
| W11 | 简历、项目包装与 20 道面试题 | STAR 改写、指标口径、20 题分组演练、追问对抗 | Capstone | 简历 + 题库 |
| W12 | 结业答辩 | 10 分钟讲解 + 10 分钟追问、互评、复盘 | Capstone | 作品集 + 答辩 |

**每周节奏**：1 次直播（2h，机制 + 演示）+ 1 次答疑（1h）+ 实验 7~9h，合计 10~12h；作业当周提交，逾期 3 天内按 80% 计分。

### 5.1 系统架构：从单机推理到可上线服务

一个“能被追问三层还不崩”的推理服务，要同时管好六个面：

| 面 | 核心问题 | 关键指标/产物 | 对应周次 |
|---|---|---|---|
| 请求链路 | 一次请求排队、Prefill、Decode 各花多久 | TTFT、TPOT、P95/P99、排队时长 | W3 |
| 显存 | 权重 + KV + 激活 + 碎片还能撑多少并发 | KV 账本、并发上限、安全余量 | W4 |
| 计算效率 | 批处理、chunked prefill、量化、投机值不值 | 吞吐、接受率、精度掉点 | W5、W6 |
| 多卡 | TP/PP 的扩展效率与通信代价 | 扩展效率、通信占比、路由 | W7 |
| 平台 | 调度、探针、弹性、灰度、回滚 | 部署清单、HPA 指标、回滚脚本 | W8 |
| 运营 | 监控、容量、成本、故障 | 五类指标、成本模型、Runbook | W9、W10 |

**一句话**：性能不是“调一个参数”，而是六个面同时成立。任何一个面断了，另外五个的优化都白做。

### 5.2 关键技术微观拆解

#### (1) 可信基线：为什么先有基线再谈优化

- 基线 = 固定模型、输入长度分布、并发、warmup、采样窗口后测到的一组数；换掉任一条件就不叫基线。
- 口径：`TTFT`（首 token 延迟）与 `TPOT`（每输出 token 间隔）必须分开统计；`吞吐` 与 `达标吞吐（Goodput）` 也要分开——后者只算满足 SLO 的请求。
- 客户端陷阱：压测机 CPU/连接池先饱和，会把“客户端瓶颈”误判成“服务端上限”。先看压测机。

#### (2) KV Cache 显存账：并发上限的物理约束

`每 token KV 字节 = 2 × 层数 × KV head 数 × head_dim × 精度字节`。乘 2 是 K 和 V 各一份。

- 总 KV = 每 token 字节 × 并发 × 上下文长度；
- 可用显存 = 卡容量 − 权重 − 激活 − 框架开销 − 安全余量；
- 理论并发 = 可用显存 ÷（每 token 字节 × 上下文）。

**结论**：上下文翻倍，KV 翻倍；量化省的是权重与带宽，KV 大头要靠并发与上下文管理。账本与实测误差应 < 15%，否则先查口径。

#### (3) 连续批处理与调度：吞吐与尾延迟的拔河

- 静态批要等最慢的请求；连续批处理（continuous batching）一有请求完成就补位，吞吐显著提升，但尾延迟可能变差；
- `max_num_seqs` 限制同时在跑的请求数，是尾延迟的刹车；
- chunked prefill 把长 Prefill 切片，避免它长时间独占算力、拖慢 Decode。

#### (4) 量化：省显存必须和质量一起验收

- AWQ/GPTQ 4bit 通常省约 50%~65% 权重显存，但掉点因模型、校准集、任务而异；
- FP8 需要 Ada/Hopper 支持，通常精度损失小于 4bit；
- **验收底线**：同一 prompt 集、同一并发，同时报吞吐、显存、精度掉点与失败样本；只报“显存降了”视为未完成。

#### (5) 投机解码：收益来自接受率与低并发

- 用小 draft model 或 ngram 先猜若干 token，再由主模型并行校验；接受率高才加速；
- 高并发下主模型本就有足够 batch，draft 的额外成本会吃掉收益；
- 报告必须给出接受率、加速比、draft 成本与“不适用场景”。

#### (6) 多卡 TP/PP：模型装得下 ≠ 服务更划算

- TP 把单层切到多卡，单请求延迟可能下降，但每层都要 AllReduce，通信开销随卡数上升；
- PP 把层分段，产生流水气泡，微批太小气泡会吞掉收益；
- 无 NVLink 的跨卡/跨节点链路会成为瓶颈——先 `nvidia-smi topo -m` 看拓扑，再决定并行维度。

#### (7) K8s GPU 调度：声明、探针与弹性

- GPU 资源用 `nvidia.com/gpu` 声明；Device Plugin 负责把设备暴露给调度器；
- `requests` 影响可调度性，`limits` 是运行时上限，GPU 一般二者相等；
- HPA 别用 CPU 指标扩推理服务，要看队列深度或 TPOT P95；冷启动要算进 SLO。

#### (8) 监控、容量与成本

- 五类指标：GPU 利用率、显存、队列长度、TTFT、错误率；
- SLO 拐点：并发继续加、P95 开始陡升的那个点，就是单实例的实际承载上限；
- 成本：`每百万 token 成本 =（卡小时单价 × 卡数）÷（有效吞吐 × 利用率）× 1e6`，必须含闲置与失败重试。

### 5.3 代码样例（可运行，中文注释）

> 完整脚本与 `bench.py / kv_memory.py / cost.py` 见课程代码页（`/courses/u3-employment-camp/code`），以下为核心片段。

#### 样例 1：KV 显存账（CPU 可跑）

```python
# kv_memory.py —— 给定上下文与并发，估算 KV 总显存与理论并发上限
# 用法：python kv_memory.py --context 8192 --concurrency 32
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--layers", type=int, default=28)
    ap.add_argument("--kv_heads", type=int, default=4)
    ap.add_argument("--head_dim", type=int, default=128)
    ap.add_argument("--context", type=int, default=8192)
    ap.add_argument("--concurrency", type=int, default=32)
    ap.add_argument("--weights_gib", type=float, default=4.5)   # AWQ 4bit 的 7B
    ap.add_argument("--gpu_gib", type=float, default=24.0)
    a = ap.parse_args()
    per_token = 2 * a.layers * a.kv_heads * a.head_dim * 2       # FP16 的 K/V
    kv = per_token * a.concurrency * a.context / 1024**3
    free = a.gpu_gib - a.weights_gib - 1.5                       # 留激活与框架开销
    print(f"每 token KV = {per_token/1024:.1f} KiB")
    print(f"并发 {a.concurrency} × 上下文 {a.context} → KV ≈ {kv:.2f} GiB")
    print(f"扣除权重后的可用 ≈ {free:.1f} GiB → 理论上限 ≈ {max(0,int(free*1024**3/per_token/a.context))} 请求")

if __name__ == "__main__":
    main()
```

#### 样例 2：压测结果汇总（把原始数据变成结论）

```python
# summarize.py —— 读 CSV（并发,ttft_ms,tpot_ms,ok）输出 P50/P95 与错误率
# 用法：python summarize.py results.csv
import csv, sys

rows = list(csv.DictReader(open(sys.argv[1], encoding="utf-8")))
def pct(xs, p):
    xs = sorted(xs); return xs[min(len(xs)-1, int(len(xs)*p))]

for conc in sorted({int(r["concurrency"]) for r in rows}):
    sub = [r for r in rows if int(r["concurrency"]) == conc]
    ok = [r for r in sub if r["ok"] == "1"]
    ttft = [float(r["ttft_ms"]) for r in ok]
    tpot = [float(r["tpot_ms"]) for r in ok]
    err = 1 - len(ok) / len(sub)
    print(f"并发 {conc:>3}  错误率 {err:>5.1%}  TTFT P50/P95 {pct(ttft,.5):.0f}/{pct(ttft,.95):.0f}ms  "
          f"TPOT P50/P95 {pct(tpot,.5):.1f}/{pct(tpot,.95):.1f}ms")
print("结论写法：先指拐点，再说瓶颈在 Prefill 还是 Decode，最后给容量建议")
```

#### 样例 3：K8s GPU 推理服务（探针 + 弹性）

```yaml
# infer.yaml —— GPU 资源、就绪探针、HPA 看队列而不是 CPU
apiVersion: apps/v1
kind: Deployment
metadata: {name: infer}
spec:
  replicas: 2
  selector: {matchLabels: {app: infer}}
  template:
    metadata: {labels: {app: infer}}
    spec:
      containers:
        - name: vllm
          image: vllm/vllm-openai:v0.11.0
          args: ["--model", "Qwen/Qwen2.5-7B-Instruct", "--quantization", "awq",
                 "--max-model-len", "8192", "--max-num-seqs", "64"]
          resources:
            limits: {nvidia.com/gpu: "1", memory: "24Gi"}
            requests: {nvidia.com/gpu: "1", memory: "24Gi"}
          readinessProbe: {httpGet: {path: /v1/models, port: 8000}, initialDelaySeconds: 60, periodSeconds: 10}
          livenessProbe:  {httpGet: {path: /health, port: 8000}, initialDelaySeconds: 120, periodSeconds: 20}
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: {name: infer}
spec:
  scaleTargetRef: {apiVersion: apps/v1, kind: Deployment, name: infer}
  minReplicas: 2
  maxReplicas: 8
  metrics:
    - type: Pods
      pods:
        metric: {name: vllm_num_requests_waiting}   # 队列深度，不是 CPU
        target: {type: AverageValue, averageValue: "4"}
```

#### 样例 4：故障演练记录模板（可直接抄）

```markdown
# 故障演练：#03 超时级联
- 触发：把上游超时从 30s 改成 2s，并发 32 持续 5 分钟
- 现象：P99 从 1.8s 升到 6s，错误率 12%，网关出现 504
- 观测：`vllm:num_requests_waiting` 持续 > 20；客户端连接数打满
- 定位路径：看网关超时 → 看服务端队列 → 看客户端连接池
- 根因：超时预算没预留排队时间；客户端未限制并发
- 修复：超时分层设置（网关 > 客户端 > 下游），加连接池上限
- 防复发：超时预算写进 SLO 文档；压测加入“下游变慢”场景
- 耗时：定位 18 分钟，修复 12 分钟
```

### 5.4 业界实践（真实可查，注明口径）

- **vLLM / SGLang / TensorRT-LLM**：PagedAttention、RadixAttention、in-flight batching 的公开实现；各自文档的性能页给出了参数与限制，引用时必须注明卡型与模型。
- **NVIDIA Triton / DCGM**：GPU 指标采集与推理服务监控的官方工具链。
- **Kubernetes HPA**：自定义指标扩缩容的官方机制；推理服务应基于队列/延迟而不是 CPU。
- **SRE / SLO**：Google SRE 手册的 SLI/SLO 与告警方法，是“达标吞吐”与“拐点”讨论的行业基础。
- **量化与投机**：GPTQ / AWQ / Speculative Decoding 论文给出方法与典型收益，但收益随模型与并发变化——报告写自己测到的数。

**使用原则**：框架文档是“能跑通”的最短路径；课程给你的是对照实验、口径与验收标准。

### 5.5 测试与验收（命令 + 检查清单）

**上线前必跑**

```bash
curl -s http://127.0.0.1:8000/v1/models | python -m json.tool   # 服务活着
curl -s http://127.0.0.1:8000/metrics | grep -E "num_requests|preempt|gpu_cache"  # 队列/抢占/KV
nvidia-smi --query-gpu=memory.used,utilization.gpu --format=csv -l 1              # 显存与 SM
```

**验收检查清单（与 6.4 生产级上线清单配合使用）**

| # | 检查项 | 通过标准 |
|---|---|---|
| 1 | 基线可复现 | 同参数重跑 3 次，P95 波动 < 10% |
| 2 | 指标口径 | TTFT/TPOT 分开；warmup 不计入；有分母 |
| 3 | 单变量 | 一次只改一个参数，结论可归因 |
| 4 | 量化验收 | 吞吐 + 显存 + 精度掉点 + 失败样本四列齐全 |
| 5 | 多卡对照 | 扩展效率与通信占比有数据，能解释非线性 |
| 6 | 故障证据 | 四类故障有复现脚本、日志、时间线与防复发 |

### 5.6 常见坑与排障清单（照着查，不用猜）

| 现象 | 最可能原因 | 排查动作 | 处理 |
|---|---|---|---|
| TTFT 高但 TPOT 正常 | 排队 / Prefill 长 / 前缀未命中 | `/metrics` 看 waiting；对比 prefix cache 开关 | 限 `max-num-seqs`、开前缀缓存、缩短输入 |
| TPOT 抖动大 | 抢占、批太大、客户端瓶颈 | 看 `num_preemptions`；看客户端 CPU | 降并发、加 KV 余量、先排除客户端 |
| 吞吐上不去 | 客户端连接池/CPU 饱和 | 压测机 `top`、连接数 | 扩容压测机、连接复用、warmup |
| 加卡不提速 | batch 没放大、通信占比高 | 看 step time 与 NCCL 带宽 | 同步放大 global batch；换并行维度 |
| 量化后答非所问 | 校准集不匹配、4bit 太激进 | 同 prompt 集对比 FP16 | 换校准集、改 AWQ、回退 8bit |
| 灰度期间 5xx | readiness 没配 / 冷启动慢 | `kubectl describe pod` 看 events | 加 readiness + startupProbe |
| 扩容不触发 | HPA 用 CPU 指标 | 查 HPA metrics | 改队列深度 / TPOT 指标 |
| 成本算不清 | 只用分配量不用使用量 | 看 DCGM 利用率积分 | 区分“分配”与“使用”，含闲置 |

**排障顺序**：客户端先证伪 → 服务端队列与抢占 → 显存与 KV → 多卡通信 → 平台调度。**先排除前三层，再动模型与服务代码。**

### 5.7 扩展阅读与工具链

- **文档**：vLLM（[docs.vllm.ai](https://docs.vllm.ai/en/latest/)）、SGLang（[docs.sglang.ai](https://docs.sglang.ai/)）、TensorRT-LLM（[github.com/NVIDIA/TensorRT-LLM](https://github.com/NVIDIA/TensorRT-LLM)）、Kubernetes（[kubernetes.io/zh-cn/docs](https://kubernetes.io/zh-cn/docs/)）。
- **论文**：PagedAttention（[arXiv:2309.06180](https://arxiv.org/abs/2309.06180)）、RadixAttention（[arXiv:2312.07104](https://arxiv.org/abs/2312.07104)）、GPTQ（[arXiv:2210.17323](https://arxiv.org/abs/2210.17323)）、AWQ（[arXiv:2306.00978](https://arxiv.org/abs/2306.00978)）、Speculative Decoding（[arXiv:2211.17192](https://arxiv.org/abs/2211.17192)）。
- **工具**：`vllm bench serve`、`genai-perf`、`nvidia-smi dmon`、DCGM Exporter、`promtool check rules`、`k6` / `locust`。
- **建议的下一步**：把 W10 的成本模型和 W11 的面试题连起来——用一组真实数据讲清“为什么选这个方案、代价是什么、边界在哪”，这就是作品集最有说服力的一页。

---

## 6. 实验与结业项目

### 6.1 八个实验（必做）

| 实验（周次） | 任务 | 验收标准 | 常见坑 |
|---|---|---|---|
| Lab1（W1~W2） | 用 vLLM 部署 7B + AWQ，跑通 `/v1/models` 与 `/v1/chat/completions` | 镜像 tag 锁定；他人按 README 30 分钟复现；有健康检查与优雅退出 | 用 `latest`；不设 `max_model_len` 导致默认值 OOM；密钥写进镜像 |
| Lab2（W3） | 并发 1/8/32/64 四档压测，每档 warmup 30s、采样 ≥3 分钟 | 报告 TTFT/TPOT/P95/P99/QPS/错误率；结论能指出瓶颈在 Prefill 还是 Decode | 只测单请求；压测客户端先成瓶颈；把总时长当 TTFT；不控变量 |
| Lab3（W4） | 算 KV 显存账并实测校准，对比 Continuous Batching 开与关 | 账本与实测误差 < 15%；能解释碎片与预留；给出安全余量建议 | 漏乘 2（K 和 V）；把显存当常量；忽略框架预分配 |
| Lab4（W5） | FP16、AWQ、GPTQ、FP8（卡支持则做）至少 3 组对比 | 同并发、同 prompt 集；表格含吞吐、TTFT、显存、精度掉点与选型结论 | 不同 prompt 直接比；量化后不重测精度；把加载失败当量化失败 |
| Lab5（W6） | 用 draft model 或 ngram 做投机解码，测接受率与加速比 | 有同基线对比；加速比 < 1 时能解释原因；给出适用与不适用场景 | 不算 draft 成本；只测低并发；忽略输出一致性抽检 |
| Lab6（W7） | TP=2 起 7B，对比 TP 与 PP，做两实例轮询/最短队列路由 | 有扩展效率数据；能解释通信瓶颈；路由含健康检查与故障转移 | 期待无 NVLink 时线性扩展；TP 后不改 batch 参数；路由不打健康检查 |
| Lab7（W8） | K8s 部署 + GPU 资源声明 + 探针 + 弹性 + 回滚 | 滚动更新零 5xx；扩容触发有记录；回滚 < 2 分钟 | 没配 readiness 导致流量打空；只写 limits 不写 requests；用 CPU 指标做 HPA |
| Lab8（W9） | 四类故障演练：OOM、KV 打爆、超时级联、调度死锁 | 四份演练记录齐全；有一个自动化复现脚本；平均定位时间有记录 | 重启了事不留证据；不看 events 与 dmesg；没有防复发项 |

**统一约束**：全部实验使用 7B 级模型 + 量化（AWQ 4bit 或 FP8），禁止跑 70B 全精度；镜像与依赖由课程锁定，不自行升级 CUDA 相关包。

**GPU 预算（每人每周 10h）**：Lab1 1h、Lab2 1.5h、Lab3 1h、Lab4 1.5h、Lab5 1h、Lab6 2h（多卡，需预约）、Lab7 0.5h、Lab8 1.5h。

### 6.2 故障演练要求

至少覆盖 3 类故障，本课统一做 4 类。每类必须留下固定模板的记录：触发条件、现象、观测信号、定位路径、根因、修复动作、防复发措施、耗时。只写“重启后恢复”的作业按 0 分计。

演练在隔离命名空间内进行，禁止在共享集群主节点上制造 OOM；每次演练前先确认配额与回滚路径，演练后清理残留进程与显存。

### 6.3 结业项目

**题目**：任选一个真实业务场景（客服问答、代码补全、文档摘要），交付一个“可上线”的推理服务。

**必须包含**：部署仓库与 README；压测报告（含基线）；故障演练手册（≥3 类）；至少 3 项优化及前后对比；每百万 token 成本模型；10 分钟讲解 + 20 道面试题答案；一页复盘（三个做得好、两个没解决、下一步）。

**明确不接受**：只有截图没有仓库；只有 notebook 没有服务；没有基线只有“优化后”数据；指标口径前后不一致。

**作品集三件套**：① 可复现的部署仓库（README + 镜像 tag + 一键脚本）；② 有基线的压测与优化报告（数据可查）；③ 故障演练手册（现象、定位、修复、防复发）。三件套缺一，答辩按不及格处理。

### 6.4 生产级上线检查清单（结业前逐项打钩）

- [ ] 镜像与依赖版本锁定，README 能在干净机器复现
- [ ] 有 `/healthz` 与 `/readyz`，探针失败不会接流量
- [ ] 有优雅退出，滚动发布期间无 5xx
- [ ] `max_model_len`、`max_num_seqs`、`gpu_memory_utilization` 有明确取值理由
- [ ] KV Cache 显存账与实测误差 < 15%，留有 ≥10% 余量
- [ ] 压测覆盖至少 4 档并发，记录 TTFT/TPOT/P95/P99/吞吐/错误率
- [ ] 量化方案有精度评测与掉点结论，不是“能跑就行”
- [ ] 有每百万 token 成本，且知道 SLO 拐点在哪
- [ ] 四类故障有复现脚本、定位路径与防复发措施
- [ ] 监控有 GPU 利用率、显存、队列长度、TTFT、错误率五类指标
- [ ] 有回滚方案，且真实演练过一次
- [ ] 有扩容触发条件与单实例承载上限的估算依据
- [ ] 讲解能在 10 分钟内说清问题、方案、数据、代价、局限

---

## 7. 考核与结业

| 项目 | 权重 | 评分要点 |
|---|---|---|
| 作业/实验（8 次） | 30% | 是否跑通、是否可复现、是否有数据与结论、工程规范 |
| 结业项目 | 45% | 按 `CURRICULUM.md` 6.3 五项 rubric，各 9 分 |
| 答辩 | 25% | 10 分钟讲解、追问应对、取舍解释、局限认知 |

- 及格线：65 分；缺勤超过总直播次数的 1/3 不予结业。
- 开班人数 ≥20；不足则顺延至下一期，已缴费学员可选择全额退款或改期。
- 出勤以直播签到为准，看回放不计入出勤。
- 作业逾期：3 天内补交按 80% 计分，超过 3 天按 0 分；实验可重做一次，取最高分。
- 未通过：结业后 6 个月内可免费重读一次（仅一次）。
- 证书：结业证书，注明“非学历教育、非职业资格证书、不构成就业或薪资承诺”。

---

## 8. 交付物清单

**给学员**

- 12 周讲义（Markdown + PDF）与每周演示录屏
- 12 周学习地图 / 每周任务卡（`u3-weekly-map.md`，每周目标/必做/产出/验收）
- 8 个实验手册、起始代码、验收 rubric、常见坑清单
- 结业项目模板仓库（含 Dockerfile、K8s manifests、压测脚本、报告模板）
- 20 道面试题及分组解析、10 分钟讲解提纲模板
- 每周作业讲评纪要（匿名展示及格版、优秀版与典型反例）
- 环境自检脚本、故障排查 FAQ、成本计算表
- 回放（12 个月）

**给讲师/助教**

- 讲师版讲义（讲解要点、时间分配、演示 checkpoint）
- 实验参考答案与评分表、故障演练标准答案
- 学员进度看板与掉队预警名单（连续两周未交作业）
- 每期更新的高频问题库与真实故障案例（脱敏）

---

## 9. 首课 90 分钟逐段脚本

> 目标：让学员第一天就看到“演示级”和“生产级”的差距，并知道自己 12 周后要交出什么。

| 时间 | 环节 | 内容 | 讲师动作 |
|---|---|---|---|
| 0~5 | 开场 | 真实履历、课程规则、答疑时间、群规 | 不吹背景，只讲做过的系统 |
| 5~15 | 岗位对标 | 拆 3 条真实 JD，标出本课覆盖与不覆盖的关键词 | 让学员在聊天区打出“自己最缺的一项” |
| 15~30 | 差距演示 | 同一个 7B 服务：默认参数 vs 调优后，现场看 TTFT 与吞吐 | 提前录屏备份，防止网络抖动 |
| 30~42 | 数据拆解 | 解释刚才的差异来自哪里：批处理、KV 余量、chunked prefill | 只讲因果，不堆参数名 |
| 42~55 | 课程地图 | 12 周路线、8 个实验、三件套作品、考核权重 | 明确“不教什么”，降低预期偏差 |
| 55~70 | 动手 | 学员跑环境自检脚本，访问课程基线服务并提交截图 | 助教收集失败案例，现场解决 2~3 个 |
| 70~80 | 基线作业 | 布置 Lab1：部署 + 记录基线；展示及格版与优秀版 | 强调版本锁定与 README 可复现 |
| 80~86 | 测评复盘 | 讲联考高频错题：KV 显存、TTFT 与 TPOT 的区别 | 把错题关联到 W3、W4 |
| 86~90 | 答疑 | 收集问题，约定答疑与多卡预约方式 | 高频问题记入 FAQ |

**首课成功标准**：≥90% 学员完成环境自检；≥70% 能在直播结束前访问到课程基线服务；全员知道 W1 的交付物与截止时间。

---

## 10. 讲师提示

- **先给差距，再给方法**。首课不铺垫 12 周大纲，先用同一服务的两组数据把“演示级 vs 生产级”打出来。
- **每周只留一个必须记住的结论**。W3 是“没有基线的优化都是猜”，W4 是“显存是算出来的，不是试出来的”，W9 是“不能复现的故障等于没修”。
- **压测先排除客户端瓶颈**。学员报“QPS 上不去”时，先看压测机 CPU 与连接数，别急着改服务端。
- **统一 7B + 量化**。有人提出跑 70B，直接把 GPU 配额与成本表贴出来，不做例外。
- **故障演练必须留证据**。要求提交 events、日志片段、监控截图与时间线，否则不予验收。
- **答辩要真追问**。至少问三层“为什么”，让学员提前适应面试压力；但追问对事不对人。
- **对掉队学员早干预**。连续两周未交作业就 1v1，别等到 W10 才发现做不完。
- **合规**：任何时候都不说“学完就能找到工作”，只说“你会有这三个作品和这套表达”；不承诺薪资、不承诺内推结果。
