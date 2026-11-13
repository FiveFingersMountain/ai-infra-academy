
## 独立交付实训：序列上限、在途请求与在线用户不是一个数

引擎的 max-num-seqs 影响调度中的序列数量；HTTP 并发还可能包含等待、网络发送和客户端处理，在线用户还包含思考时间。不要拿“支持64个序列”宣传“支持64个用户”或“64路一定更快”。参数语义与默认值须核对具体版本。

本节 CPU 排队模型将 max_inflight 明确定义为“服务中加等待中的已接收任务数”，用于解释准入和等待。它不是 vLLM max-num-seqs 的实现，两个参数不能混同。输入四个任务每0.1秒到达、服务各1秒；限制2时后两条被拒绝，限制4时全部接收但最后一条等待2.7秒。拒绝更少不意味着体验更好。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线使用低到达负载，故障使用突发且限制2，迁移提高限制4。观察 accepted、rejected、max_wait，并追踪每条任务的到达、开始和完成。没有真实设备测量时不填写最大吞吐或推荐参数。

独立任务：增加长短两类服务时间，提出“拒绝率下降但短请求SLO恶化”的反例。参考答案应同时报告成功和失败分母、队列等待与KV状态预算；如果引擎上限提高，真实活跃序列可能增多也可能受其他约束限制。昇腾验收时保存生效日志、长度分布、设备峰值与业务门槛，按分桶结果决定配置。

参考：[vLLM Engine Arguments](https://docs.vllm.ai/en/latest/configuration/engine_args.html)。
