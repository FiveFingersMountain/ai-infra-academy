## 本章实战：让恢复后的下一步与连续运行对得上

保存了权重，恢复后loss却走向另一条轨迹。训练不只由当前权重决定，还依赖优化器动量、学习率/调度、数据位置、随机状态和分布式布局。本章让你实际中断、写文件、读取和恢复，先在可复查的CPU模型上验证状态契约。

实验使用Python浮点线性模型、带动量SGD与随机抽样，真正执行更新和JSON checkpoint文件读写；不证明设备上的逐bit确定性。先修是梯度更新、优化器状态和数据身份。

| 必须与实现对应的状态 | 缺失会影响什么 |
| --- | --- |
| 参数与优化器 | 下一步梯度对应的更新、动量与步数 |
| 学习率/调度 | 更新尺度与训练阶段 |
| 数据身份/位置 | 继续使用哪些样本，是否漏读或重复 |
| 随机状态 | 抽样、dropout及其他随机计算 |
| 分片/世界大小 | 每rank拥有的状态与恢复策略 |
| 版本和完整清单 | 文件来自哪次运行，是否齐全与一致 |

```bash
python run_chapter.py --case baseline --out resume-baseline
python run_chapter.py --case fault --out resume-fault
python run_chapter.py --case transfer --out resume-transfer
```

基线比较连续16步，与先8步、保存并读取、再8步。核对weight、bias、动量、step、data_position与RNG，exact_match应为真。故障组删除velocity_w，恢复契约应拒绝，而不是悄悄补零；迁移组改变实际待恢复数据的一个目标值，哈希与checkpoint不一致，也应停止。

比较不仅看最终loss；不同参数可能偶然产生接近的loss。加速卡上还要事先定义比较容差，说明非确定性来源，不能将CPU完全相等写成所有设备的保证。

### 完整训练环境怎样扩展

分片状态需要按框架约定保存与恢复，不能仅由rank0写一份局部状态后假定其他rank齐全。考虑写入中断、提交清单、文件完整性、模型/优化器配套和世界大小变化。不要把文件存在、哈希一致与训练可恢复混成一个检查。

```answer
基线证明本模型的状态契约足以恢复相同后续步骤；故障组和迁移组证明不能只加载权重或忽略数据身份。反证是恢复过程在加载状态后又重新初始化RNG或优化器，可能破坏契约，即使checkpoint文件本身完好也需要重新核对执行顺序。
```

独立任务：只看任务说明重新实现一次恢复对照，主动删除另一项必要状态，保留拒绝或差异。真实PyTorch/torch_npu环境使用匹配版本与分片接口，提交每rank状态清单、恢复命令、比较容差与原始结果；昇腾现场结果待环境提供后补验。

来源：[PyTorch 通用Checkpoint](https://docs.pytorch.org/tutorials/recipes/recipes/saving_and_loading_a_general_checkpoint.html)、[PyTorch Distributed Checkpoint](https://docs.pytorch.org/docs/stable/distributed.checkpoint.html)。
