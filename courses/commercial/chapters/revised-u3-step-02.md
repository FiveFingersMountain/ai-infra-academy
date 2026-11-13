
## 独立交付实训：把“能撑多少并发”拆成有单位的显存账

对 decoder-only 普通全注意力模型，未压缩 KV 的理论字节量可写成 `2 × 层数 × KV头数 × 每头维度 × 每元素字节 × 活跃token数`。这里的 2 是 Key 与 Value，GQA 应使用 KV 头数；不能拿 Query 头数替代。模型采用滑窗、混合注意力、MLA 或压缩缓存时需使用对应布局，不能机械套公式。

教学模型设 32 层、8 KV 头、128 维、2 字节，每 token 为 131072 字节。每请求 1024 活跃 token、16 个请求占 2 GiB；若每请求增长到 8192，同样 16 个请求占 16 GiB。设备预算 24 GiB，权重 12 GiB、其他预留 4 GiB，则 KV 剩 8 GiB：第二种场景理论只能容纳 8 条。预留不是实际内存峰值测量，理论正好放下也不保证引擎能稳定服务。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

先预测 `raw_kv_gib`、`theoretical_max_sequences`、`fits`，再核对结果。故障保持并发却增加长度，迁移通过准入限制修正并发。不要把 HTTP 客户端并发直接当作同时驻留设备的序列数；排队中的请求尚未都持有完整 KV。

答辩常见追问：“为什么实测比公式少？”依次核对权重/运行时/图捕获/临时张量/通信/块分配浪费，再检查请求长度与缓存布局。没有内存时间序列，只凭 OOM 字样不能判断是哪一类。独立作业将 FP16 KV 改为 1 字节，仅报告理论变化，并列出量化元数据、质量与实际内核支持三个待验项。昇腾环境的权重、KV格式和引擎版本从适配配置读取，公式假设必须随配置保存。

参考：[vLLM 优化与调优](https://docs.vllm.ai/en/latest/configuration/optimization/)。
