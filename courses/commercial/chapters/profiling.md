
## 独立交付实训：关键路径、重叠与Amdahl边界

优化前画出时间区间而非只列耗时。CPU提交、设备kernel、通信与数据准备可能重叠；各类耗时直接相加会重复计时。先确定端到端边界，再找位于关键路径、出现频繁且可改变的环节。异步设备调用用匹配的设备事件或正确同步测量，不能用Python函数返回时间当kernel时间。

教学串行模型中占比p的部分加速s倍，整体上界为 `1/((1-p)+p/s)`。p=0.1、s=2得到约1.0526倍；p=0.8、s=2才约1.6667倍。即使把10%部分无限加速，整体也最多约1.1111倍。该模型没有覆盖重叠、额外开销和新瓶颈，实际结果可能更差。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

课包实际分析声明的阶段依赖与工时：基线无环，输出理想关键路径；故障阶段互相依赖，无法排出有效路径；迁移保留依赖却超过资源预算。这里用图论验证分析方法，没有生成或读取设备profiler，不代表已发现真实性能瓶颈。

参考答案：最多耗时的kernel不一定优先优化，需核对累计占比、关键路径、可重叠性、收益与工程代价。采样器本身可能改变执行，应比较开启/关闭profiler的代表性稳定窗口并记录扰动。不要只保留最快的一步，也不要把首次编译当稳态。

独立任务：从自己的任务保存一段完整trace，将阶段区间、重叠与端到端边界标在图中。提出一个有上界估算的优化，先写反证再运行；若改善小于预期，核对瓶颈转移、同步与采集扰动。真实昇腾用对应版本profiler适配器，原始trace、配置、工作负载和结论分文件，CUDA profiler步骤不直接替代昇腾工具。

参考：[PyTorch Profiler](https://docs.pytorch.org/tutorials/recipes/recipes/profiler_recipe.html)。
