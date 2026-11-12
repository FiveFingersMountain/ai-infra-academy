# 完整讲义与学习安排 · 生产级推理系统设计

> 本页收录刷新后的课程讲义和学习安排。图文阅读、代码运行与实际 GPU / 多卡实验分别进行；讲义中的班型、算力和人工服务安排以购买订单实际约定为准。

[打开本课配套代码与下载](/courses/p2-inference-system/code)

# p2 · 推理优化系统班（10 周）

> 适用版本：vLLM 0.11.x / SGLang 0.5.x / CUDA 12.6 / Kubernetes 1.32 / Prometheus 3.x
> 课程编号：p2 ｜ 总学时：80h ｜ 班型：系统班 10 周，≤40 人 ｜ 价格带：¥6,980~8,980
> 前置：p1 结业，或 6 个月以上推理服务部署经验 + 入学面试
> 上游文档：`CURRICULUM.md` 第 3、4、5、6、7、8、10 节

---

## 1. 课程定位

**一句话**：把“能在单卡上把 vLLM 跑起来”的人，训练成“能对一条推理业务线的延迟、成本和稳定性负责”的工程师。

p1 解决的是单点问题：怎么把吞吐提上去、把延迟压下来。p2 解决的是系统问题：当模型要上多卡、要灰度、要扩缩容、要被别人 7×24 接管时，你怎么证明它不会在峰值崩、不会在月底账单上失控。

本课针对在职工程师最常被追问的三件事：

1. 单卡 demo 很顺，一上多卡就变慢，说不清是带宽、并行策略还是批处理的问题；
2. 压测报告只有平均延迟，线上一到 P99 抖动就找不到根因；
3. 能报出“每百万 token 成本”，但说不出这个数字由哪些参数决定、扩一张卡能换回多少。

结课时，学员交付的是一套**可部署、可灰度、可回滚、可监控、可算账**的多卡推理服务，而不是一个 notebook。

**在整棵树里的位置**：L2 方向 A 的主干课，L3 作品层。它是 p1 的系统化延伸，也是 p4 的合法入口之一（需通过 p4 技术面试）。

---

## 2. 适合与不适合

### 适合

- 1~3 年经验，已经独立部署过至少一个线上推理服务，能看懂 vLLM 启动参数；
- 会单卡部署，但没做过 TP/PP、多模型混部、灰度发布与容量规划；
- 被问过“为什么 P99 抖”“为什么扩容后更慢”“为什么成本降不下来”，答不上来；
- 能保证每周 8~10 小时（3h 直播 + 1h 答疑 + 5~7h 实验）。

### 不适合

- 没有部署过任何推理服务、分不清 TTFT 与 TPOT 的人 → 先上 p1；
- 主要想做 RAG、Agent、应用编排的人 → 本课不教应用层；
- 没有 Linux、容器、基础网络排障能力的人 → 实验会全程卡在环境上；
- 希望“学完保证跳槽 / 保证涨薪”的人 → 本课只交付能力与作品，不做任何结果承诺。

**一句话判断**：如果你能独立回答“这套服务峰值要几张卡、坏一张会怎样、每月多少钱”，说明你已经具备结业水平，不必报名；如果三个问题里有两个答不上来，这门课就是为你设计的。

---

## 3. 前置与入学测评

**硬性前置（二选一）**

1. p1 结业，并提交一份自己的优化报告（有基线、有对比、有成本换算）；
2. 6 个月以上推理服务部署经验，且通过 30 分钟入学面试。

**入学面试（30 分钟，线上）**

| 模块 | 形式 | 考察点 | 通过线 |
|---|---|---|---|
| 部署经验 | 追问项目 | 模型、卡型、并发、峰值 QPS、上线方式 | 能说清自己做了什么，不冒领 |
| 排障思路 | 场景题 | P99 抖动、OOM、吞吐突然减半，先看什么 | 有分层排查顺序，不是瞎试参数 |
| 指标口径 | 口述 | TTFT/TPOT/吞吐/错误率怎么测、怎么算 | 知道平均值会骗人，会看分位数 |
| 成本意识 | 估算题 | 给定卡价与利用率，估每百万 token 成本 | 公式基本正确，允许 20% 误差 |

- 面试不考八股，不考手撕代码；答不出可以换题，两次机会。
- 未通过：建议先上 p1，或按面试反馈补 4~6 周后再申请。
- 环境要求：不需要本地 GPU；云实验以 A10/L20（24~48G）为主，每人每周 14h，多卡窗口需预约。

---

## 4. 可验证目标

结课时，学员必须能独立完成以下动作：

1. 为一个推理业务写出可执行的 SLO：TTFT、TPOT、P99、错误率、可用性，并说明取值依据；
2. 解释 vLLM/SGLang 的调度、连续批处理、PagedAttention、chunked prefill、prefix caching 对延迟与吞吐的影响；
3. 给定模型与卡型，算出权重、KV Cache、激活与碎片各占多少显存，并给出并发上限；
4. 完成一次量化选型：精度回归、吞吐对比、失败样本分析，能说清“什么场景不能用”；
5. 配出 TP/PP/EP 的一种可行组合，读懂 NCCL 日志与通信瓶颈，能解释为什么不再加卡；
6. 用网关实现灰度、限流、路由与多模型混部，并完成一次真实回滚；
7. 写出含峰值 QPS、卡数、冗余、成本与风险的容量报告，并能被追问 10 分钟不崩。

**不包含**：CUDA kernel 开发、模型结构创新、训练与微调、K8s 调度器源码。

---

## 5. 模块大纲

| 周次 | 主题 | 关键内容 | 实验 | 产出 |
|---|---|---|---|---|
| W1 | 服务架构与 SLO 定义 | 请求链路、同步/流式、TTFT/TPOT/Goodput、SLO 与错误预算、容量单位 | Lab1：给一个真实业务定 SLO 并压出基线 | SLO 文档 + 基线报告 |
| W2 | vLLM/SGLang 内部机制 | 调度器、连续批处理、PagedAttention、chunked prefill、prefix caching、投机解码 | Lab2：逐项改参数，做单变量对照 | 参数影响矩阵 |
| W3 | 显存与 KV Cache 治理 | 权重/激活/碎片账、KV 分页、抢占与换出、并发上限、长上下文代价 | Lab3：压到 OOM，再复现抢占与恢复 | 显存预算表 |
| W4 | 量化与精度回归 | AWQ/GPTQ/FP8/INT8、校准集、精度评测、失败样本、量化后的吞吐收益 | Lab4：同一模型三档量化对比 | 量化选型报告 |
| W5 | 多卡 TP/PP/EP 与通信 | 张量/流水/专家并行、NVLink 与 PCIe、NCCL、TPOT 与卡数关系 | Lab5：TP=1/2/4 压测 + NCCL 日志分析 | 并行策略对比 |
| W6 | 网关、路由与多模型混部 | 网关职责、权重灰度、A/B、按 token 限流、模型路由、冷启动与排队 | Lab6：灰度 10%→50%→100%，中途回滚 | 网关配置 + 灰度记录 |
| W7 | 弹性伸缩与容灾 | HPA/KEDA 指标选择、扩容冷启动、副本故障、跨可用区、降级与熔断 | Lab7：注入副本故障与流量突增 | 容灾演练记录 |
| W8 | 可观测性与容量规划 | 指标/日志/追踪、P99 分解、排队时长、压测方法、容量模型 | Lab8：做看板 + 完成容量计算题 | 监控看板 + 容量报告初稿 |
| W9 | 成本、多租户与配额 | 每百万 token 成本、GPU 小时、利用率、配额与公平性、账单归因 | Lab9：给三个租户设计配额与账单 | 成本模型 + 配额方案 |
| W10 | Capstone 答辩 | 架构复盘、数据复核、失败案例、答辩与互评 | Capstone 终审 | 生产级服务 + 答辩 |

