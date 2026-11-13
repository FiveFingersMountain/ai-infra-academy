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
