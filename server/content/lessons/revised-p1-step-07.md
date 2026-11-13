# 步骤⑦ 查细节：采样参数与多轮对话（输出长度 = 最大杠杆）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p1-step-07"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"p1","task":"engine"}
```

> 本节目标：对照样板profiles填写一个能力核对表，先验usage与质量再跑压测。

```mermaid
flowchart LR
 N0["能力要求"]
 N1["版本与插件"]
 N2["启动配置"]
 N3["协议验证"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：引擎功能和默认值随版本变化；CUDA参数不能机械搬到昇腾。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.7 步骤⑦ 查细节：采样参数与多轮对话（输出长度 = 最大杠杆）｜技术点 (8)(11)

**小王的麻烦**：小王把 `temperature` 从 1 调到 0，本以为"不随机了应该更快"，结果单步耗时几乎没变。为什么？更离谱的是——员工连续追问第二句时，又慢又占显存。

**图解：每步的固定成本与可变成本**

```text
生成一个 token，引擎要做三件事：
① logits：对整词表（Qwen 约 15 万）算一遍分数   ← 固定成本，和 temperature 无关
② softmax/top-p 过滤                          ← 固定成本
③ 采样：按概率挑一个 token                      ← 唯一能省的小分支
temperature=0（greedy）只省 ③，省不掉 ①② → 单步耗时几乎不变

真正的大杠杆是"少生成几个 token"：
max_tokens 2048 → 512：单请求服务时长降为 1/4 → 并发上限约可翻倍
EOS 提前终止：system prompt 里写"用一句话回答" → 实际生成变少 → 吞吐直接涨
```

**图解：多轮对话的"前缀复用"与"KV 只进不退"（技术点 (11)）**

```text
第二轮请求 = system + 第一轮 + 新问题
               ├─ 和第一轮完全相同的部分 ─┤
开前缀缓存后：这部分 KV 直接复用 → 第二轮 TTFT ≈ 0
不开缓存：    每轮重算全部 → 第二轮也慢

KV 只进不退：对话越长 KV 越大 → 直到 max-model-len 截断/报错
三种对策：
  ① 会话窗口滑动：只保留最近 N 轮
  ② 历史摘要压缩：把长历史压成一条 system 消息
  ③ 换长上下文模型：KV 池更大，但单 token KV 也更大
```

**代码解读：`sweep.py` 为什么必须固定 `max_tokens=128`**——这正是"采样参数影响性能"的受控实验设计：

```python
# 对比必须固定输出长度，否则吞吐与 TPOT 不可比
async with client.stream("POST", f"{base}/v1/chat/completions", json={
    "model": model, "stream": True, "temperature": 0, "max_tokens": 128,
    ...
```

**调优注意事项**：
- ⚠️ **压测不固定输出长度 = 白测**：不同组的吞吐/TPOT 根本不可比，报告先废一半；
- ⚠️ **同批一个超长序列拖慢全批**：GPU kernel 按批内最长序列分配，一个 8000 token 的请求会让同批短请求一起慢 → `max-model-len` 与 `max-num-seqs` 必须一起调；
- ⚠️ **压测必须带多轮形状**：只测第一轮 = 测到"最快速度"，不是业务真实速度；
- ✅ 提吞吐先砍"每请求生成多少 token"（prompt 约束 / max_tokens / EOS），再谈框架调优。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task engine
```

对照样板profiles填写一个能力核对表，先验usage与质量再跑压测。

应留证据：版本组、启动日志、功能验收。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
兼容HTTP接口只复用传输方法，不继承量化、缓存与图模式支持。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

更换引擎另建环境档案并重建基线。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p1-inference-specialty?unit=standard-p1-project)；[查看实训与环境要求](/courses/p1-inference-specialty/practice)。

<!-- commercial-depth:start -->
## 本章实战：控制输出分布，也要控制真实输出长度和协议口径

同一问题改了 temperature、停止条件和聊天模板，生成突然更短，报告于是宣称“引擎加速”。本章先实际计算一个有限分布的采样，再把采样配置、输出长度、流式事件和真实模型质量放到不同的证据栏。

实验是透明的有限类别采样器，不执行 LLM。先修包括 softmax、随机种子与 token/文本事件区别。真实服务还要记录 tokenizer、模板、输出上限、实际 usage 和停止原因。

### temperature 不是质量评分

对 logits 做温度缩放会改变采样分布，但不自动让答案更可靠。temperature=0 常作为贪心解码的接口约定，本章直接选择最大 logit；不是把 softmax 除以零。相同 seed 只有在相同实现与条件下才有可比意义，不能保证跨设备/版本逐 bit 一致。

```bash
python run_chapter.py --case baseline --out sampling-baseline
python run_chapter.py --case fault --out sampling-fault
python run_chapter.py --case transfer --out sampling-transfer
```

基线 logits=[0,1,2] 且 temperature=0，1000 次都选择第三项。故障组温度为负，应被拒绝而不是悄悄修正。迁移组 logits 相等、温度为 1，在固定 seed 下执行 1200 次采样；概率相等不代表三个计数必须恰好都是 400。

检查 probabilities、counts 和 sampled_tokens。不同种子的计数波动是抽样现象，不应被写成设备不稳定；model_quality_tested=false 提醒你本章没有回答任何自然语言问题。

### 多轮与流式输出的三种长度

| 长度 | 用途 | 常见误判 |
| --- | --- | --- |
| 输入 token | 包含系统提示、历史和本轮问题 | 只数最后一句用户文字 |
| 输出上限 | 限制最多生成多少 | 把上限当实际输出数量 |
| 实际输出 token | usage 或可信 tokenizer 计量 | 把 SSE chunk 数当 token 数 |

多轮历史截断、聊天模板、推理模式或停止序列改变，都可能改变工作量。比较性能时要保存实际输入/输出与结束原因。客户端只看到一个包含多个 token 的文本事件时，也不能重建逐 token ITL。

```answer
基线验证贪心路径，故障组验证输入契约，迁移组验证分布与有限样本的区别。它们不支持“某温度的模型更准确”。若候选输出更短，需要先检查工作量与质量；短而漏答不是免费性能提升。一个反证是更换 tokenizer 后 usage 改变，旧的 token/s 就不再具有相同计量基础。
```

独立任务：固定分布改变 seed，再固定 seed 改变 temperature，解释两种变化的区别；随后用原可信压测样板的本机 SSE 服务验证事件分块与 usage。接入真实模型时仅使用已有授权服务，保存模型/template/tokenizer revision与全部失败，重新建立可比基线。

来源：[Transformers 生成策略](https://huggingface.co/docs/transformers/generation_strategies)、[vLLM SamplingParams](https://docs.vllm.ai/en/latest/api/vllm/sampling_params/)。
<!-- commercial-depth:end -->