**每周节奏**：1 次直播（3h，机制 + 演示 + 拆解）+ 1 次答疑（1h）+ 实验（5~7h）。实验当周提交，逾期 3 天内按 80% 计分。

**为什么这样排**

- 前 4 周只做单机单卡，把 SLO、显存、量化三块地基打牢，避免“多卡掩盖了单机问题”；
- 第 5 周才引入多卡，此时学员已有基线，能看出通信与并行的真实代价；
- 最后 5 周全部围绕“上线之后”：灰度、容灾、监控、成本，这才是 p2 与 p1 的分水岭。

### 5.1 系统架构：推理业务端到端视图

**宏观视图**：p1 管“一个引擎怎么快”，p2 管“一群引擎怎么可靠、可控、可算账”。

```text
外部流量（App / Web / Agent）
   │ HTTPS / WSS
   ▼
① 入口网关（Layer7）：TLS、鉴权、按 token 限流、超时/重试、熔断
   │  按模型 + 租户 + 场景路由
   ▼
② 模型路由层：模型 → 副本组；权重灰度 / A-B
   ▼
③ 推理副本组（Deployment + HPA/KEDA）
   ├─ 副本 1：vLLM 引擎（TP/PP/EP 多卡）
   ├─ 副本 2：vLLM 引擎
   └─ 副本 N：弹性伸缩（冷启动要预算）
   ▼
④ GPU 节点池（A10 24G / L20 48G；显存 + 算力 + 网络三约束）
   ▼
⑤ 可观测：Prometheus 指标 / 日志 / 追踪 → 分级告警
   ▼
⑥ 治理：配额、计费、审计（第 9 周展开）
```

**三个容易混淆的“系统层”**：

- **网关 ≠ 引擎**：网关只做流量治理（TLS/限流/路由/灰度），不装模型；改网关不重启模型，改引擎才重启；
- **副本组 ≠ 一个 Pod**：副本组是 Deployment 下的多个 Pod，HPA 扩缩的是 Pod 数；
- **扩容 ≠ 加卡**：加副本（水平）与加 TP 卡（单实例垂直）是两种手段，成本与效果完全不同。

**必须记住的一句话**：**扩容冷启动（模型加载）是 SLO 的一部分**——副本从 1 到 2 不是瞬间完成，这段时长必须写进容量报告。

### 5.2 关键技术微观拆解

#### (1) 多卡并行：TP / PP / EP 与通信账

| 并行 | 切什么 | 通信模式 | 典型场景 |
|---|---|---|---|
| TP 张量并行 | 每个权重矩阵按行/列切分 | 每层 2 次 AllReduce（NVLink 快） | 单卡放不下模型 / TPOT 不达标 |
| PP 流水并行 | 按层切分，micro-batch 流水 | P2P send/recv；bubble = (p-1)/(m+p-1) | 跨节点大模型 |
| EP 专家并行 | MoE 的专家分发到不同卡 | All-to-All | Mixtral / DeepSeek / Qwen-MoE |

- **TP 的收益**：显存 ÷ 卡数；但 TPOT 有通信/计算比，TP=8 时通信常成瓶颈，边际收益骤降；
- **NCCL 日志怎么读**：`P2P` / `ring` / `tree`、NVLink vs PCIe；多卡变慢先看带宽是否掉到 PCIe 档；
- **为什么“加卡不加批”会误判**：batch 不变时 TP=2 只是单请求更快，吞吐未必翻倍；**对比必须在同 batch 下进行**。

#### (2) 调度器与 SLO：排队就是延迟

引擎内部：请求进队列 → 调度器决定本轮批哪些 → 批内共享一次 forward。

```text
并发 L = 到达率 λ × 平均服务时间 W      （Little 定律）
例：QPS=6、单请求 14s → 并发 ≈ 84
```

- **队列长度是 SLO 的第一道防线**：P99 抖动先看队列，再看 GPU；
- **Goodput（有效吞吐）**：满足 SLO 的 token ÷ 总 token；只报吞吐不报 Goodput = 报喜不报忧；
- **对应参数**：`--max-num-seqs`（队列上限）、`--max-queue-delay`、`--enable-prefix-caching`（省 Prefill 时间）。

#### (3) KV Cache 治理与抢占

显存账在系统层的应用（公式见 p1 5.2）：

- 权重（可量化）、KV（随并发与上下文线性涨）、激活、碎片——**四本账分列**；
- 显存不足时引擎行为：拒绝新请求（保稳定）或换出/重算老请求 KV（抢占）；
- **长上下文是显存杀手**：`max-model-len` 直接决定 KV 池上限，调小 = 换更高并发，代价是截断。

#### (4) 量化选型的系统视角

- 校准集 = 你的业务流量分布，不是随便 100 条；
- 精度回归要有**失败样本分析**：掉点集中在长文、代码、数学哪一类；
- 量化 × 并发 × 卡数是**三维联合空间**，容量报告必须联动。

#### (5) 网关与多模型混部

- 网关按模型路由：不同模型进不同副本组，**避免一个坏模型拖垮全部**；
- 混部取舍：共享 GPU 池（省卡，互相抢）vs 按模型独享（稳，贵）；
- 限流粒度：并发限流会误伤长请求，**按 token 预算限流**更公平。

#### (6) 扩缩容指标选择

- **别用 CPU 做推理扩缩容**：推理瓶颈是 GPU 与队列；
- 可用指标：队列深度、TPOT P95、GPU 利用率、请求速率（KEDA `prometheus` trigger）；
- 缩容要**慢半拍**：模型加载重，频繁缩了再扩比不缩更贵。

#### (7) SLO 设计的原理：为什么用 P95/P99 而不是均值

- 延迟分布是长尾（近似幂律），均值会被极端值拉高、掩盖尾部；**P95 才是"大多数用户感受到的速度"**，P99 管"最差情况"；
- **错误预算** =（1 − 可用性 SLO）× 时间：99.9% ≈ 每月 43 分钟，这 43 分钟用于灰度事故、扩容演练等"计划内烧预算"；
- SLO 取值要有依据：业务的 SLI 历史分布（从压测与线上看板取）、业务可接受延迟；
- **Goodput（有效吞吐）**：满足 SLO 的 token 数 ÷ 总 token 数；只报吞吐不报 Goodput = 报喜不报忧。

