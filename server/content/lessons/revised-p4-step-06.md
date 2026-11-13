# 步骤⑥ 稳精度：混合精度稳定性（墙 6：loss spike）

```course-standard
{"sku":"p4","task":"precision"}
```

> 本节目标：对大数输入比较稳定softmax与朴素形式，记录非有限值处理。

```mermaid
flowchart LR
 N0["输入与尺度"]
 N1["计算"]
 N2["非有限值"]
 N3["稳定性检查"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：loss下降不证明数值稳定或质量通过；更低精度需独立验证。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.6 步骤⑥ 稳精度：混合精度稳定性（墙 6：loss spike）｜技术点 (6)

**小王的麻烦**：训练第 800 步，loss 从 0.9 突然跳到 6.3，之后再也回不去。小王把 lr 调小，loss 是稳了，但也不降了。他调完都不知道自己修的是哪个问题——是梯度炸了，还是数据脏了，还是数值溢出了？

**图解：FP16 与 BF16 的数值范围差异**

```text
FP16：指数 5 位
  最大 65504，最小正规数 ≈ 6e-5
  梯度 < 6e-5 → 下溢成 0（训练悄悄停摆）
  梯度 > 65504 → 上溢成 inf（loss 直接飞）
  → 需要 loss scale：乘一个系数抬进可表示区间，更新前再除回来

BF16：指数 8 位（和 FP32 相同）
  最大 ≈ 3e38，动态范围够大 → 一般不需要 loss scale
  代价：尾数只有 7 位 → 精度低，小梯度场景可能反而不稳
```

**图解：loss spike 的四种来源，证据各不同**

```text
loss
1.0 ┤─────╮
0.5 ┤      ╰──────●  ← step 800：0.9 → 6.3
0.0 ┴──────────────┴────────▶ step
                     800

证据链：grad norm 曲线 + 异常 batch + loss scale 日志
① 脏数据       → 该 batch 长度/字符/标签异常，重放即复现
② lr 过大      → grad norm 与 loss 同步尖峰，回退几步可恢复
③ 梯度爆炸     → grad norm 持续上涨，不 clip 就是白训
④ 数值溢出     → loss scale 频繁下降 / skip step 次数飙升
```

**三步推导**：
1. **为什么 FP16 需要 loss scale**：FP16 可表示范围只有约 3 个数量级（1e-5~6e4），梯度跨的动辄 6 个数量级——小梯度下溢成 0、大梯度上溢成 inf；乘 scale 抬区间，更新前除回来；
2. **为什么 BF16 不用 loss scale**：8 位指数把动态范围拉到和 FP32 同级（1e-8~3e38），代价是尾数只有 7 位（相对误差大）；对多数训练够用，但**不是万能**；
3. **为什么 spike 要定位来源而不是只压 lr**：四种来源的处理手段完全不同——压 lr 只对"lr 过大/梯度爆炸"有效，对脏数据是掩盖，对溢出是帮倒忙；**先找证据，再动手**。

**代入小王场景**：

```text
grad norm 正常 0.8~1.2，spike 时 47 → 先存 grad norm 曲线与异常 batch
grad clip=1.0：更新幅度被压到 1/47，方向保留但单步位移骤减
若 spike 来自脏数据：clip 只是掩盖，下一个脏 batch 还会再炸
稳定化手段及代价（讲义 5.2(6)）：
  grad clip    → 可能抑制有效更新
  lr warmup    → 前期收敛慢
  BF16         → 显存同 FP16（2B），换的是数值范围
  数据过滤     → 可能丢样本
```

**代码解读：`fsdp_shard.py` 与 `train_mem.py`——精度是"三处配置 + 一本显存账"**

```python
# fsdp_shard.py —— 混合精度是"三处 dtype"，不是一处
mp = MixedPrecision(param_dtype=torch.bfloat16,    # ① 参数用 BF16（省显存、范围大）
                    reduce_dtype=torch.bfloat16,   #    梯度归约也用 BF16（省通信）
                    buffer_dtype=torch.bfloat16)   #    buffer 也统一，避免反复转换
model = FSDP(model, sharding_strategy=..., mixed_precision=mp, device_id=...)

# train_mem.py —— 精度选择直接改显存账：--act_bytes 2（BF16/FP16）vs 4（FP32）
# 激活从 21.5G 变 42.9G —— 用 FP32 算激活 = 激活账翻倍，换的是数值安全
```

**真实样例输出**（真实运行脚本，演示精度如何改显存账；spike 日志为示意）：

```bash
$ python train_mem.py --params 7 --seq 2048 --batch 4 --hidden 4096 --layers 32 --act_bytes 4
参数 14.0G | 梯度 14.0G | master 28.0G | Adam 56.0G | 激活≈42.9G
→ 单卡粗算合计 ≈ 154.9 GB（未含通信缓冲与碎片）
结论：>24G 就必须分片（ZeRO/FSDP）或 LoRA；激活可用重计算压缩
# ↑ 与 --act_bytes 2（激活≈21.5G）对比：FP32 激活让账翻倍

# 示意：spike 前后的证据日志（口径：示意，非本次运行）
step 798  loss 0.921  grad_norm 1.04   lr 1.2e-4
step 799  loss 0.907  grad_norm 47.31  ← spike 前一刻 grad norm 已爆
step 800  loss 6.312  grad_norm 58.02  ← loss 跳变，loss_scale 连续 3 次减半
```

**调优注意事项（实战踩坑）**：

- ⚠️ **只看 loss 不看 grad norm = 盲修**：spike 发生前 grad norm 往往先爆（上例 step 799 就是 47）；报告必须给出 spike 前后 loss 与 grad norm 曲线，证明修对了点；
- ⚠️ **一上来就调小 lr 是经典假修复**：loss 稳了但学不动；先分类四种来源（脏数据/过大/爆炸/溢出），每种的处理不同；
- ⚠️ **BF16 不是免死金牌**：尾数精度低，在小模型/小梯度场景可能反而不稳；**换精度要做 A/B 对比并重跑显存账**，别默认 BF16 一定对；
- ⚠️ **loss scale 频繁下降 / skip step 是信号不是噪音**：那是数值在报警，先查溢出源；
- ✅ **固定随机种子 + 保存异常 batch**：能复现才有资格谈修复；恢复训练先跑 10 步确认 loss 连续（和 3.4 是同一纪律）。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task precision
```

对大数输入比较稳定softmax与朴素形式，记录非有限值处理。

应留证据：输入、dtype假设、有限值检查、损失。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
标准库算例说明数值问题，不代表特定NPU精度支持或收益。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

真实AMP实验固定数据与质量，并记录溢出和缩放。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p4-training-rl-infra?unit=standard-p4-project)；[查看实训与环境要求](/courses/p4-training-rl-infra/practice)。
