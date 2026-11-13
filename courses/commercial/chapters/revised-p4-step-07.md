## 本章实战：一条样本从哪个策略来，决定它能怎样进入更新

Rollout生成速度提高，Learner却在处理旧策略样本；另一个奖励组所有分数相同，归一化时出现除零。本章让你实际检查策略身份、奖励组与更新入口，同时保留吞吐、有效样本和训练质量之间的边界。

CPU代码执行版本门禁和组内归一化，不运行语言模型采样、奖励模型或RL策略训练。先修是模型版本、流水线阶段与基本均值/方差。具体on-policy/off-policy方法有各自的校正假设，不能把本章保守拒绝策略宣称为所有RL算法的规定。

### 六个对象沿业务流连接

图中Rollout使用一个明确策略版本生成轨迹，Reward记录评分规则/版本，样本缓冲保留输入与来源，Learner按所选方法更新，发布过程形成新策略身份，再进入下一轮。调度、资源与观测是支持链，不替代样本正确性。

| 样本字段 | 能帮助核对什么 |
| --- | --- |
| policy_version | 生成样本使用的模型与当前更新策略关系 |
| 输入/轨迹身份 | 是否重复、遗漏或被后处理替换 |
| reward及规则版本 | 奖励含义是否一致，是否有异常/退化 |
| group/有效长度 | 归一化、比较与损失分母 |
| 时间与处理状态 | 堆积、陈旧、失败和丢弃原因 |

```bash
python run_chapter.py --case baseline --out rollout-baseline
python run_chapter.py --case fault --out rollout-fault
python run_chapter.py --case transfer --out rollout-transfer
```

基线同版本奖励[1,2]，人口标准差0.5，标准化优势[-1,1]。故障组奖励[2,2]没有组内差异，本章拒绝归一化，不能除零；迁移组混入旧版本，按声明门禁拒绝整组。检查accepted_groups、reason与advantages，policy_updated始终为假。

真实方法也可能把零方差优势设为零或使用其他稳定化处理，关键是明确算法契约与有效样本计数。拒绝样本需要记录原因和资源代价，不能只汇总保留下来的“有效吞吐”。

```answer
生成更多token不等于产生更多有用训练信号；版本混用和奖励退化会改变可采用样本。基线只是样本规则通过，没有发生策略更新。反证可能来自具体算法允许带校正地使用旧策略数据，此时需要按该算法重写门禁和验证，而不是直接取消所有版本检查。
```

独立任务：加入重复样本、单元素奖励组和奖励版本变化，定义接受/拒绝规则及分母，再提交一次未见输入。实际昇腾RL环境到位后，核对Rollout、Reward、Learner、参数同步与状态恢复的每段证据；本章不会为未运行的策略训练预填通过。

来源：[DeepSeekMath / GRPO](https://arxiv.org/abs/2402.03300)、[verl 项目](https://github.com/volcengine/verl)、[PyTorch Distributed Checkpoint](https://docs.pytorch.org/docs/stable/distributed.checkpoint.html)。
