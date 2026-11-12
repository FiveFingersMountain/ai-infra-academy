# 步骤③ 扫拐点：Continuous Batching + Chunked Prefill（墙 3：短问题被堵）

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
