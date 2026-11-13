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
