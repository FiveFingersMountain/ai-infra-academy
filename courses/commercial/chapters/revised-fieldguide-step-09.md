
## 独立交付实训：把昇腾经验沉淀成可更新的能力档案

经验建议有价值，但“某个项目用过”不能替代当前版本验证。本节把硬件、驱动、CANN、框架、推理引擎/插件、模型revision、量化格式和启动参数分开记录。每个能力项保存来源URL、检索日期、适用版本、实际探针结果和负责人；未知状态不能默认通过。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线能力清单完整，仅表示可以开始探针；故障缺少stream-usage与quality-set，应阻断可比较压测；迁移换模型格式，要求重新核对model-format。actual_engine_verified 始终为false，因为本练习只运行清单分析，实际昇腾环境尚未提供。

### 环境变化如何更新

新增环境profile并保留旧版，不能覆盖已经生成报告的版本组。先完成最小业务响应、流式计量、错误/取消、长度边界，再运行质量与负载测试。HTTP兼容不代表量化、投机、图模式、共享机制和性能等价。CUDA开关不作为昇腾默认配置；设备资源键和API地址放到适配文件。

独立任务：为“支持量化模型”拆出格式可加载、算子支持、质量、峰值内存、有效吞吐五项证据。参考答案应允许“文档声称支持、当前环境未执行”的状态存在，不把它改写成产品承诺。验收交付一份可替换档案、三条最小探针和明确的待验项，以后环境升级只改档案并重跑相关验证。

参考：[vLLM Ascend 功能矩阵](https://docs.vllm.ai/projects/ascend/en/latest/user_guide/support_matrix/feature_matrix.html)。