#### (8) TP 深入：切分方式与通信公式

- TP=2 时每个权重矩阵按列切半，每层计算后需要一次 **AllReduce** 合并部分和；
- 每层通信量 ∝ `hidden_size × batch`；TPOT 里通信占比 = 通信量 ÷（计算量 + 通信量）；
- 直觉推导：hidden=4096 时，TP 从 2→4，每层计算减半但 AllReduce 数据翻倍 → **通信占比上升、边际收益下降**，这就是"为什么 TP=8 常常不比 TP=4 快"；
- 带宽：NVLink（机内，约 900GB/s+）vs PCIe（约 32~64GB/s），TP 跨节点会掉一个量级；
- 诊断：`nvidia-smi topo -m` 看拓扑，`NCCL_DEBUG=INFO` 看实际走的路径（`P2P`/`SHM`）。

#### (9) PP 深入：bubble 与 1F1B 调度

- PP 把层切成 p 段，micro-batch 在段间流水执行；流水启动/排空时有空转，**bubble 比 = (p−1)/(m+p−1)**，m（micro-batch 数）越大气泡越小；
- 训练用 1F1B（前向/后向交替）调度（Megatron 提出）摊平气泡；**推理只有前向，bubble 小得多**；
- 推理侧 PP 的代价：跨段 P2P 通信延迟**叠加进每个 token 的 TPOT**；所以在线推理优先 TP，PP 主要留给"单卡放不下的超大模型"。

#### (10) EP 深入：MoE 的 All-to-All

- MoE 每 token 只激活少数专家，但路由阶段要把 token 按专家重新分发 → **All-to-All** 通信；
- 通信量 ∝ token 数 × 专家副本数；EP 越大，单卡显存越省、all-to-all 越贵；
- 在线推理 MoE 通常限制并发，以控制 all-to-all 规模；DeepSeek / Mixtral 官方技术报告给出 EP 与 batch 规模的关系，可作口径参考。

#### (11) 限流与熔断的原理（网关层）

- **令牌桶**：容量 + 速率两个参数，允许突发；**漏桶**：固定速率输出，绝对平滑；
- 推理专用做法：**按 token 预算限流**——请求的预估输出 token 数扣减额度，比按"请求数"公平（长请求不被短请求饿死）；
- **熔断三态**（closed / open / half-open）：错误率或延迟超阈值 → 熔断（直接失败快）；退避探测（half-open）放少量流量试探，防雪崩。

#### (12) 扩缩容的"反直觉"总结

- HPA 从"指标采样 → 稳定窗口 → 扩容 → 冷启动"全链路是**分钟级**，峰值已经来了才扩容永远滞后；
- 扩太快 → 峰值后又缩 → 模型反复加载（更贵）；扩太慢 → SLO 违约；
- 解法组合：**最小副本兜底** + **预先扩容脚本**（按流量预测提前拉起）+ KEDA 按 Prometheus 队列深度同步扩；
- 扩容决策永远看**队列深度与 TPOT P95**，不看 CPU。

### 5.3 代码样例（可运行，中文注释）

#### 样例 1：容量规划脚本（把 6.3 计算题做成可复用工具）

```python
# capacity.py —— 显存约束 + 吞吐约束 → 卡数与副本数（无需 GPU）
# 用法：python capacity.py --qps 6 --in_tokens 1024 --out_tokens 256
import argparse, math

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--qps", type=float, required=True, help="峰值 QPS")
    ap.add_argument("--in_tokens", type=int, required=True)
    ap.add_argument("--out_tokens", type=int, required=True)
    ap.add_argument("--ttft_s", type=float, default=1.2, help="TTFT 实测/预算（秒）")
    ap.add_argument("--tpot_ms", type=float, default=50.0, help="TPOT（毫秒）")
    ap.add_argument("--out_tok_s", type=float, default=2000.0, help="单卡 batch=32 输出吞吐")
    ap.add_argument("--kv_gib_per_tok", type=float, default=56 / 1024 / 1024,
                    help="每 token KV 显存 GiB；Qwen2.5-7B FP16 ≈ 56KiB")
    ap.add_argument("--weights_gib", type=float, default=14.0)
    ap.add_argument("--overhead_gib", type=float, default=1.5)
    ap.add_argument("--gpu_gib", type=float, default=21.0, help="单卡可用显存")
    ap.add_argument("--util_limit", type=float, default=0.7, help="吞吐水位线")
    a = ap.parse_args()

    w = a.ttft_s + a.out_tokens * a.tpot_ms / 1000.0      # 单请求服务时长
    c = a.qps * w                                          # Little 定律 → 并发
    kv = c * (a.in_tokens + a.out_tokens) * a.kv_gib_per_tok
    mem = a.weights_gib + kv + a.overhead_gib
    cards_mem = math.ceil(mem / a.gpu_gib)                # 显存约束
    out_need = a.qps * a.out_tokens                        # 输出 token 需求
    replicas = max(1, math.ceil(out_need / a.out_tok_s / a.util_limit))
    cards = cards_mem * replicas
    print(f"单请求时长 {w:.1f}s → 并发 ≈ {c:.0f}")
    print(f"KV {kv:.1f} GiB + 权重 {a.weights_gib} + 开销 {a.overhead_gib} = {mem:.1f} GiB")
    print(f"显存约束 → {cards_mem} 卡/副本；输出需求 {out_need:.0f} tok/s → {replicas} 副本")
    print(f"基础方案 {cards_mem}×{replicas} = {cards} 卡；N+1 冗余建议 {cards + cards_mem}~{cards + 2 * cards_mem} 卡")

if __name__ == "__main__":
    main()
```

#### 样例 2：网关权重灰度（Nginx `split_clients`，开源版可用）

```nginx
# canary.conf —— 按用户维度哈希：90% 稳定版 / 10% 金丝雀
split_clients "${remote_addr}${arg_user_id}" $backend {
    90%   10.0.0.11:8000;   # 稳定副本组
    *     10.0.0.12:8000;   # 金丝雀副本组
}

server {
    listen 8443 ssl;
    location /v1/chat/completions {
        proxy_pass http://$backend;
        proxy_set_header X-Canary-Group $backend;   # 透传给后端做日志归因
    }
}
```

> 灰度原则：先按用户维度（保证同一会话不混流），再看业务指标（错误率/TPOT）决定是否加权重；`kubectl rollout` 是另一条按副本的灰度路径，两者可叠加。

