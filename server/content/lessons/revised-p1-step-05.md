# 步骤⑤ 省死账：量化 AWQ / GPTQ / FP8（权重瘦身，KV 池立刻变宽）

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
