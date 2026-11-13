
## 独立交付实训：量化收益必须同时回答内存、质量与兼容性

本节用一个可手算的对称整数权重量化器理解离群值。4 bit 教学约定采用范围 -7 到 7，scale=max(abs(x))/7；这只是其中一种编码约定，不代表所有 INT4 内核。对 `[-1,-0.2,0,0.2,1]` 得 `[-7,-1,0,1,7]`。换成 `[-20,-0.2,0,0.2,20]`，同一量化尺度让两个小值都变成 0。位宽相同，数据分布仍会改变误差。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

迁移到 8 bit 后，小值映射为 -1 与 1，但逻辑载荷也增加。报告中的 logical_payload_bits 只是元素位数，不包含 scale、zero point、分组元数据、padding、打包与运行时解包成本。这个标量实验没有执行 AWQ/GPTQ 校准，更没有测量完整模型质量或速度。

参考答案：不能用“小张量误差变低”直接证明问答质量变好；不能用“权重少占一半”直接证明吞吐翻倍；不能把权重量化收益当作 KV 量化收益。完整选型要冻结校准集和验收集，检查目标设备的模型格式、算子、精度策略、引擎版本，再记录峰值内存、有效吞吐和任务质量。

独立作业：为一个候选量化模型编制三栏表：已证实、未验证、拒绝项。至少包含长上下文、结构化输出或关键数值问答中的一种退化测试。接入昇腾时将格式和版本组存入环境配置；没有设备时可以完成理论预算与质量题集，不得填写虚构加速比。答辩需举出一个内存变小但因质量或算子不支持而拒绝的合理决策。

参考：[vLLM Ascend 功能矩阵](https://docs.vllm.ai/projects/ascend/en/latest/user_guide/support_matrix/feature_matrix.html)。
