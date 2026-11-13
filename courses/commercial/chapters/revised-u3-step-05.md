
## 独立交付实训：投机解码为什么可能越投机越慢

草稿模型提出 token，目标模型验证，拒绝时回退。收益由草稿成本、验证成本、接受长度和额外调度共同决定；接受率不是加速比。将这句话落实成可执行成本模型，才能回答“为什么为这个业务启用或关闭投机”。

在独立同分布接受率 a、草稿长度 k 的教学假设下，期望推进 token 数使用 `1+a+...+a^k`；一轮成本用 k 次草稿成本加一次验证成本。a=0.9、k=4 时期望推进 4.0951 token；若草稿每次 0.1、验证 1、普通目标每 token 成本 1，则理想加速约 2.925。真实接受相关性、批量验证代价和尾部处理可能使该估计失效。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

故障将接受率改成 0.1，模型收益小于 1；迁移保持高接受率但增加草稿成本，同样可能变慢。检查 expected_speedup 与假设，不要把模型结果写作设备实测。固定随机种子不能替代完整的目标分布正确性证明；有些投机算法保持分布需额外校正步骤。

独立任务：给代码、长对话、简短事实问答三类任务分别设定待测方案，写明如何统计真实接受长度和端到端有效吞吐。只有在同一目标质量、输出限制、硬件与并发下进行 A/B 才有可比性。部署到昇腾时先核对具体引擎与草稿策略的支持，不因 HTTP 协议兼容就推断投机内核可用。

参考：[Fast Inference from Transformers via Speculative Decoding](https://arxiv.org/abs/2211.17192)。
