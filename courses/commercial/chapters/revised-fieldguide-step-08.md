
## 独立交付实训：调度轮次不是网络文本块

推理引擎每轮可能处理多个序列与多个prefill token，客户端一帧也可能合并多个输出token。调度轮次、模型步、输出token、SSE帧和屏幕刷新是不同观测层次。不要用一段录屏的刷新节奏反推出引擎批大小。

本节采用明确的单服务者FIFO教学模型，记录任务到达、开始、结束、等待和拒绝。四个任务在0、0.1、0.2、0.3秒到达，服务时间1秒；允许全部进入时最后一个等待2.7秒。它是排队机制的算例，不是连续批处理性能模拟，也不能用它证明实际引擎不支持并发。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线任务间隔大于服务时间，没有等待；故障突发时在途限制拒绝后续任务；迁移提高限制，拒绝下降但等待增加。分母包含被拒请求。Little定律用于稳定边界下的长期均值关系，不能从瞬时尖峰队列直接推导P95或硬件容量。

独立任务：将任务分为长短两类，画出FIFO造成短任务等待的例子，再提出分桶或准入策略及其公平性代价。真实昇腾迁移时从引擎trace观察真实调度，客户端保留独立时间线；报告中将教学轨迹与实际测量分开。验收要能解释为何更少拒绝有时换来更差体验，并提出业务可以接受的取舍。

参考：[Google SRE：处理过载](https://sre.google/sre-book/handling-overload/)。
