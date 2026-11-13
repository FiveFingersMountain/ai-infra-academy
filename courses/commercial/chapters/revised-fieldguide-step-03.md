
## 独立交付实训：每轮 token 预算如何改变请求之间的竞争

max-num-batched-tokens 约束调度迭代中的 token 工作量，与序列数量上限控制不同维度。一个长输入和多个短 decode 会争用预算；允许长 prefill 一次处理更多 token，可能减少该请求的轮数，却增加其他请求等待。实现还受 chunked prefill、优先级与模型支持限制，不能把参数名字当作完整算法。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

课包实际执行简化调度轨迹：每轮 decode 先计入预算，剩余量处理 prefill。预算分别4、64、16，检查第一轮 prefill 和短请求等待。固定 token 成本为教学假设，没有模拟设备并行、内核效率或实际注意力复杂度，因此结果只用于机制解释。

读结果时先核对每轮总 token 不超过预算，再看哪些请求被延后。若只用 prefill 预算不扣 decode，会得到与定义不符的“超额轮次”，这是需要主动检查的实现错误。真实引擎调度策略可能不同，应从对应版本源码、文档与 trace 验证。

独立任务：画出前五轮每类 token 的占用，再加入一个新的短请求。提前写出你预期的收益、损失与停止条件，最后用输出反驳或支持预测。迁移到昇腾时只更新环境组和引擎参数映射，保留请求集、到达时间与评价规则。验收不能以总耗时减少替代短请求的分组等待与失败统计。

参考：[vLLM 优化与调优](https://docs.vllm.ai/en/latest/configuration/optimization/)。
