# 分布式训练与 RL Infra · 实训与环境手册

## 场景与边界

用可恢复训练状态解释并行、通信与RL数据流，而非只背框架名。

标准库线性训练与数学验证实际执行；torch/HCCL多卡和RL策略训练待设备验收。

本课任务与评分为自主设计，不代表资料来源机构认证、客户背书或真实学员效果。费用和硬件收益没有预填。

## A 档：本机执行

Python 3.11+，无需第三方包、模型、API Key或加速卡。在解压目录运行 `python run_course.py`，或 `python run_course.py --task 任务名`。输出到新目录outputs/时间戳，含任务JSON、环境、HTML与文件哈希。输入为可编辑的inputs.json，所有题材和工作量为教学构造。

- `memory`：比较DDP、分片优化器与全分片的理论字节，补齐未计入的峰值项。 证据：参数量、状态类型、分片数、余量。
- `gradient`：运行不等量分片反例，将正确加权梯度与直接平均比较。 证据：每片样本数、局部和、全局梯度、更新。
- `communication`：改变world size与假设带宽，记录估算，再列出重叠与尾部等待。 证据：原始字节、带宽假设、下界与未覆盖项。
- `checkpoint`：在标准库训练中中断并恢复，对比连续运行的参数与步数。 证据：checkpoint、步数、数据位置、连续/恢复差异。
- `hang`：审查构造rank日志，定位最早异常与不一致的操作序列。 证据：rank、操作序号、首个异常、时钟边界。
- `precision`：对大数输入比较稳定softmax与朴素形式，记录非有限值处理。 证据：输入、dtype假设、有限值检查、损失。
- `rollout`：检查教学样本中的版本、奖励和零方差组，决定哪些能进入更新。 证据：policy_version、奖励、有效样本、拒绝原因。

先写预测，运行后引用字段解释，再去在线章节展开参考解析。默认不会运行任何真实模型或集群；输入与方法不同的结果不能拼成硬件收益。

## B 档：连接真实环境或实际证据

在所选版本的真实 PyTorch/torch_npu 环境运行：

```bash
torchrun --standalone --nproc_per_node=1 training_probe.py --device npu --out live-training.json
```

这是FP32小线性模型探针，不是完整FSDP/RL或性能压测。NPU不可用不会回退CPU。多卡仅演示等量分片DDP，需核对HCCL、拓扑与版本。旧讲义的CUDA/NCCL片段只适用于对应环境。

不加 --execute 时只检查配置，不做外部请求。模型API密钥从MODEL_API_KEY环境变量读取，不写入JSON或报告；HTTP跳转不会把鉴权信息转发到其他地址。默认127.0.0.1指运行脚本的主机；在服务端本机运行最简单，远端使用受控访问或隧道。

环境档案是声明，不能替代设备、版本与实际生效配置证据。硬件和高级功能未执行时保持待验证。课程网站目前不会因本工具自动租卡或提供已验证的云环境。

## C 档：独立迁移

另建环境档案，换一个未见输入、业务目标或设备/软件版本。重新核对依赖、权限、计量、质量和成本边界；旧记录保留。用report-template.md写出变化、可复用的方法、需要重验的项和一个反证。

## 提交与复核

提交问题卡、输入、环境、命令、原始记录、失败、一页决定和局限。SHA-256只核对一致性；不能证明数据真实。按review-and-pilot.md开展专家核查与真实试学，尚未取得的结果不填通过。

## 复用已有课程代码

本包提供新的方法基线；已有原讲义与专用代码保留在网站 `/courses/p4-training-rl-infra/code`。Embedding、重排、真实训练/集群等需要所选环境和依赖，按原README逐项验证，不以新CPU测试替代旧片段的设备执行。

## 原始资料

- https://docs.pytorch.org/docs/stable/notes/ddp.html
- https://docs.pytorch.org/tutorials/recipes/recipes/saving_and_loading_a_general_checkpoint.html
- https://github.com/Ascend/pytorch
