# 步骤④ 保一致：Checkpoint 一致性（墙 4：checkpoint 白存）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p4-step-04"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"p4","task":"checkpoint"}
```

> 本节目标：在标准库训练中中断并恢复，对比连续运行的参数与步数。

```mermaid
flowchart LR
 N0["参数与优化器"]
 N1["数据位置与随机状态"]
 N2["保存"]
 N3["恢复对照"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：只存权重不足以恢复训练过程；分布式各rank状态还需一致。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.4 步骤④ 保一致：Checkpoint 一致性（墙 4：checkpoint 白存）｜技术点 (4)

**小王的麻烦**：第 8 天夜间窗口，节点被调度器回收。小王很淡定——他有 checkpoint。结果恢复完一跑，loss 从 1.8 直接跳到 3.2，前几天的训练全白费。他明明存了 model.pt，为什么？

**图解：checkpoint 六件套，缺一样就白存**

```text
① 模型权重        → 不存：模型回到初始化，直接报废
② 优化器状态      → 不存：Adam 的 m/v 是历史积累，丢了 = 重新热身 → loss 跳变
③ 学习率调度器    → 不存：lr 跳回初值 → 曲线断层
④ 当前 step       → 不存：恢复后要么重跑要么漏跑
⑤ RNG 状态        → 不存：dropout/shuffle 变了 → 同一 step 输入不同
⑥ 数据位置/种子   → 不存：数据顺序变了 → loss 曲线不连续（模型没坏，是输入变了）
```

**图解：原子写 vs 写一半**

```text
错误写法：直接写 ckpt/ 目录
model.pt 写完 → 断电 → opt.pt 还是旧的
恢复 = 新模型 + 旧优化器 = 半新半旧 ❌ 比没有更危险

正确写法：写 ckpt.tmp/ → fsync → rename 成 ckpt/
断电只会留下 tmp；旧的完整 ckpt 还在 ✅
```

**三步推导**：
1. **为什么只存权重不够**：优化器状态占大头——7B 的 checkpoint ≈ 14G（FP16 参数）+ 28G（master）+ 56G（Adam m/v）≈ **98GB**；丢了它，Adam 动量归零，等于从零开始热身，loss 必然跳变；
2. **为什么 RNG 和数据位置也重要**：dropout、shuffle、数据增强都吃随机状态；不存它们，同一个 step 喂进去的样本不同，loss 曲线不连续——这不是模型坏了，是**输入变了**；
3. **为什么必须原子写**：checkpoint 是"一组文件必须同版本"，写一半断电会留下新旧混搭，加载出来比没有更危险。

**代入小王场景**：

```text
7B 全量 checkpoint ≈ 98GB；8 卡 FSDP 分片 → 每卡 ≈ 12.3GB
本地 NVMe 2GB/s → 每卡 ~6s ✅ 每 30 分钟一次，写入占比 0.3%
对象存储 300MB/s → 每卡 ~41s ⚠️ 占比 2.3%，开始拖训练 → 上异步 checkpoint
夜间窗口 8h：每 30 分钟存一次 = 16 次 × 98GB ≈ 1.6TB —— 存之前先算盘，别把盘写满
```

**代码解读：`ckpt.py` 逐段拆**（真实脚本原样，下面输出即用它实跑）

```python
# ① 参数设计：save 显式收 (model, opt, sched, step) —— 少传一个就少存一样，类型提示天然防漏
def save(ckpt_dir, model, opt, sched, step):
    os.makedirs(ckpt_dir, exist_ok=True)
    tmp = ckpt_dir + ".tmp"              # ② 核心逻辑：先写 tmp 目录
    os.makedirs(tmp, exist_ok=True)
    torch.save(model.state_dict(), f"{tmp}/model.pt")
    torch.save(opt.state_dict(),  f"{tmp}/opt.pt")
    torch.save(sched.state_dict(), f"{tmp}/sched.pt")
    torch.save({"step": step, "rng": random.getstate(),
                "np": np.random.get_state(), "torch": torch.get_rng_state()}, f"{tmp}/meta.pt")
    os.replace(tmp, ckpt_dir)            #    再原子替换：写一半不会污染旧 checkpoint
                                         # ③ load 返回 step，调用方显式决定从哪继续，不给默认值
def load(ckpt_dir, model, opt, sched):
    ...  # 读回四样 + meta["step"]，不静默"从头开始"
```

**真实样例输出**（真实运行：仓库 `ckpt.py` 原样导入，驱动演示"训练 3 步 → 保存 → 假装进程被杀 → 全新进程恢复 → 续跑 3 步 → 与从头连跑的参照逐位对比"；本机为 CPU torch 2.15）：

```bash
== 训练段：step 0~2，第 3 步后保存 ==
[train] step 0 loss 0.3377 lr 0.00091
[train] step 1 loss 0.3084 lr 0.00083
[train] step 2 loss 0.3375 lr 0.00077
== 模拟进程被杀后重启：new model / new opt / new sched，一切归零 ==
== 恢复成功：读回 step = 3（接下来从 step 3 续跑，不重不漏）==
[resume] step 3 loss 0.3123 lr 0.00071
[resume] step 4 loss 0.3327 lr 0.00067
[resume] step 5 loss 0.3393 lr 0.00063
== 验证：从头连跑一遍 step 0~5 作为参照 ==
[ref] step 0 loss 0.3377 ... [ref] step 5 loss 0.3393 lr 0.00063
== 一致性校验：恢复段(step3~5) vs 参照(step3~5) 逐位一致 → PASS ✅ ==
== step 不重不漏：存于 step 3 → 续跑从 step 3 开始，共 3 个前序步骤未重跑 ==
```

> 注：以上是真实运行输出。写这本书时我们在本机实跑同一份 `ckpt.py`，还撞到两个真坑，见下方 ⚠️ ——这正是"恢复路径必须完整测一遍"的现身说法。

**调优注意事项（实战踩坑）**：

- ⚠️ **PyTorch 2.6+ 的 `torch.load` 默认 `weights_only=True`**：包含 numpy RNG 状态的 `meta.pt` 直接抛错（我们实跑当场复现）。恢复路径必须单独测一次，别等到真断电才第一次跑 load；
- ⚠️ **跨平台目录语义差异**：Windows 上 `os.replace` 对目录的行为与 Linux 不同（Linux rename 可覆盖空目录）。在本地"验证过"不代表在集群能跑——**恢复演练必须在目标环境做**；
- ⚠️ **只存权重不存优化器 = 从零热身**：loss 跳变先对照六件套，缺哪样补哪样，别去"调小 lr"掩盖；
- ⚠️ **同步 checkpoint 会 stall 训练**：98GB 写盘几十秒到几分钟，8 小时窗口经不起几次；分片保存 + 异步 checkpoint（先拷 CPU 再后台写）是标配；
- ✅ **恢复后先跑 10 步对 loss 再放长跑**；报告写"step 不重不漏、loss 连续"两个证据，缺一个按未完成处理。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task checkpoint
```

在标准库训练中中断并恢复，对比连续运行的参数与步数。

应留证据：checkpoint、步数、数据位置、连续/恢复差异。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
该确定性CPU对照不证明GPU逐bit一致；真实环境需说明容差与非确定性。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

接框架时补优化器、调度器、随机数与分片元数据。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p4-training-rl-infra?unit=standard-p4-project)；[查看实训与环境要求](/courses/p4-training-rl-infra/practice)。

<!-- commercial-depth:start -->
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
<!-- commercial-depth:end -->
