# 步骤④ 提命中：Prefix Caching / RadixAttention（重复前缀直接命中）

```course-standard
{"sku":"p1","task":"prefix"}
```

> 本节目标：比较完全相同前缀与一字符变化，核对命中键及租户策略。

```mermaid
flowchart LR
 N0["规范化输入"]
 N1["前缀身份"]
 N2["缓存命中"]
 N3["节省与边界"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：共享前缀需要内容与缓存条件匹配；命中率高不直接等于相同比例加速。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.4 步骤④ 提命中：Prefix Caching / RadixAttention（重复前缀直接命中）｜技术点 (5)

**小王的麻烦**：员工发现——同一段制度问第一遍要 1.2 秒，问第二遍（一模一样的字）还是 1.2 秒。"AI 不是记住我上次问过吗？"

**图解：前缀命中 vs 未命中**

```text
两个请求的输入，前面 500 token 完全相同（同一个 system prompt + 同一段制度）：
请求1：SSSSSSSSSSSS....ABCDE     ← 全量 Prefill，算 500+5 个 token 的 KV
请求2：SSSSSSSSSSSS....ABCEF     ← 前面的 500 token 早就算过了！

不命中：请求2 把 500 token 的 KV 重新算一遍 → 白白多花 ~0.4s
命中：  KV 池里直接找到那 500 token 的页 → 只算后面对不上的几个 → TTFT 接近 0

缓存命中示意（RadixAttention 按树状前缀复用）：
  根 System prompt ──┬── 制度A（命中）
                     ├── 制度B（命中）
                     └── 新问题（部分命中）
```

**三步推导**：
1. **命中省的是 Prefill**：Prefill 的耗时 ∝ 输入 token 数，前缀命中就跳过这些 token 的计算；
2. **命中率由业务决定**：RAG 的检索片段 + 固定 system prompt = 天然长前缀 → 命中率高；随机闲聊前缀短 → 命中率低；
3. **缓存有代价**：前缀 KV 也要占显存（吃 KV 池），命中率低时**缓存消耗 > 节省**。

**关键数字**：重复前缀场景 TTFT 降 **30%~70%**（课内实测区间）；SGLang **默认开启** RadixAttention，vLLM 需 `--enable-prefix-caching`。

**代码解读：对应讲义 5.3 样例 2 的启动命令**——开关就在一行参数里：

```bash
# vLLM：显式开启前缀缓存（不开 = 每次全量重算）
vllm serve Qwen/Qwen2.5-7B-Instruct --enable-prefix-caching \
  --max-model-len 8192 --gpu-memory-utilization 0.90

# SGLang：RadixAttention 默认开启，几乎不用配置
python -m sglang.launch_server --model-path Qwen/Qwen2.5-7B-Instruct \
  --mem-fraction-static 0.85 --context-length 8192
```

**调优注意事项**：
- ⚠️ **开了前缀缓存 ≠ 一定变快**：命中率低（prompt 随机）时缓存反而挤占 KV 池、拖低并发——**上线前用真实 prompt 集算命中率**；
- ⚠️ **多轮对话就是天然前缀**：system + 历史轮每次都相同，第二轮起 TTFT ≈ 0；不开缓存的多轮服务，每轮都在重复算第一轮；
- ✅ 缓存命中率可以看 vLLM 的 `vllm:prefix_cache_hits_total` 类指标（或 SGLang 日志），用数字说话，不靠感觉。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task prefix
```

比较完全相同前缀与一字符变化，核对命中键及租户策略。

应留证据：前缀摘要、命中/未命中、可见范围。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
不应为提高命中而混用权限不同的上下文；节省量仍受调度影响。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

换tokenizer、模板或引擎后清楚界定新基线。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p1-inference-specialty?unit=standard-p1-project)；[查看实训与环境要求](/courses/p1-inference-specialty/practice)。