#### 样例 3：HPA（按队列深度，而非 CPU）

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: llm-serve-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: llm-serve
  minReplicas: 2
  maxReplicas: 8
  metrics:
    - type: Pods
      pods:
        metric:
          name: llm_queue_depth        # 引擎暴露的队列长度
        target:
          type: AverageValue
          averageValue: 32
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 600   # 缩容慢半拍，防模型反复加载
```

#### 样例 4：压测前 30 秒冒烟

```bash
python bench.py --url http://127.0.0.1:8000 --model <model> --concurrency 4 --requests 16
curl -s http://127.0.0.1:8000/v1/models | head
kubectl get hpa llm-serve-hpa            # 看当前副本与指标
```

> 压测脚本骨架见 p1 讲义 6.3；p2 必须加入**流量形状参数化**（输入/输出长度分布），否则容量结论失真。

#### 样例 5：按 token 预算的令牌桶限流（网关可照抄）

```python
# token_bucket.py —— 按"预估输出 token 数"扣减额度，而不是按请求数一刀切
import time

class TokenBudget:
    def __init__(self, rate_per_s: float, burst: float):
        self.rate = rate_per_s      # 每秒补充的 token 预算
        self.cap = burst            # 桶容量（允许的突发）
        self.tokens = burst
        self.last = time.monotonic()

    def _refill(self):
        now = time.monotonic()
        self.tokens = min(self.cap, self.tokens + self.rate * (now - self.last))
        self.last = now

    def acquire(self, cost: float, timeout_s: float = 10.0) -> bool:
        """尝试获取 cost 个 token 预算；不足则轮询等待直到超时"""
        deadline = time.monotonic() + timeout_s
        while True:
            self._refill()
            if self.tokens >= cost:
                self.tokens -= cost
                return True
            if time.monotonic() >= deadline:
                return False
            time.sleep(0.01)

if __name__ == "__main__":
    tb = TokenBudget(rate_per_s=1000, burst=2000)   # 每秒 1000 token 预算，突发 2000
    for i in range(5):
        ok = tb.acquire(cost=800, timeout_s=1.0)
        print(f"请求{i}: {'放行' if ok else '拒绝/排队'}，剩余预算≈{tb.tokens:.0f}")
```

#### 样例 6：压测结果 → SLO 达标报告

```python
# slo_report.py —— 读取 sweep_results.csv，按 SLO 判断哪一档达标
# 用法：python slo_report.py --csv sweep_results.csv --ttft_ms 1500 --tpot_ms 60
import argparse, csv

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", default="sweep_results.csv")
    ap.add_argument("--ttft_ms", type=float, default=1500)
    ap.add_argument("--tpot_ms", type=float, default=60)
    a = ap.parse_args()
    rows = list(csv.DictReader(open(a.csv, encoding="utf-8")))
    print(f"SLO：TTFT P95 ≤ {a.ttft_ms:.0f}ms，TPOT P95 ≤ {a.tpot_ms:.0f}ms")
    best = None
    for r in rows:
        ok = float(r["ttft_p95_ms"]) <= a.ttft_ms and float(r["tpot_p95_ms"]) <= a.tpot_ms
        print(f"并发{int(r['concurrency']):>3}: 吞吐{float(r['throughput_tok_s']):>8.1f}  "
              f"TTFT95={float(r['ttft_p95_ms']):.0f}ms  TPOT95={float(r['tpot_p95_ms']):.1f}ms  "
              f"{'达标' if ok else '超 SLO'}")
        if ok and (best is None or float(r["throughput_tok_s"]) > best[1]):
            best = (int(r["concurrency"]), float(r["throughput_tok_s"]))
    if best:
        print(f"\n最佳达标档：并发 {best[0]}，吞吐 {best[1]:.1f} tok/s")
    else:
        print("\n无达标档：需优化或与业务重新协商 SLO")

if __name__ == "__main__":
    main()
```

#### 样例 7：月度成本模型（含冗余与闲置）

```python
# cost_model.py —— 推理服务月度账单估算
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gpus", type=int, required=True, help="生产卡数（含冗余）")
    ap.add_argument("--gpu_cost_h", type=float, required=True, help="卡小时成本（元）")
    ap.add_argument("--target_util", type=float, default=0.6, help="日常平均利用率")
    ap.add_argument("--hours", type=int, default=730, help="每月小时数（约 730）")
    a = ap.parse_args()
    monthly = a.gpus * a.gpu_cost_h * a.hours
    print(f"卡数 {a.gpus} × {a.gpu_cost_h} 元/h × {a.hours}h = 月度账单 ≈ {monthly:,.0f} 元")
    print(f"按日均利用率 {a.target_util:.0%} 折算，有效算力成本 ≈ {monthly / a.target_util:,.0f} 元")
    print(f"若利用率从 {a.target_util:.0%} 提到 80%，等价月省 ≈ {monthly * (0.8 - a.target_util):,.0f} 元")

if __name__ == "__main__":
    main()
```

#### 样例 8：Deployment + PDB（滚动升级不断服）

```yaml
# llm-serve.yaml —— 推理 Deployment + PodDisruptionBudget
apiVersion: apps/v1
kind: Deployment
metadata:
  name: llm-serve
spec:
  replicas: 3
  selector: {matchLabels: {app: llm-serve}}
  template:
    metadata: {labels: {app: llm-serve}}
    spec:
      containers:
        - name: vllm
          image: vllm/vllm-openai:v0.11.0
          args: ["--model", "Qwen/Qwen2.5-7B-Instruct", "--tensor-parallel-size", "2",
                 "--max-model-len", "8192", "--gpu-memory-utilization", "0.85"]
          resources:
            limits: {nvidia.com/gpu: "2"}
          readinessProbe:            # 模型加载完才接流量，避免打到冷启动副本
            httpGet: {path: /v1/models, port: 8000}
            initialDelaySeconds: 60
            periodSeconds: 10
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: llm-serve-pdb
spec:
  minAvailable: 2                   # 任意时刻至少 2 个副本可用
  selector: {matchLabels: {app: llm-serve}}
