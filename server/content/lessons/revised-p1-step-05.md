# 步骤⑤ 省死账：量化 AWQ / GPTQ / FP8（权重瘦身，KV 池立刻变宽）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p1-step-05"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"p1","task":"quant"}
```

> 本节目标：比较位宽的理论字节，列出量化元数据、支持矩阵和质量回归待测项。

```mermaid
flowchart LR
 N0["权重格式"]
 N1["容量估算"]
 N2["硬件支持"]
 N3["质量门槛"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：权重量化与KV量化不同，格式名称不代表目标NPU已支持或性能更好。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.5 步骤⑤ 省死账：量化 AWQ / GPTQ / FP8（权重瘦身，KV 池立刻变宽）｜技术点 (6)

**小王的麻烦**：小王算完账很沮丧——4096 上下文上限只有 38 并发，离 50 还差 12 个。同事说"把模型量化一下，显存立刻省 10G"。真有这么神？

**图解：量化省的是"死账"，不是"活账"**

```text
量化前（FP16）：权重 14.0G + KV 池 8.5G        ← 上限 38 并发
量化后（INT4）：权重 ≈ 4.0G + KV 池 18.5G      ← 上限约 84 并发
                                      ↑ 省下的 10G 全进 KV 池
注意：量化不能缩小"每 token 的 KV"（56 KiB/token 不变），
      它只是把权重这本死账做瘦，给活账腾地方。
```

**三步推导**：
1. **位宽就是精度与体积的交换**：FP16 每数 2 字节，INT4 每数 0.5 字节 → 权重体积 ≈ 1/4；
2. **为什么 INT4 不太掉点**：权重里多数通道数值小、分布集中，按"激活敏感度"优先保护重要通道（AWQ 的做法）；
3. **省下来的显存去哪**：`free_gib = gpu_gib - weights_gib - overhead_gib` 里 `weights_gib` 从 14→4，KV 池从 8.5G 涨到 18.5G → 并发上限 38→84。

**关键数字（方案对比）**：

| 方案 | 位宽 | 显存（相对 FP16） | 特点 | 对应参数 |
|---|---|---|---|---|
| GPTQ | INT4 | ≈ 28% | 逐层最小二乘量化，离线校准 | `--quantization gptq` |
| AWQ | INT4 | ≈ 28% | 按激活敏感度加权保护重要通道 | `--quantization awq` |
| FP8 | W8A8 | ≈ 50% | 硬件原生，掉点通常小于 4bit | `--quantization fp8` |

**代码解读：`quant_check.py` 量化加载 + 精度冒烟**（5.3 样例 3，最小闭环）

```python
# 量化模型加载后，先跑几条样本做精度冒烟，再谈上线
from vllm import LLM, SamplingParams

llm = LLM(model="Qwen/Qwen2.5-7B-Instruct", quantization="awq", dtype="float16")
prompts = ["用一句话解释 KV Cache。", "3 与 5 的最大公约数是？", "把这句话翻成英文：你好世界"]
params = SamplingParams(temperature=0, max_tokens=32)

t0 = time.perf_counter()
outs = llm.generate(prompts, sampling_params=params)
wall = time.perf_counter() - t0
for o in outs:
    print(o.outputs[0].text.strip())
print(f"{len(prompts)} 条样本耗时 {wall:.2f}s —— 冒烟通过，可进入正式压测")
```

**真实样例输出**（示意，标注口径）：

```bash
$ python quant_check.py
KV Cache 是缓存注意力键值的显存，随对话长度增长。   ← 回答质量 OK
3 与 5 的最大公约数是 1。                           ← 数学 OK
Hello world.                                       ← 翻译 OK
3 条样本耗时 1.82s —— 冒烟通过，可进入正式压测
```

**调优注意事项**：
- ⚠️ **校准集影响极大**：同模型换校准集，掉点可差一个数量级——用你**业务真实的 prompt 分布**做校准，别用通用语料；
- ⚠️ **量化必须配精度回归**：同一组 prompt 集，量化前跑一遍、量化后跑一遍，**只报"显存降了、吞吐涨了"按未完成处理**；
- ⚠️ **量化只省死账，不省活账**：KV 池变宽了，但每 token 的 KV 不变——长上下文业务别指望量化救 KV；
- ✅ 量化后回到 3.1 用 `kv_memory.py` **重新算一遍账**（`--weights_gib 4`），上限 38→84 用数字确认，不是感觉。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task quant
```

比较位宽的理论字节，列出量化元数据、支持矩阵和质量回归待测项。

应留证据：位宽与字节、模型来源、支持/质量清单。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
只能报告理论容量变化；没有同环境测量时不填写吞吐提升。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

换昇腾设备时先验证相应量化模型和算子。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p1-inference-specialty?unit=standard-p1-project)；[查看实训与环境要求](/courses/p1-inference-specialty/practice)。

<!-- commercial-depth:start -->
## 本章实战：权重变小，为什么质量和实际显存必须另验？

你准备把模型从 16 位改为 4 位，希望腾出更多空间处理长文本。但量化不是把文件长度除以四那么简单：尺度、零点、分组、打包、运行时工作区和算子支持都会影响实际结果。即使容量改善，关键业务题也可能退化。

本章真实执行一组数的对称标量量化与反量化，展示位宽、异常大值与误差；不声称执行 AWQ、GPTQ、FP8 kernel 或完整 LLM 质量测试。先修是字节预算、缩放和基本误差定义。

### 手算一个 4 位例子

使用对称整数范围 -7 到 7，scale=max(abs(x))/7。输入 [-1,-0.2,0,0.2,1] 时，scale=1/7，整数近似为 [-7,-1,0,1,7]，反量化后的 ±0.2 约为 ±0.142857。误差来自有限刻度，不是程序执行失败。

把输入改成 [-20,-0.2,0,0.2,20]，相同位宽的 scale 约为 2.857，两个小值被压成零。改成 8 位能减小这个例子的误差，但不能据此承诺某个模型一定达到指定精度。AWQ/GPTQ 等方法有各自的校准与误差处理设计，本标量实验只是理解问题，不是这些方法的实现。

```bash
python run_chapter.py --case baseline --out quant-baseline
python run_chapter.py --case fault --out quant-fault
python run_chapter.py --case transfer --out quant-transfer
```

核对 scale、integers、restored、rmse 和 logical_payload_bits。逻辑 payload 不包括元数据和真实存储打包，packed_storage_measured 为假；Python 整数对象的内存更不是四位整数的设备存储开销。

### 把量化放回服务系统

| 维度 | 实际需要的证据 |
| --- | --- |
| 权重产物 | 量化模型来源、格式、分组、revision与校准依据 |
| 引擎/设备 | 所选版本对该产物和算子的真实支持 |
| 显存 | 加载、Prefill、Decode 的实际峰值与池分配 |
| 质量 | 固定业务题与拒答/权限题逐题回归 |
| 性能 | 同负载、同窗口下的时延、失败、Goodput和费用 |

权重释放的预算不一定全部进入 KV 池，算子工作区或预分配策略可能变化。不要把“理论权重少了”直接写成“并发一定增加”或“吞吐一定提高”。

```answer
故障组说明异常大值会放大量化步长、淹没小值；迁移组改善的是这个标量例子的重建误差。它不证明 AWQ/GPTQ 的模型结果，也不证明 NPU 支持某种格式。一个反证是业务关键题明显退化，即使显存更低，也不能按本课契约直接采用。
```

独立任务：构造另一组带离群值的输入，比较两种位宽，并说明分组量化可能怎样改变误差分配。真实昇腾迁移先核对格式支持和模型产物，再用独立档案重新建立基线；不得给普通权重加一个参数后宣称已完成目标量化。

来源：[AWQ 论文](https://arxiv.org/abs/2306.00978)、[GPTQ 论文](https://arxiv.org/abs/2210.17323)、[vLLM Ascend 支持矩阵](https://docs.vllm.ai/projects/ascend/en/latest/user_guide/support_matrix/feature_matrix.html)。具体支持以所选版本矩阵与实际启动记录为准。
<!-- commercial-depth:end -->
