# 步骤⑦ 定口径（墙 4：算不清）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p3-step-07"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"p3","task":"cost"}
```

> 本节目标：从教学分配轨迹积分设备秒，区分总费用、闲置与有效产出。

```mermaid
flowchart LR
 N0["分配事件"]
 N1["资源时间"]
 N2["费用范围"]
 N3["有效产出"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：已分配、已使用与业务合格产出不是同一分母。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.7 步骤⑦ 定口径（墙 4：算不清）｜技术点 (13)：计费与卡小时的口径

**小王的麻烦**：月底，老板拍桌子："我要知道每张卡这个月花在谁身上！"小王翻出 `nvidia-smi` 截图，谁也说不清。他第一次意识到：计费不是"算个数"，是**先定口径**——从什么时候起算、按哪本账、贴到哪个团队。

**图解：两本账，必须分开**

```text
分配量（allocated）：卡被占了多久 = 卡数 × 占用时长（卡小时）
使用量（used）：     DCGM 利用率按时间积分 = 卡小时 × 平均利用率

账单怎么算，先回答：按哪本账？
  按分配量：闲置卡也算钱 → 谁都不还卡 → 利用率越来越低（激励错位）
  按使用量：闲置不付钱 → 有动力还卡 → 先治理再扩容
口径建议：卡小时从"GPU 分配"起算（机会成本从分配那一刻就产生）
```

**图解：账单归因三维——回答"每张卡花在谁身上"**

```text
每个 Pod 的卡小时都要贴三个标签：
  namespace（哪个团队）+ priority（哪类任务）+ team label
→ 账单才能回答三句话：
  "研发花了多少"（namespace）
  "线上推理花多少"（priority）
  "哪个团队最费卡"（team label）
反例：只按 Pod 名汇总 → 一张"一锅粥"账单，谁也答不上
```

**三步推导**：
1. **为什么卡小时要从 GPU 分配起算**：卡被占了别人就用不了，机会成本从分配那一刻就产生——"Pod Running 起算"会漏掉分配后加载、等待的时段；
2. **为什么使用量要 DCGM 积分**：真实消耗 = 利用率 × 时长，与"占着不用"分开——两本账各报各的，账才对得上；
3. **代入小王场景**：`pods.json` 里 research 团队 1 个 8 卡 Pod（示意数据）、team-ai 2 个 1 卡 Pod，运行 0.65 小时 → research 5.2 卡小时、team-ai 1.3 卡小时；单价 12 元 → 62 元 + 16 元 = 78 元（示例单价）。

**代码解读：`billing.py` 逐段拆**（真实脚本，逐行对应）

```python
# ① 参数设计：file 是 kubectl 导出的 Pod 快照，price 是单价入参（示例 12 元/卡小时）
ap.add_argument("--file", default="pods.json")
ap.add_argument("--price", type=float, default=12.0, help="卡小时单价（元）")
# ② 核心逻辑：只数 limits.nvidia.com/gpu，按创建时间算小时，按 namespace 聚合
for p in data["items"]:
    gpus = 0
    for c in p["spec"].get("containers", []):
        gpus += int(c.get("resources", {}).get("limits", {}).get("nvidia.com/gpu", 0))
    if gpus == 0:
        continue                                # 无 GPU 的 Pod 直接跳过
    start = p["metadata"].get("creationTimestamp")
    ...
    hours = max(0.0, (now - t0).total_seconds() / 3600)
    bill[ns] = bill.get(ns, 0.0) + gpus * hours
# ③ 输出判断：最后一行打印口径——分配量估算，生产用 DCGM 积分区分“分配”与“使用”
print("口径：按 Pod 创建至今 × 卡数估算；生产请用 DCGM 利用率积分，区分“分配”与“使用”")
```

- ① **为什么单价是入参**：单价随合同变，写死进代码 = 每次调价改代码，入参才是正解；
- ② **为什么按 `limits` 而不是 `requests` 数卡**：GPU 是稀缺资源，实际分配以 limits 为准（讲义 5.2(10) 的两本账之一）；
- ③ **输出判断**：脚本给的只是"分配量估算"，生产必须补 DCGM 积分得到"使用量"，两本账分列——**一个数字讲三种事 = 账单没人信**。

**真实样例输出**（真实运行：`billing.py --file pods.json --price 12`；运行时刻 2026-11-12T08:43Z；`pods.json` 为仓库样例数据）：

```bash
$ python billing.py --file pods.json --price 12
research                    5.2 卡小时  ≈         62 元
team-ai                     1.3 卡小时  ≈         16 元
合计                          6.5 卡小时  ≈         78 元
口径：按 Pod 创建至今 × 卡数估算；生产请用 DCGM 利用率积分，区分"分配"与"使用"
```

> 口径说明：`pods.json` 中 research 的 8 卡 Pod 是仓库的示意样例数据——它只是为了演示计算逻辑；在 4 卡集群里，它会被调度器拒绝（见 3.2 的 (9) 调度链路）。跑脚本之前先看数据，别拿示意数据当真实负载。

**调优注意事项**：
- ⚠️ **用"分配量"当"使用量"计费，是最贵的口径错误**：闲置卡也算消费，没人还卡，利用率越治越低（讲义 5.2(13) 反例）；
- ⚠️ **起算时间不先定，账单就打架**：Pod Running 起算 vs GPU 分配起算，月底两张账单能差一截——本课建议**从 GPU 分配起算**；
- ⚠️ **闲置识别要接告警，不是月底手工翻**：`gpu-alerts.yaml` 里 `GPUUtilLowWhileAllocated`（P3：分配后 30 分钟利用率 < 10%）就是干这个的——识别闲置 → 配额回收 → 再谈扩容（**先治理再扩容**，这是平台工程师和普通运维的分水岭）；
- ✅ 生产账单 = `billing.py`（分配量）+ DCGM 积分（使用量）+ 三维归因（namespace + priority + team label），三张表拼出"每张卡花在谁身上"。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task cost
```

从教学分配轨迹积分设备秒，区分总费用、闲置与有效产出。

应留证据：资源秒、费率来源、失败与产出。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
费率为自填假设，不能当真实云账单；对齐窗口后再比较。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

接云账单时核对计费粒度与释放时间。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p3-platform-system?unit=standard-p3-project)；[查看实训与环境要求](/courses/p3-platform-system/practice)。

<!-- commercial-depth:start -->
## 本章实战：设备秒减少，可能只是拒绝了更多任务

一份平台报告显示资源时间下降，于是宣称成本优化成功。但有些任务根本没有获得资源，另一些缺少结束时间。你要把设备时间、实际计费、业务产出和记录完整性分开核对，再决定是否可以谈“更省”。

本章运行准入规则并汇总已声明时长，价格保持未知，不查询或编造厂商报价。先修是资源单位、时间窗口与有效产出。图中的费用支持链需要真实账单/合同口径，不能从设备利用率直接推电费或云账单。

### 一张资源时间账

一个1设备单位任务运行10秒，另一个2单位任务运行20秒，声明分配量为 `1×10+2×20=50设备秒`。它不是50秒墙钟时间，也不是50次业务请求。若第二项缺少时长，已知部分不能被当成完整总量，缺失也不应自动算成零费用。

| 账本 | 应明确的条件 |
| --- | --- |
| 分配时间 | 何时获得/释放资源，预留与实际使用区别 |
| 计费时间 | 供应商、资源类型、起止、闲置和最小计费粒度 |
| 业务产出 | 完成且符合质量/时延的任务，失败不能删掉 |
| 平台开销 | 加载、等待、复制、重试与运维的边界 |
| 完整性 | 缺失、重置、重复与不同窗口怎样处理 |

```bash
python run_chapter.py --case baseline --out accounting-baseline
python run_chapter.py --case fault --out accounting-fault
python run_chapter.py --case transfer --out accounting-transfer
```

基线核对50设备秒、price=null；故障组缺时长，应看到resource_time_complete=false与missing_duration_ids。迁移组收紧准入，分配量可以变小，但必须同时读取被拒绝或Pending的任务，不能把少做工作包装成效率提高。

actual-admission-policy 表示规则在当前Python进程执行，输入的设备数和时长仍是教学声明。本工具没有测量实际GPU/NPU占用，也没有证明任务质量或完成情况。

```answer
资源时间有助于建立账本，但不是最终成本效率。缺失时长应阻止完整成本结论；拒绝更多任务可能降低分配量，却降低业务可用性。反证之一是原报告只比较了不同长度、不同质量的任务，必须先对齐有效产出与计费窗口。
```

独立任务：给三项业务任务定义完成和质量条件，保留一项失败与一段闲置，再写同窗口费用/有效产出公式。真实昇腾环境到位后，收集实际资源生命周期和账单口径，与P1可信计量结果关联；价格未知时写未知，绝不填“免费”。

来源：[Google SRE SLO](https://sre.google/sre-book/service-level-objectives/)、[Kubernetes 资源管理](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)。
<!-- commercial-depth:end -->
