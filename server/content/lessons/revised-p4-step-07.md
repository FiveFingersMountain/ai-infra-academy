# 步骤⑦ 分资源：RL Infra（墙 7：rollout 与 training 是两套资源模型）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p4-step-07"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"p4","task":"rollout"}
```

> 本节目标：检查教学样本中的版本、奖励和零方差组，决定哪些能进入更新。

```mermaid
flowchart LR
 N0["策略版本"]
 N1["rollout"]
 N2["奖励与样本"]
 N3["训练更新"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：rollout与训练的资源、批次和策略时效不同，不能把总token直接当有效训练产出。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.7 步骤⑦ 分资源：RL Infra（墙 7：rollout 与 training 是两套资源模型）｜技术点 (7)

**小王的麻烦**：SFT 跑完了，小王上 RL。一开 rollout，GPU 全被生成任务占满，训练进程排队等卡；好不容易轮到训练，又报显存不够。他把 rollout 的显存按训练的四件套算了，所以永远对不上账。

**图解：RL 一步的四段流水线，段段资源类型不同**

```text
PPO / GRPO 一步：
[rollout 生成] → [reward 打分] → [算优势] → [训练更新 actor]
   推理引擎         规则/模型      CPU/GPU       训练引擎
  权重+KV cache     无梯度          很轻       四件套+激活
  （并发/长尾是命门）                      （显存四件套是命门）

GRPO 比 PPO 省在哪：去掉 critic（value 模型），
用组内相对优势 → 少一套模型状态；代价是要多采样几条才能估准
```

**图解：两套显存账 + 时间轴，分开算**

```text
时间轴（256 prompts × 512 tokens，引擎 2000 tok/s）：
rollout ████████████████████████████████████████ 65.5s (89%)
train   ████ 8s (11%)

提速后（并发加倍/引擎 6000 tok/s）：
rollout ██████████████ 21.8s (73%)
train   ████ 8s (27%)

显存轴：分开算
rollout：14GB 权重 + KV cache（推理账，没有梯度/优化器）
training：112GB 状态四件套 + 激活（训练账）——混算 = 差近 10 倍
```

**三步推导**：
1. **为什么 rollout 是大头**：生成是自回归的，512 个 token 要 512 次前向；训练一次前反向能处理整个 batch——同一批数据，生成耗时远大于更新耗时；
2. **为什么两套显存不能混算**：rollout 的显存 = 权重（可量化省）+ KV cache（随长度/并发涨）；training 的显存 = 四件套 + 激活；用训练公式算 rollout = 把 14GB 的账算成 112GB；
3. **为什么 GRPO 省显存**：没有 critic/value 模型，少一套模型状态，但要求组内采样足够多——省显存换采样量，适合显存紧的场景。

**代入小王场景**：

```text
4 卡拆分方案（示意）：
  2 卡 rollout（7B 权重 14G + KV 8G ≈ 22G/卡）
  2 卡 training（LoRA：base 14G + 激活 5.4G ≈ 19.4G/卡）
每 20 分钟换一次角色（或按时间分片）——先拆时间，再定怎么分卡
```

**代码解读：`rl_budget.py` 逐段拆**（先拆时间，再谈优化哪一段）

```python
# ① 参数设计：四个入参 = 采样量 / 生成长度 / 引擎速度 / 训练步时
ap.add_argument("--prompts", type=int, default=256)
ap.add_argument("--gen_tokens", type=int, default=512)
ap.add_argument("--gen_tps", type=float, default=2000, help="rollout 引擎总输出 token/s")
ap.add_argument("--train_step_s", type=float, default=8)

# ② 核心逻辑：生成耗时 = 总 token ÷ 引擎速度；占比 = 生成 ÷（生成 + 训练）
gen_s = a.prompts * a.gen_tokens / a.gen_tps
total = gen_s + a.train_step_s
print(f"rollout ≈ {gen_s:.1f}s，训练 ≈ {a.train_step_s:.1f}s，一步合计 ≈ {total:.1f}s")
print(f"rollout 占比 {gen_s/total*100:.0f}% —— 占比高就先优化采样并发/长度，而不是调训练超参")

# ③ 输出判断：给三条出路——缩短生成长度 / 提高并发 / 把 reward 服务与生成流水线化
print("若要提速：缩短生成长度、提高并发、把 reward 服务与生成流水线化")
```

**真实样例输出**（真实运行：仓库 `rl_budget.py` 原样执行；优化前后各一组）：

```bash
$ python rl_budget.py --prompts 256 --gen_tokens 512 --gen_tps 2000 --train_step_s 8
rollout ≈ 65.5s，训练 ≈ 8.0s，一步合计 ≈ 73.5s
rollout 占比 89% —— 占比高就先优化采样并发/长度，而不是调训练超参
若要提速：缩短生成长度、提高并发、把 reward 服务与生成流水线化

$ python rl_budget.py --prompts 256 --gen_tokens 512 --gen_tps 6000 --train_step_s 8
rollout ≈ 21.8s，训练 ≈ 8.0s，一步合计 ≈ 29.8s
rollout 占比 73% —— 占比高就先优化采样并发/长度，而不是调训练超参
若要提速：缩短生成长度、提高并发、把 reward 服务与生成流水线化
```

**调优注意事项（实战踩坑）**：

- ⚠️ **把 rollout 当训练算显存 = 预算错近 10 倍**：rollout 是推理账（权重 + KV），training 才是四件套账；两本账分开算、分开写报告；
- ⚠️ **只看生成速度，不看端到端 step 时间**：`rl_budget.py` 拆完才知道瓶颈在生成还是 reward 服务；生成快了 2 倍，如果 reward 串行 50ms×256 = 12.8s，端到端只快一点点；
- ⚠️ **reward 服务同步调用是隐藏的串行点**：一个请求一个请求等，就是白让 GPU 闲着——批量化、与生成流水线化是标配动作；
- ⚠️ **版本边界要对得上**：rollout 用的策略版本与 training 更新后的版本差太多 = off-policy 漂移，loss 曲线会出现"看似在学其实在晃"；采样与更新要能互相校准；
- ✅ **优化顺序固定**：先 `rl_budget.py` 拆时间 → 占比高先动采样并发/长度 → 再谈训练侧超参；报告写 rollout/training 两段的时间与显存，缺一段按未完成处理。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task rollout
```

检查教学样本中的版本、奖励和零方差组，决定哪些能进入更新。

应留证据：policy_version、奖励、有效样本、拒绝原因。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
保留被拒绝与过期样本；零方差奖励不能被随意除零归一。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

接真实RL框架后核对权重同步、质量与成本窗口。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p4-training-rl-infra?unit=standard-p4-project)；[查看实训与环境要求](/courses/p4-training-rl-infra/practice)。

<!-- commercial-depth:start -->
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
<!-- commercial-depth:end -->
