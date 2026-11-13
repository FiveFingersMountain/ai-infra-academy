# 步骤③ 扫拐点：Continuous Batching + Chunked Prefill（墙 3：短问题被堵）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p1-step-03"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"p1","task":"schedule"}
```

> 本节目标：对同一请求集比较预算与在途限制，找出等待增长而总产出提高的例子。

```mermaid
flowchart LR
 N0["固定请求"]
 N1["在途上限"]
 N2["每轮预算"]
 N3["等待与完成"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：并发上限与每轮token预算控制不同对象，调大一个不保证短请求更快。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.3 步骤③ 扫拐点：Continuous Batching + Chunked Prefill（墙 3：短问题被堵）｜技术点 (3)(4)

**小王的麻烦**：员工抱怨："我就问一句'报销上限多少'，等了 8 秒；旁边让 AI 写 800 字总结，也才等 2 秒。" 为什么短问题反而慢？

**图解：静态批 vs 连续批**

```text
【静态批】一批必须全部做完，才能进下一批
时间 →
[长请求：写 800 字 ====================================]
[短请求：问一句话 ======]  ← 做完也不能走，占位干等
[中请求：解释概念 ============]  ← 同样干等
下一批 50 人： ────────────────────────→ [才能进]
短问题的 TTFT = 自己的 0.2s + 苦等长请求的 7.8s

【连续批】每轮 Decode 重新组批，做完立即退出、新请求立即插入
时间 →
[长请求：写 800 字 ====================================]
[短请求：问一句 ======][新请求 A ====][新请求 B ======]
[中请求：解释 ============][新请求 C ==========]
短问题做完就走，TTFT = 自己的真实耗时
```

**一句话**：静态批是"一车人必须一起到终点"，连续批是"每站重新上车"。

**图解：连续批还不够——长 prompt 的 Prefill 会一次性霸占 GPU**（技术点 (4) Chunked Prefill）

```text
RAG 请求的输入可能 3000 token。不开 chunked prefill：
  这个请求的 Prefill = 一次性算完 3000 token → GPU 被它独占 0.5s，
  期间批里的 Decode 全部等它 → 别人的 TPOT 被拖到 100ms+
开 chunked prefill（把长 Prefill 切成小块，与 Decode 交错）：
  ┌──────────────┬──────────────┬──────────────┐
  │ Prefill 块1  │ Decode 步    │ Prefill 块2  │ Decode 步 ...
  └──────────────┴──────────────┴──────────────┘
  → 长 prompt 不再独占 GPU，短请求的 TPOT 回到正常
```

**代码解读：`observe_lifecycle.py` 亲眼看到 Prefill 与 Decode 的分界**（步骤③先看清单个请求，再扫并发）

```python
# 流式请求：逐 token 打印到达时间戳
for line in r.iter_lines():
    ts = time.perf_counter()
    delta = json.loads(line[6:])["choices"][0]["delta"]
    if delta.get("content") and first is None:
        first = ts    # 第一个 token 到 = Prefill 结束 = TTFT
    if delta.get("content"):
        print(f"t={ts - t0:8.4f}s  dt={(ts - first):7.4f}s  {delta['content']!r}")
```

**真实样例输出**（单请求 300 字回答，能清楚看到首 token 与后续节奏）：

```text
t=   1.2345s  dt=0.0000s  '好的，'
t=   1.2451s  dt=0.0106s  '这是'
t=   1.2563s  dt=0.0218s  '产品'
...
每行间隔 ≈ 10~12ms = 单步 Decode（TPOT）
首行前那段 ≈ 1.2s = 排队 + Prefill（TTFT）
```

**调优注意事项**：
- ⚠️ **短问题慢 ≠ 服务慢，先分清是"排队"还是"单步慢"**：`observe_lifecycle.py` 看单个请求；`sweep.py` 看整体拐点；先证伪客户端与网络，再动引擎；
- ⚠️ `--max-num-seqs` 是双刃剑：调大提升吞吐但放大 P95 抖动；**以你的 SLO 拐点为上限，不是越大越好**；
- ⚠️ **Chunked Prefill 不是默认全开**：`--chunked-prefill-size` 开启后峰值吞吐略降，**纯短文本业务无收益**；你的是 RAG（长 prompt 混跑），开；客服聊天（全是短问句），可以关；
- ✅ 长短请求混跑是常态：压测必须**混合 prompt 长度**，只测固定短 prompt 得到的是"最乐观吞吐"；
- ✅ 一切改动**拿 P95 与 Goodput（满足 SLO 的吞吐）做验收，不拿均值**。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task schedule
```

对同一请求集比较预算与在途限制，找出等待增长而总产出提高的例子。

应留证据：每轮队列、请求类型、等待和完成。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
教学离散轨迹用于解释竞争，真实收益交给冻结样板的实测流程验证。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

用真实昇腾时间线复核假设，保留不一致结果。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p1-inference-specialty?unit=standard-p1-project)；[查看实训与环境要求](/courses/p1-inference-specialty/practice)。

<!-- commercial-depth:start -->
## 本章实战：吞吐提高，短请求为什么反而更晚看到文字？

一条长输入占住一大轮 Prefill，短请求在这轮开始后到达，只能等待。把批次预算放大可能减少轮次开销，却增加不可抢占区间。本章用公开成本模型拆出这两种影响，再说明哪些结论必须回到真实引擎验证。

模型声明长输入有 64 个工作单位，短 Decode 在 0.10 秒到达，需要 3 步；每单位成本 0.01 秒，每轮固定成本 0.02 秒。这些是教学假设，不是任何设备的测量。每轮优先服务已经到达的短 Decode，再处理一个 Prefill chunk；到达发生在 chunk 中途时不会打断本轮。

图中应分开请求到达、准入队列、正在执行的轮次和完成状态。Continuous Batching 表示请求在轮次边界动态加入/退出，不等于所有到达请求都立即获得执行资源；Chunked Prefill 也不意味着越小越好。

```bash
python run_chapter.py --case baseline --out scheduling-baseline
python run_chapter.py --case fault --out scheduling-fault
python run_chapter.py --case transfer --out scheduling-transfer
```

基线预算 4，长输入被分多轮，短请求较早得到下一次服务机会；故障组预算 64，第一轮持续约 0.66 秒，短请求在此后才开始 Decode。迁移组预算 16，位于两者之间。检查 trace 中每轮 prefill/decode/cost、duration_s、work_units_s 与 short_wait_s。

由于减少固定轮次成本，预算较大可能提升本模型的总工作量吞吐；与此同时，短请求等待可能增长。这个反例足以推翻“吞吐提高就必然改善用户体验”，却不能直接预测 vLLM 或 SGLang 的性能曲线。

### 真实引擎还改变了什么

实际调度受序列数、token 预算、内存、抢占、缓存命中和执行效率共同影响。max_num_batched_tokens 通常约束一次调度的 token 工作量，需要按具体版本核对其 Prefill/Decode 计账；不能只按“用户数”设置。改变多个参数时不再是单变量实验。

```answer
故障组的关键代价不是算术更慢，而是短请求在不可抢占大轮次中的等待。迁移组展示折中，不自动构成最佳配置。反证可能是实际引擎能够更细粒度交错、不同形状的 kernel 效率变化或内存先成为瓶颈；这些必须由同一负载下的原始请求与服务端证据判断。
```

独立任务：只改变短请求到达时刻，先预测它落在哪一轮，再运行；接着改变固定轮次成本，检查吞吐与等待的取舍是否仍存在。真实服务迁移使用 P1 计量、环境档案和重复实验，同时保留质量、失败与长短请求分组，不能用合并后的 token/s 代替结论。

来源：[Orca 论文](https://www.usenix.org/conference/osdi22/presentation/yu)、[vLLM 优化与调度说明](https://docs.vllm.ai/en/latest/configuration/optimization/)。
<!-- commercial-depth:end -->
