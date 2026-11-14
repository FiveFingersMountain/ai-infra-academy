# 步骤③ 看健康（墙 3：看不见）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p3-step-03"}
```

## 本章实战：设备忙、显存占用与业务产出是三件事

一张截图显示利用率98%，负责人据此认定整天设备都被有效使用。你需要核对指标的定义、内部测量窗口、采集间隔、覆盖范围和同窗口业务产出。本章直接修订原稿中“GPU_UTIL是瞬时SM快照”的错误解释，不沿用那项口径。

NVML GPU utilization 描述过去一个采样周期内有一个或多个 kernel 执行的时间比例，不等于 SM occupancy、FLOPs 利用率，也不自动覆盖 exporter 两次抓取之间的全部时间。显存读写忙碌时间与已用显存字节数也是不同量。NVIDIA DCGM 与昇腾 NPU 监控字段不能按名字机械互换。

### 先给每条指标一张口径卡

| 字段 | 必须说明 |
| --- | --- |
| 定义与单位 | 忙碌时间比例、内存字节、功率还是累计计数 |
| 内部窗口 | 设备/库实际上在什么期间计算该值 |
| 采集间隔 | exporter、Prometheus等多久抓取一次 |
| 标签集合 | 设备、实例、模型、租户等维度是否对齐 |
| 覆盖与缺失 | 有无采集空洞、重置、重复或不可用样本 |
| 业务关联 | 同窗口完成、质量、等待与失败情况 |

图中的主链是“定义 → 对齐窗口与标签 → 检查缺失/重置 → 汇总 → 对照业务”，设备指标是证据输入，不是业务请求必须串行经过的组件。不能仅凭高利用率判断应该加卡，也不能仅凭低利用率判断模型没有运行。

### 时间加权的正确前提

本章教学数据明确给出各不重叠区间的平均值与持续时间。一个9秒区间利用率10%，另一个1秒区间90%，时间加权平均为 `(9×10+1×90)/10=18%`；直接平均两个值为50%，回答的是另一种口径。

但若你只有每60秒抓一次的“最近内部窗口利用率”，不能不加说明地把该值当成整分钟平均。对未覆盖时间的代表性需要另证；加权公式不会自动补出没采集到的行为。采集频率相同且窗口覆盖一致时，普通平均与时间加权也可能一致，并非永远“不能求平均”。

```bash
python run_chapter.py --case baseline --out metrics-baseline
python run_chapter.py --case fault --out metrics-fault
python run_chapter.py --case transfer --out metrics-transfer
```

基线比较等长窗口；故障组比较上述9秒/1秒窗口，核对 weighted_utilization=18、unweighted_utilization=50。迁移组使累计计数从100变为5，应标记 counter_reset，而不是报告负95次请求。

输出来源是教学窗口的实际计算，不是设备采集。bottleneck_proven=false：即使汇总正确，也没有自动证明瓶颈位置。对真实服务还要核对队列、长度分布、通信/存储、CPU和质量，才能提出下一项检查。

```answer
98%的单张截图不能证明整天平均，更不能证明算力被有效使用。时间加权只有在数值代表相应区间且覆盖已说明时才有相应含义；累计计数重置后不能直接相减。反证之一是业务完成量低但有大量重试或通信等待，设备忙与有效业务产出可能同时向相反方向变化。
```

### 独立验收与昇腾迁移

选择两个设备指标和两个业务指标，分别填写定义、窗口、标签、缺失处理与来源。故意制造一次标签错配、一次计数器重置和一个采集空洞，说明哪些汇总必须暂停。

在实际昇腾环境按该版本工具与 exporter 的字段说明核对设备可见、健康、AICore相关指标及内存；先保存原始命令/指标文本，再映射到平台口径。不要把 DCGM 的字段名直接改成 NPU 就声称已适配。提交原始样本、口径卡、三个实验结果和最小补测计划。

原始依据：[NVML utilization 定义](https://docs.nvidia.com/deploy/nvml-api/620/api/structnvmlUtilization__t.html)、[DCGM 字段](https://docs.nvidia.com/datacenter/dcgm/latest/dcgm-api/dcgm-api-field-ids.html)、[DCGM 功能概览](https://docs.nvidia.com/datacenter/dcgm/latest/user-guide/feature-overview.html)。

### 接回整门课项目

```course-standard
{"sku": "p3", "task": "observe"}
```

```mermaid
flowchart LR
 S0["指标定义与窗口"]
 S1["带时间戳采集"]
 S2["覆盖与重置检查"]
 S3["业务关联与补测"]
 S0 --> S1
 S1 --> S2
 S2 --> S3
```

复算已知连续区间9秒10%加1秒90%的加权18%与样本均值50%，说明未知采样覆盖时不能这样外推。

要留证据：指标定义、已知持续时间、加权与样本均值、覆盖与未知项

在本课实训包中运行：

```bash
python run_course.py --task observe
```

本章独立包使用上文 run_chapter.py，两者对应同一机制的不同粒度。

<!-- commercial-depth:end -->
