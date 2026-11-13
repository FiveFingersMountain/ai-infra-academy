
## 独立交付实训：调参最后要落到一个可复核决定

把参数放回链路：序列上限改变活跃状态与调度竞争，token预算改变每轮工作量，输出限制改变生成总量，缓存策略改变重复计算与状态占用。每个动作都可能转移瓶颈，也可能通过损害质量得到表面速度。先定义业务门槛，再看结果。

教学基线2秒窗口有4条请求，3条同时满足质量与0.5秒延迟门槛，有效吞吐1.5请求/秒。候选全部返回成功但只有1条同时满足两项，变成0.5请求/秒。若把门槛改成1.5秒可得到更高数字，那是改变合同，不能作为同口径优化收益。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

核对 all_attempts、failures、quality_and_latency_passed 和 goodput_requests_s。输入是构造记录，实际执行统计程序；没有进行设备压测。参考答案应拒绝以成功率或总token吞吐单独宣布候选更好。

独立任务：选择“采用、拒绝、补测”之一，引用逐请求结果，并写出一个可能推翻决定的新负载。将输入、环境、版本、采集口径与门槛打包，保留所有失败与无收益结果。接入昇腾后替换原始测量文件，不修改已冻结规则；任何质量门槛变化另开实验。验收者应能从原始行复算数字，知道结论覆盖哪些请求、没有覆盖什么。

参考：[Google SRE：服务等级目标](https://sre.google/sre-book/service-level-objectives/)。
