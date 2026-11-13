
## 独立交付实训：四本显存账与不能省略的单位

显存至少分权重、KV、运行时/临时张量、图与通信等预留；分类可以按引擎细化，不能把分配器保留量与活跃张量重复相加。容量使用GiB时除以2^30，GB则除以10^9，报告写清单位。设备标称容量和引擎可用于KV的容量是不同数值。

教学模型32层、8KV头、128维、2字节，每token KV为131072字节。2048长度、8个活跃请求占2GiB；24GiB设备扣权重12GiB与其他6GiB，KV可用6GiB，理论最多24条。长度增长到8192，同样8条需要8GiB，超出预算。将KV头数改为4时变为4GiB，但模型结构是否允许由配置决定，不是任意调小的超参数。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

先手算每token字节，再核对 raw_kv_gib、available_kv_bytes、fits。理论公式未覆盖分块浪费、跨卡副本、混合注意力、缓存量化元数据与峰值临时张量。计算通过不构成设备通过。

独立任务：在不改变模型结构的前提下提出三个容量方案：限制长度、限制同时活跃请求、验证受支持缓存格式。分别写质量与体验代价。真实昇腾环境到位后保存加载前、权重加载后、预热后、稳态和异常时内存记录，用同一口径解释估算误差。不能只截一张“剩余显存”图就给出在线用户上限。

参考：[vLLM 优化与调优](https://docs.vllm.ai/en/latest/configuration/optimization/)。