```

### 5.4 业界实践（真实可查，注明口径）

| 主题 | 业界出处（可核查） | 示例口径 |
|---|---|---|
| 迭代级调度 / 连续批处理 | NVIDIA Orca（OSDI 2022）；vLLM 官方文档 | 论文与框架文档的公开基准；批大小与流量形状直接影响收益 |
| TP/PP 大规模并行 | Megatron-LM（NVIDIA，GitHub）；vLLM 官方 TP 文档 | 论文报告 530B 模型跨多节点并行；TP 在 NVLink 机内有效，跨节点用 PP 更常见 |
| MoE 与 EP | DeepSeek / Mixtral 官方技术报告；SGLang 文档 | 官方报告给出 EP 与 All-to-All 通信分析；需在自己负载复测 |
| 多模型混部 / 推理服务 | NVIDIA Triton（[官方文档](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/)）；Ray Serve（[docs.ray.io](https://docs.ray.io/en/latest/serve/index.html) 采用者列表：Lyft、TripAdvisor、Instacart、Pinterest、Brex、Spotify） | 采用者列表来自官方文档；混部收益需按模型互扰实测 |
| 弹性伸缩 | Kubernetes HPA / KEDA（CNCF，官方文档）；KServe 自动扩缩容（LF AI，官方文档） | 官方文档给出指标类型与最佳实践；缩容稳定窗口需按冷启动时长调 |
| 可观测性 | Prometheus / Grafana 官方文档；OpenTelemetry（CNCF） | 通用标准；业务侧 TTFT/TPOT 需自己埋点导出 |

#### 关键技术落地细节

- **多卡并行的选择次序**（业界通行）：先用 TP 解决"单卡放不下 / TPOT 不达标"（NVLink 机内有效）；模型大到跨机再上 PP；MoE 才考虑 EP；**不要一上来就 TP=8**——通信占比会吃掉收益（5.2 公式可证）。
- **NCCL 排障路径**（可复现步骤）：`nvidia-smi topo -m` 看 NVLink/PCIe 拓扑 → `NCCL_DEBUG=INFO` 看实际算法与路径 → 检查交换机端口/降速（见 p3 W6）→ 对比 TP=1 基线判断"是不是并行引入的慢"。
- **灰度与回滚的"证据链"**：灰度不是"改权重"，而是"权重 + 指标 + 回滚脚本"三件套一起上；线上灰度期间必须盯着错误率与 TPOT P95 两条指标，异常即回滚。
- **容量规划的常见公开方法**：Little 定律（并发 = QPS × 服务时长）+ 显存账（KV 公式）双约束；业界容量帖子和论文基本都走这个框架，数字的差别只来自参数假设——报告里把假设写全，方法就有说服力。

#### 与 p1 的口径衔接

- p1 的 `bench.py` / `sweep.py` 直接复用；p2 只加两样：**流量形状参数化**（输入/输出长度分布按业务填）与 **Goodput 统计**（把不达标的请求单独数出来）；
- p1 的 KV 显存公式（56 KiB/token 等）在 p2 变成容量脚本 `capacity.py` 的内置参数；
- 答辩追问的"为什么是这个数字"在 p1 要能推导，在 p2 要能扛住 10 分钟盘问。

**使用原则**：所有“提升/采用”都来自可核对的官方材料；容量报告里的数字必须来自课程压测数据，出处只做“方法依据”。

### 5.5 测试与验收（命令 + 检查清单）

| # | 动作 | 命令/方法 | 通过标准 |
|---|---|---|---|
| 1 | SLO 基线 | `bench.py --concurrency 1/8/32/64` | P50/P95/P99 全档齐全，口径写清 |
| 2 | 单变量矩阵 | 每次改 1 个参数重压 | 结论可归因，矩阵可查 |
| 3 | 显存预算 | `kv_memory.py` 预算 vs 实测 | 误差 < 15%，OOM 场景可复现 |
| 4 | 灰度回滚 | `split_clients` 10→50→100%，中途故障 | 有回滚记录，错误率不升 |
| 5 | 多卡通信 | TP=1/2/4 压测 + NCCL 日志 | 能指出通信瓶颈与边际收益下降点 |
| 6 | 扩容冷启动 | 触发 HPA 扩容并计时 | 冷启动时长计入 SLO 报告 |
| 7 | 容量报告 | `capacity.py` + 手算交叉验证 | 被追问 10 分钟不崩 |

**答辩必问**：这套方案每月多少钱？坏一张卡会怎样？扩容到翻倍流量要多久？

### 5.6 常见坑与排障清单（照着查，不用猜）

| 现象 | 最可能原因 | 排查动作 | 处理 |
|---|---|---|---|
| 扩容后反而更慢 | 新副本冷启动被压满；扩容指标选错（CPU） | 看 Pod 启动时长、`/v1/models` 就绪时间 | readinessProbe 接流量；改用队列深度指标 |
| P99 抖动找不到根因 | 排队、抢占、或客户端超时重试叠加 | `/metrics` 看 queue 与 preemption；看压测端超时 | 分 P95/P99 下钻到排队/推理/网络三段 |
| TP=2 后单请求更慢 | 跨节点 PCIe、NCCL 走了慢路径 | `nvidia-smi topo -m`；`NCCL_DEBUG=INFO` | 保证 TP 在 NVLink 机内；或改单卡+量化 |
| 灰度流量没生效 | split_clients 键不对（用户维度变了） | 看 `X-Canary-Group` 响应头 | 统一分流键（user_id 必须稳定） |
| 回滚没有脚本 | 只有"上次的命令"记录 | 把回滚命令脚本化并纳入 CI | 灰度三件套：权重+指标+回滚脚本 |
| 容量报告被追问崩 | 假设没写全、数字来源说不清 | 重跑 `capacity.py` + 手算交叉验证 | 每条数字后附一行"依据与假设" |
| 缩容太猛 | 稳定窗口太小，模型反复加载 | 看 HPA events 的 scale down 频率 | `stabilizationWindowSeconds: 600` |
| 多模型混部互相拖垮 | 共享池无隔离、无配额 | 看各模型 TPOT 关联性 | 关键模型独立副本组；其余按配额共享 |

**排障顺序（三看）**：先看 `/metrics`（队列/抢占）→ 再看 GPU（显存/SM/拓扑）→ 最后看客户端（超时/重试）。**别在没排除客户端前怀疑引擎。**

### 5.7 扩展阅读与工具链

- **论文**：Orca（[OSDI 2022](https://www.usenix.org/conference/osdi22/presentation/yu)）、Megatron-LM（[arXiv:1909.08053](https://arxiv.org/abs/1909.08053)）、Megatron-Turing NLG（[arXiv:2201.11990](https://arxiv.org/abs/2201.11990)，530B 并行）、SWARM / ZeRO 系列（训练向，p4 会再讲）；
- **官方文档**：vLLM 多卡与[性能调优页](https://docs.vllm.ai/en/latest/configuration/optimization/)（docs.vllm.ai）、[NCCL User Guide](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/)、[Kubernetes HPA 文档](https://kubernetes.io/zh-cn/docs/tasks/run-application/horizontal-pod-autoscale/)、[KEDA 官方文档](https://keda.sh/docs/)、[KServe 文档](https://kserve.github.io/website/)、[Ray Serve 文档](https://docs.ray.io/en/latest/serve/index.html)（采用者列表可查）；
- **工具**：`genai-perf`（NVIDIA）、`llmperf`、`nvidia-smi topo -m`、`NCCL_DEBUG=INFO`、Prometheus/Grafana 告警模板；
- **可核查案例**：Ray Serve 采用者页、KServe 用户案例页、KEDA 社区采用者页——面试引用时记得带上"出处链接"。

---

## 6. 实验与项目

### 6.1 九个实验（必做）

| 实验 | 任务 | 验收标准 | 常见坑 |
|---|---|---|---|
| Lab1 | SLO 与基线 | 有 3 档并发、P50/P95/P99、错误率、GPU 指标；SLO 有取值依据 | 只测单请求；把平均当 P99 |
| Lab2 | 参数对照 | 每次只改一个变量，记录吞吐/延迟/显存；结论可复现 | 同时改 5 个参数，结论无法归因 |
| Lab3 | KV 与 OOM | 算出理论并发，压到 OOM，复现抢占并恢复 | 忽略碎片与激活，理论值当上限 |
| Lab4 | 量化回归 | 三档量化 + 任务集评测；给出精度损失与吞吐收益 | 只跑 10 条样本；不看失败样本 |
| Lab5 | 多卡并行 | TP=1/2/4 数据齐全；能指出通信瓶颈；解释边际收益 | 卡数增加但 batch 不变，误判“多卡没用” |
| Lab6 | 灰度回滚 | 10%→50%→100%，中途故障回滚；用户无感 | 没有回滚脚本；灰度只看机器不看用户 |
| Lab7 | 弹性容灾 | 副本被杀、流量翻倍两种场景均有记录与结论 | 扩容指标选 CPU；冷启动没算进 SLO |
| Lab8 | 可观测性 | 看板含 6 个核心指标；P99 可下钻到排队/推理/网络 | 面板很多，但不能定位问题 |
| Lab9 | 成本配额 | 算出每百万 token 成本；三租户配额可执行 | 只算卡价，不算冗余与空闲 |

### 6.2 结业项目（Capstone）

**题目**：为一个给定业务（课程提供 3 个场景：客服问答、代码补全、文档摘要）交付一套生产级多卡推理服务。

**必须包含**

1. 架构图：网关、路由、推理副本、缓存、监控、扩缩容；
2. 部署产物：镜像 tag、启动参数、K8s manifests、密钥管理方式；
3. 灰度与回滚：至少一次真实灰度记录与一次回滚录屏；
4. 监控：TTFT/TPOT/P99/QPS/错误率/GPU 利用率/队列长度；
5. 压测：至少 3 档并发，含峰值与 1.5 倍峰值；
6. 容量报告：卡数推导、冗余策略、成本换算、扩容阈值；
7. 复盘：两个没解决的坑，以及为什么不建议现在解决。

**提交形式**：Git 仓库 + README + 10 页以内报告 + 10 分钟答辩。

### 6.3 容量规划计算题（课堂必做）

**题目**：模型 Qwen2.5-7B-Instruct，28 层，GQA 4 个 KV head，head_dim 128，FP16 权重约 14GiB。卡为 A10 24GB（可用约 21GiB）。业务峰值 QPS=6，平均输入 1024 token、输出 256 token；SLO 为 TTFT P95 ≤ 1.5s、TPOT P95 ≤ 60ms。单卡实测在 batch=32 时输出吞吐约 2000 token/s。求至少需要几张卡。

**解**

1. 单请求 KV：2 × 28 × 4 × 128 × 2B = 57,344B ≈ 56KiB/token；1280 token ≈ 70MiB。
2. 单请求时长：TTFT 1.2s + 256 × 50ms = 14.0s；按 Little 定律，并发 ≈ 6 × 14 = 84。
3. KV 总量：84 × 70MiB ≈ 5.9GiB；加权重 14GiB、激活与碎片 1.5GiB，合计 21.4GiB > 21GiB，**单卡放不下**，需 TP=2。
4. TP=2 后单卡：权重 7GiB + KV 2.95GiB + 开销 1GiB ≈ 11GiB，显存通过。
5. 算力侧：输出需求 6 × 256 = 1536 token/s；单卡 2000 token/s，单副本已到 77%，超过 70% 水位线，**需 2 个副本**，即 4 张卡。
6. 冗余：2 副本互为备份，但故障后剩余 2000 token/s 仅够扛峰值、无余量；按 N+1 再加 1 个副本 = 6 张卡。
7. 采购：按 8 卡节点取整，建议 8 张，留 2 张做滚动升级与故障替换。

**结论**：显存约束要 2 张，吞吐与冗余约束要 6 张，最终按 8 张采购。**常见错误**：只算权重不算 KV；用平均延迟算并发；把“能跑”当“能扛峰值”；忘记扩容冷启动也占 SLO。

### 6.4 实验环境与安全边界

- 统一镜像：vLLM/SGLang 版本由课程锁定，禁止自行升级 CUDA 相关包；
- 卡型：A10 24G 为主，L20 48G 用于长上下文与 TP 实验；每人每周 14h；
- 多卡窗口：TP≥2 的实验需提前 24h 预约，单次最长 4h，结束即释放；
- 模型：统一 7B 级 + 量化，禁止跑 70B 全精度；需要更大模型时用“共享演示实例”；
- 压测：只打课程提供的压测端点，禁止对公网目标压测；
- 数据：一律使用脱敏样本，禁止把公司流量、日志、密钥带进实验环境。

---

## 7. 考核与结业

| 项目 | 权重 | 评分要点 |
|---|---|---|
| 作业/实验（9 次） | 25% | 是否跑通、数据是否真实、结论是否可复现 |
| 结业项目 | 55% | 按 CURRICULUM 6.3 五项 rubric，各 11 分 |
| 答辩与报告 | 20% | 架构、数据、取舍、成本、问答防守 |

- 及格线：70 分；缺勤超过总直播次数的 1/3 不予结业。
- 未通过：结业后 6 个月内可免费重读一次（仅一次）。
- 证书：结业证书，注明“非学历教育、非职业资格证书、不构成就业或薪资承诺”。

**结业项目评分细则（55%，各 11 分）**

| 维度 | 满分表现 | 常见扣分 |
|---|---|---|
| 可复现 | 他人按 README 在 30 分钟内跑通 | 缺版本锁、缺数据、依赖本机路径 |
| 有基线 | 单卡/多卡、优化前后对照完整 | 只给最终数字，没有起点 |
| 有数据 | P99、吞吐、显存、成本均可查 | 只有截图，没有原始数据 |
| 有取舍 | 能说清代价与不适用场景 | 把“更好”当结论，不谈成本 |
| 有表达 | 10 分钟讲清问题、方案、结果、局限 | 念 PPT，追问即崩 |

---

## 8. 交付物清单

**给学员**

- 10 周学习地图 / 每周任务卡（`p2-weekly-map.md`，每周目标/必做/产出/验收）
- 10 周讲义（Markdown + PDF）+ 每周参数速查表
- 9 个实验手册、起始代码、参考实现（结课后开放）
- 压测脚本、容量表、SLO/灰度/回滚模板、Capstone 仓库模板（manifests、看板 JSON、告警规则）
- 报告模板（含成本换算、容量推导、故障记录）+ 回放（12 个月）

**给讲师/助教**

- 讲师版讲义（讲解要点、时间分配、演示 checkpoint）
- 实验评分 rubric、参考答案、常见失败样本库、容量题标准解
- 环境镜像 tag 与版本锁定文件

---

## 9. 首课 90 分钟逐段脚本

> 目标：让学员在第一小时就看到“单卡能跑”与“生产能扛”之间的差距，并知道 10 周要补哪几块。

| 时间 | 环节 | 内容 | 讲师动作 |
|---|---|---|---|
| 0~5 | 开场 | 真实履历、课程规则、答疑时间、实验配额 | 不吹头衔，只讲做过什么 |
| 5~15 | 翻车现场 | 展示三个案例：扩容后更慢、灰度未回滚、账单翻倍 | 让学员投票“最像自己哪一个” |
| 15~28 | 地图 | 10 周路线、每周产出、Capstone 标准；明确不教什么 | 把“不教 CUDA/训练”说在前面 |
| 28~48 | 演示 | 单卡起服务 → 压测 → 加 TP=2 → 再看 P99 与吞吐 | 提前录屏，防网络故障 |
| 48~62 | 拆解 | 用一张图讲清请求链路、KV 增长、调度与排队 | 标出三个最容易被忽略的瓶颈 |
| 62~75 | 算账 | 现场做一遍容量计算题的前三步 | 让学员在聊天区报答案 |
| 75~85 | 动手 | 跑环境自检，确认镜像、端口、压测工具可用 | 助教收集失败截图 |
| 85~90 | 作业 | 布置 Lab1：给自己业务写 SLO；说明评分标准 | 展示及格版与优秀版各一页 |

**首课成功标准**：≥80% 学员完成环境自检；≥60% 学员能复述“显存与吞吐是两个独立约束”。

---

## 10. 讲师提示

- **先讲账，再讲参数**。学员最缺的不是 flag，而是“这个数字为什么是这样”。
- **每周只留一个必须记住的结论**。W3 是“并发上限由 KV 决定”，W5 是“加卡的边际收益会掉”。
- **压测必须打真流量形状**。输入输出长度分布错了，所有结论都会反。
- **主动展示失败**。把一次错误的 TP 配置讲透，比讲十篇最佳实践有用。
- **不要让学员堆参数**。实验强制单变量，逼他们建立因果。
- **容量题必须手算一遍**。计算器可以按，但公式和假设要自己写。
- **答辩要追问成本**。“这套方案每月多少钱、坏一张卡会怎样”是必问题。
- **合规**：不承诺就业、薪资、涨薪；不虚构大厂案例；学员数据仅用于教学。

---

## 学习安排与任务卡

# p2 · 生产级推理系统设计 —— 10 周学习地图 / 每周任务卡

> 用途：每周只看「目标 / 必做 / 产出 / 验收」四行，细节回讲义对应章节。
> 周主题与课程大纲（`/courses/p2-inference-system`）逐周一致；讲义第 5 节是同一内容的教学展开。
> 实验编号按内容编排，不按周次顺序；**周次以本表与课程大纲为准**。
> 价格带 ¥6,980~8,980（课程卡为准）；云实验 A10 24G 为主、L20 48G 用于长上下文与 TP，**每人每周 14h**，多卡窗口需预约。

## 十周一览

| 周 | 主题 | 必做实验 | 当周产出 | 验收一句话 |
|---|---|---|---|---|
| W1 | 请求生命周期与可信基线 | Lab1 SLO 与基线 | SLO 文档 + 基线报告 | 3 档并发、P50/P95/P99、SLO 有取值依据 |
| W2 | 显存与调度 | Lab2 参数对照 + Lab3 KV 与 OOM | 显存预算表 + 参数影响矩阵 | 账本可解释 OOM，抢占可复现 |
| W3 | 缓存、量化与投机 | Lab4 量化回归 | 量化选型报告 | 有精度损失与失败样本，不只报收益 |
| W4 | 多卡与多副本 | Lab5 多卡并行 | 并行策略对比 | TP=1/2/4 数据齐全，能解释边际收益 |
| W5 | 路由与公平 | 网关与路由设计稿 | 多租户网关方案 | 配额/路由/限流规则可执行 |
| W6 | 服务保护 | Lab7 弹性容灾 | 容灾演练记录 | 副本被杀 / 流量翻倍都有结论 |
| W7 | 可观测 | Lab8 可观测性 | 监控看板 + P99 分解 | 6 个核心指标口径一致，P99 可下钻 |
| W8 | 灰度发布 | Lab6 灰度回滚 | 灰度记录 + 回滚录屏 | 10%→50%→100%，中途回滚用户无感 |
| W9 | 故障与成本 | Lab9 成本配额 | 成本模型 + 配额方案 | 每百万 token 成本可核算，三租户配额可执行 |
| W10 | 系统答辩 | Capstone 终审 | 生产级服务发布包 + 答辩 | 被追问 10 分钟不崩 |

---

## W1 · 请求生命周期与可信基线

| 项 | 内容 |
|---|---|
| 目标 | 为真实业务写出可执行 SLO，并压出可复现的基线 |
| 必做 | 读完讲义 5.1 与 5.2(1)~(3)；定义 TTFT/TPOT/P99/错误率/可用性；跑 3 档并发基线；记录 GPU 指标 |
| 产出 | SLO 文档（含取值依据）+ 基线报告 |
| 验收 | 指标口径写清；有 3 档并发与 P50/P95/P99；错误率与 GPU 指标同表 |
| 工时 | 10~12h（直播 3h + 答疑 1h + 实验 5~7h + 报告） |
| GPU 配额 | 14h/周，A10 24G |
| 常见坑 | 只测单请求；把平均当 P99；SLO 拍脑袋没有历史依据 |
| 记忆点 | 没有基线，后面所有"优化"都无法归因 |
| 关联实验 | Lab1 |

## W2 · 显存与调度

| 项 | 内容 |
|---|---|
| 目标 | 算清权重 / KV / 激活 / 碎片，理解连续批处理与调度参数对并发的影响 |
| 必做 | 读完讲义 5.2(4)~(7)；每次只改一个参数做对照；算出理论并发后压到 OOM，复现抢占与恢复 |
| 产出 | 显存预算表 + 参数影响矩阵 + 抢占记录 |
| 验收 | 理论并发有推导；OOM 可解释；抢占现象（`num_preemptions`）有截图或日志 |
| 工时 | 12h（本周含两个实验，合用一个显存账本） |
| GPU 配额 | 14h/周，A10 24G |
| 常见坑 | 同时改 5 个参数；忽略碎片与激活；把理论值当上限 |
| 记忆点 | 显存不够 → 并发掉 → 排队 → 延迟全涨，这是同一根链条 |
| 关联实验 | Lab2 + Lab3 |

## W3 · 缓存、量化与投机

| 项 | 内容 |
|---|---|
| 目标 | 完成一次量化选型，能说清"什么场景不能用" |
| 必做 | 读完讲义 5.2(8)~(10) 与 5.4；三档量化 + 任务集评测；记录精度损失、吞吐、失败样本；投机解码给出接受率 |
| 产出 | 量化选型报告 + 失败样本分析 |
| 验收 | 同模型、同任务集；精度与吞吐同表；失败样本单独列出；结论带适用边界 |
| 工时 | 10~12h |
| GPU 配额 | 14h/周；L20 48G 用于长上下文量化 |
| 常见坑 | 只跑 10 条样本；不看失败样本；把量化收益当无条件 |
| 记忆点 | 量化是拿精度换显存与吞吐，账要一起算 |
| 关联实验 | Lab4 |

## W4 · 多卡与多副本

| 项 | 内容 |
|---|---|
| 目标 | 配出 TP/PP/EP 的一种可行组合，读懂 NCCL 日志与通信瓶颈 |
| 必做 | 读完讲义 5.2(7)~(10) 与 5.4；TP=1/2/4 压测；`nvidia-smi topo -m` 看拓扑；`NCCL_DEBUG=INFO` 看路径 |
| 产出 | 并行策略对比（吞吐 / TPOT / 通信占比 / 边际收益） |
| 验收 | 三档数据齐全；能指出通信瓶颈；能解释为什么不再加卡 |
| 工时 | 10~12h（多卡窗口需预约） |
| GPU 配额 | 14h/周；多卡时段单独预约，禁止长期占卡 |
| 常见坑 | 卡数增加但 batch 不变，误判"多卡没用"；跨节点 PCIe 跑 TP |
| 记忆点 | TP 的边际收益会被 AllReduce 吃掉的，加卡≠线性加速 |
| 关联实验 | Lab5 |

## W5 · 路由与公平

| 项 | 内容 |
|---|---|
| 目标 | 设计网关的路由、配额、限流与多模型混部方案，为 W8 灰度打地基 |
| 必做 | 读完讲义 5.2(11)~(12) 与 5.3 的限流样例；画出网关职责边界；设计按 token 预算的限流；写多租户配额表 |
| 产出 | 多租户网关方案（路由规则 / 配额 / 限流 / 混部） |
| 验收 | 规则可执行；长请求不会被短请求饿死；有降级与熔断路径 |
| 工时 | 8~10h（无独立实验，产出为设计稿与配置） |
| GPU 配额 | 14h/周（本周以设计与小流量验证为主） |
| 常见坑 | 按请求数限流，忽略 token 长度差异；只配 ingress 不配 egress |
| 记忆点 | 公平不是"人人一样"，是"按预算分配" |
| 关联实验 | 无（设计稿进入 W8 灰度） |

## W6 · 服务保护

| 项 | 内容 |
|---|---|
| 目标 | 让服务在副本故障与流量突增下仍满足 SLO |
| 必做 | 读完讲义 5.4 与 5.6；注入副本故障；流量翻倍；验证 HPA/KEDA 指标选择；记录冷启动时间 |
| 产出 | 容灾演练记录（现象 / 决策 / 恢复 / 结论） |
| 验收 | 两种场景都有记录与结论；扩容指标不是 CPU；冷启动算进 SLO |
| 工时 | 10~12h |
| GPU 配额 | 14h/周，多副本时段预约 |
| 常见坑 | 扩容指标选 CPU；冷启动没算进 SLO；缩容太猛导致反复加载 |
| 记忆点 | 扩容看队列深度与 TPOT P95，不看 CPU |
| 关联实验 | Lab7 |

## W7 · 可观测

| 项 | 内容 |
|---|---|
| 目标 | 做出能把 P99 下钻到排队 / 推理 / 网络三段的看板 |
| 必做 | 读完讲义 5.4 与 5.6；搭 6 个核心指标；做 P99 分解；配置 3 条真实可触发的告警 |
| 产出 | 监控看板 + 告警规则 + P99 分解说明 |
| 验收 | 指标口径一致；告警能真实触发；能从 P99 定位到具体环节 |
| 工时 | 10~12h |
| GPU 配额 | 14h/周 |
| 常见坑 | 面板很多但不能定位问题；只看 GPU Util |
| 记忆点 | 可观测不是"图多"，是"能回答为什么慢" |
| 关联实验 | Lab8 |

## W8 · 灰度发布

| 项 | 内容 |
|---|---|
| 目标 | 完成一次真实灰度与一次回滚，做到用户无感 |
| 必做 | 读完讲义 5.4；配灰度分流键（user_id 必须稳定）；10%→50%→100%；中途注入故障并回滚；录屏 |
| 产出 | 灰度记录 + 回滚脚本 + 回滚录屏 |
| 验收 | 三档流量都有数据；回滚有脚本不是"上次的命令"；灰度期间盯错误率与 TPOT P95 |
| 工时 | 10~12h |
| GPU 配额 | 14h/周；灰度需两版本并行，提前预约 |
| 常见坑 | 没有回滚脚本；灰度只看机器不看用户；分流键不稳定 |
| 记忆点 | 灰度三件套：权重 + 指标 + 回滚脚本，缺一不发布 |
| 关联实验 | Lab6 |

## W9 · 故障与成本

| 项 | 内容 |
|---|---|
| 目标 | 把故障复盘做成 Runbook，并算出每百万 token 成本与三租户配额 |
| 必做 | 读完讲义 5.3 的成本与限流样例、5.6；写 Runbook（现象—定位—修复—防复发）；用 `cost_model.py` 算账；设计三租户配额 |
| 产出 | 成本模型 + 配额方案 + Runbook 初稿 |
| 验收 | 成本含冗余与空闲；配额可执行；Runbook 不写"重启解决" |
| 工时 | 10~12h |
| GPU 配额 | 14h/周 |
| 常见坑 | 只算卡价，不算冗余与空闲；用分配量当使用量 |
| 记忆点 | 账单说不清，平台就永远拿不到预算 |
| 关联实验 | Lab9 |

## W10 · 系统答辩

| 项 | 内容 |
|---|---|
| 目标 | 交付一套生产级多卡推理服务，并完成 10 分钟答辩 |
| 必做 | 汇总 Capstone 七件套（架构 / 部署 / 灰度回滚 / 监控 / 压测 / 容量 / 复盘）；互评；准备被追问 |
| 产出 | Git 仓库 + README + 10 页以内报告 + 10 分钟答辩 |
| 验收 | 能回答：每月多少钱？坏一张卡会怎样？流量翻倍多久扩完？ |
| 工时 | 10~12h（以整理与答辩为主） |
| GPU 配额 | 14h/周；答辩演示提前彩排 |
| 常见坑 | 数字来源说不清；假设没写全；只讲成功不讲没解决的坑 |
| 记忆点 | 每一个结论都有数据，每一个取舍都有说明 |
| 关联实验 | Capstone 终审 |

---

## 结业你会带走

1. 可追踪的服务发布包（多卡 / 网关 / 灰度 / 回滚）；
2. 容量曲线（并发 → 吞吐 → P99）与卡数推导；
3. SLO 达标报告 + Goodput 口径；
4. 成本模型与故障恢复记录（Runbook）。

## 合规说明

本课程不承诺就业、不承诺薪资、不承诺面试通过；交付物是作品集 + 实验数据 + 报告，能否转化看学员投入。价格、权重与 GPU 配额以课程订单说明为准。
