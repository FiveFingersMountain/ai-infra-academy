# 步骤⑧ 写报告：为什么框架快 + 一页公式链（把 12 个点连成一条线）

> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.8 步骤⑧ 写报告：为什么框架快 + 一页公式链（把 12 个点连成一条线）｜技术点 (10)(12)

**小王的麻烦**：面试官/老板问小王："同样的模型，为什么 vLLM 比原生 HF 快 2~3 倍？" 小王说"因为它是 vLLM"——自己都觉得没说服力。

**图解：框架的提速来自三层，不是魔法**

```text
原生 model.generate()：每步重新分配激活显存 + 逐个 kernel 启动 → 大量时间在"等"

vLLM / SGLang 三层：
① FlashAttention：attention 按块计算，避免 O(N²) 中间矩阵写回显存
   → 省显存 + 提高带宽利用率
② CUDAGraph：把 Decode 计算图离线捕获、在线重放
   → 每步 kernel 启动开销从 ~100μs 压到 ~20μs
③ 引擎级调度：迭代级组批 + 显存池化 + 前缀缓存
   → GPU 永远在算、而不是在等

差的不是模型权重，是这三层有没有做全。
```

**图解：把全章公式串成一条链（技术点 (12)）**

```text
显存账（3.1）：   KV 池可用量 ÷（每 token KV × 平均上下文）= 理论并发上限
调度账（3.3）：   并发上限 ÷ 服务时长（≈ TTFT + 输出 × TPOT）= 不排队最大 QPS
SLO 账：          显存不够 → 并发掉 → 排队 → TTFT/TPOT 全涨
```

**代码解读：`bench.py` 一个函数拿全 TTFT / TPOT / E2E**（写报告的数据来源）

```python
async def one(client, base, model, sem, out):
    async with sem:
        t0 = time.perf_counter()
        first, n = None, 0
        async with client.stream("POST", f"{base}/v1/chat/completions", json={
            "model": model, "stream": True, "temperature": 0, "max_tokens": 256,
            "messages": [{"role": "user", "content": PROMPT}],
        }) as r:
            ...
        end = time.perf_counter()
        ttft = (first or end) - t0
        tpot = (end - first) / max(n - 1, 1) if first else 0.0
        out.append((ttft, tpot, end - t0, n))
```

**调优注意事项（也是报告的验收标准）**：
- ⚠️ **报告必须写"当时是否有抢占"**：`num_preemptions > 0` 时测到的 TPOT 不算数；
- ⚠️ **一次只动一个变量**，否则你不知道是哪一步让它变快的；
- ⚠️ **先证伪客户端与网络，再怀疑引擎**；
- ✅ **写自己测到的数，不是论文的数**——别人的提升区间是参考系，不是你的结论；
- ✅ 这条公式链就是 p2 容量规划的起点：**先算显存账，再谈吞吐，最后定卡数**。

---
