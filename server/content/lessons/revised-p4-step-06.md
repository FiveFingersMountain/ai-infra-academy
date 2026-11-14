# 步骤⑥ 稳精度：混合精度稳定性（墙 6：loss spike）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p4-step-06"}
```

## 本章实战：先理解表示范围，再解释loss spike

原稿把FP16最小正规数以下的值都写成零，并把其动态范围称为“约三个数量级”，这两点不准确。本章用实际编码与反编码验证正常值、非正规值、舍入与溢出，再把它们和训练中的梯度/损失问题分开。

FP16有5位指数、10位小数，最大有限值65504，最小正正规数约6.10e-5；格式还可表示更小的非正规值，最小正非正规值约5.96e-8。因此1e-7在格式上可以非零，1e-8经本章舍入会变成零。具体设备/算子的flush-to-zero行为需要另验。

BF16有8位指数、7位小数，正规动态范围接近FP32，精度较粗。它不是“从1e-8开始”的格式，也不意味着任何数值问题都消失。表示范围、相对精度和算法稳定性是三个相关但不同的维度。

```bash
python run_chapter.py --case baseline --out format-baseline
python run_chapter.py --case fault --out format-fault
python run_chapter.py --case transfer --out format-transfer
```

本章使用CPU的FP16编码和明确的BF16舍入方法。基线检查1e-7仍非零、1e-8舍入为零；故障组70000超出FP16有限范围，但BF16可表示一个附近值；迁移组1.001与1.002在FP16中可区分，在本章BF16舍入后相同。检查rows、half_error与pair_equal字段，不把CPU格式验证写成NPU算子实测。

### 数值稳定性不能靠换一个dtype包治

| 现象 | 候选解释 | 应补证据 |
| --- | --- | --- |
| 非有限loss/梯度 | 输入尺度、运算溢出、数据问题 | 异常batch、首个非有限算子与精度配置 |
| 很小梯度消失 | 表示范围、舍入、算子行为 | 梯度分布、缩放、实际dtype与设备行为 |
| grad norm尖峰 | 数据、优化器、归一化或超参数 | 重放、参数更新量和单变量对照 |
| 更换BF16后变化 | 范围与精度同时改变 | 固定输入、质量、收敛与失败统计 |

Loss scaling可帮助某些小梯度范围问题，不修复任意不稳定公式或脏数据。减去最大logit再做softmax属于算法稳定化，和存储成几位是不同检查。梯度裁剪限制的是梯度范数，也不保证Adam等优化器的实际参数位移按同一比例缩小。

```answer
基线推翻“所有小于6e-5的FP16值都是零”；故障组展示范围差异；迁移组展示精度损失。它们不证明某种训练dtype一定更好。反证可能来自真实设备对非正规数的处理、融合算子的累加精度或数据异常，必须用目标环境证据核对。
```

独立交付：分别给表示范围、舍入精度、算法稳定性设计一个例子，保存原始数值与解释。真实torch_npu训练时记录参数/归约/缓冲/优化器状态精度、loss scale与非有限检查；先重放异常batch，再改变一个条件，不从单次loss下降宣布训练质量通过。

来源：[PyTorch dtype信息](https://docs.pytorch.org/docs/stable/type_info.html)、[PyTorch AMP](https://docs.pytorch.org/docs/stable/amp.html)。

### 接回整门课项目

```course-standard
{"sku": "p4", "task": "precision"}
```

```mermaid
flowchart LR
 S0["输入与尺度"]
 S1["计算"]
 S2["非有限值"]
 S3["稳定性检查"]
 S0 --> S1
 S1 --> S2
 S2 --> S3
```

对大数输入比较稳定softmax与朴素形式，记录非有限值处理。

要留证据：输入、dtype假设、有限值检查、损失

在本课实训包中运行：

```bash
python run_course.py --task precision
```

本章独立包使用上文 run_chapter.py，两者对应同一机制的不同粒度。

<!-- commercial-depth:end -->
