## 本章实战：把显存预算算成带前提的上限

一次长文请求没有 OOM，不代表八个长文并发也能放下。你要为一组已声明形状建立权重、KV、运行时余量的独立账本，再指出公式没有覆盖的峰值，而不是直接用“参数量乘两字节”宣告可以部署。

本章实际执行精确字节算术，不分配 NPU 显存。先修是 GiB 与 GB、注意力层数、KV 头数和头维度。图中区分权重常驻区、按请求增长的 KV 和运行时缓冲；观测到的峰值用于回查预算，不是预算公式凭空生成的测量值。

### 算清 GQA 的 KV，而不是错用 Q 头数

基础公式为 `2 × layers × kv_heads × head_dim × dtype_bytes × tokens × sequences`，前面的 2 对应 K 与 V。GQA/MQA 的 KV 头数可能与 Query 头数不同；使用模型配置核对，不从模型名字猜。

教学形状：32 层、8 个 KV 头、头维 128、每值 2 字节。每 token 的 KV 为 131072 字节，即 128KiB；2048 token 每序列 0.25GiB，8 条序列为 2GiB。假设设备预算 16GiB、权重 8GiB、另留 2GiB，其余 6GiB 理论上可容纳 24 条这样的序列。

这个 24 不是生产容量承诺：它没有包含碎片、临时激活峰值、工作区、并行复制和引擎预分配。Prefill 与 Decode 的峰值也可能不同。把输出上限加到输入长度预算时要写明当前长度与最大长度的区别。

```bash
python run_chapter.py --case baseline --out kv-baseline
python run_chapter.py --case fault --out kv-fault
python run_chapter.py --case transfer --out kv-transfer
```

基线结果为 2GiB；故障组把长度改为 8192，8 条序列需要 8GiB，超过可用的 6GiB。迁移组只将 KV 头数改为 4，同样长度/并发的原始 KV 降为 4GiB。这说明容量依赖真实形状，但不能说明改模型以后质量相同。

核对 raw_kv_bytes、available_kv_bytes、theoretical_max_sequences 与 fits。先手算，再运行；若单位错了，即使图表看起来合理也应退回。

```answer
基线可在所声明的理想预算内放下，故障组越界；迁移组表明 KV 头数不同会改变斜率。不能将 fits=true 等同于部署成功。真实服务若提前按比例预分配 KV 池，还需核对启动参数、池大小与当前占用，不能把空闲显存数字直接换算成新增并发。
```

独立任务：另选一组不具名教学形状，分别将长度、并发与 KV 精度加倍或减半，预测哪项线性变化、哪些开销不随之变化。提交算式、单位、三组原始结果、至少三项未覆盖峰值，以及真实环境最小补测计划。

昇腾迁移时记录实际卡型/内存、CANN、引擎与模型配置，使用环境档案替换硬件假设，重新采集 Prefill/Decode 峰值。来源：[PagedAttention 论文](https://arxiv.org/abs/2309.06180)、[GQA 论文](https://arxiv.org/abs/2305.13245)。
