
## 独立交付实训：用调度轨迹解释短请求为什么变慢

连续批处理将已完成序列移出，把新请求加入后续调度轮次；chunked prefill 将长输入拆到多轮。两者相关但不是同一件事。更大的每轮 token 预算可能降低某个长请求的轮次数，却让同时到达的短请求等待更久。作品应展示吞吐与交互延迟的取舍，而不是只背名词。

本节使用可查看的离散调度模型：每轮先保留 decode token，再把剩余预算分给 prefill；每 token 采用声明的固定教学成本。它没有真实 GPU/NPU kernel、padding、带宽、overlap 或引擎调度实现，因此只能解释因果机制，不能预测实际每秒 token。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

预算 4 的基线短请求等待低于 0.15 秒；预算 64 的故障例等待超过 0.5 秒；预算 16 的迁移折中例低于 0.2 秒。这些是固定输入下模型计算值，绝不是某台昇腾设备的服务承诺。检查第一轮 prefill 数、decode 保留数和短请求首次获得服务的位置，而不只看总完成时间。

### 如何回答“瓶颈在哪里”

如果队列等待增加，先核对到达负载与准入；如果执行时间增加，区分 prefill、decode、CPU tokenize 和网络发送；如果客户端慢，核对服务端事件与客户端接收时间。单个利用率指标或总耗时不能完成定位。

独立任务：增加多个短请求和一个长请求，先画出前五轮调度表，再修改一个预算参数比较每类等待和完成时间。真实引擎验收须冻结请求集和到达时间，保存调度配置、全部失败与逐请求时间线。答辩时主动解释教学模型省略了哪些设备成本，并用实际结果决定参数，而不是强行证明模型曲线正确。

参考：[vLLM 优化与调优](https://docs.vllm.ai/en/latest/configuration/optimization/)。
