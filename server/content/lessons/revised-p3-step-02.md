# 步骤② 分资源（墙 2：抢卡）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p3-step-02"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"p3","task":"resources"}
```

> 本节目标：运行两节点分配练习，检查不满足的作业为什么应Pending而非假运行。

```mermaid
flowchart LR
 N0["作业需求"]
 N1["整数资源"]
 N2["候选节点"]
 N3["排队"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：扩展设备资源通常不允许随意超卖；requests/limits与配额需按实际语义声明。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.2 步骤② 分资源（墙 2：抢卡）｜技术点 (3)(9)(10)

**小王的麻烦（本节共用）**：周三，算法团队一口气提交 5 个训练任务，把 4 张卡全占了；运营团队的线上推理排队 3 小时，老板发火。小王这才明白：卡够不够只是一半问题，另一半是**谁来用、能不能抢回来**。分资源要拆三个技术点：规则怎么定、调度器怎么选、单 Pod 怎么防。

#### 技术点 (3)：配额 / 优先级 / 抢占——三件事缺一不可

**小王的麻烦**：小王以为"配额就是限制"，配了 `ResourceQuota` 后信心满满。结果高优任务来了，照样排队——他才知道，配额只管"最多能要"，根本不管"谁先挑"。

**图解：三件事，各管一段**

```text
┌──────────────────────────────────────────┐
│ ResourceQuota   管"最多能要"              │ 超过 → 拒绝（exceeded quota）
│ PriorityClass   管"谁先挑"                │ 数字大 → 优先调度、优先被保护
│ Preemption      管"能不能踢人"            │ 无位可调 → 驱逐低优 Pod 腾位
└──────────────────────────────────────────┘
只配 Quota 不配 Priority：高优任务来了照样排队 → 不插队
三件都配：高优任务 5 分钟内拿到卡 ✅
```

**图解：抢占的完整时序**

```text
t0  低优训练任务占满 4 张 A10（无 PriorityClass，默认优先级 0）
t1  高优线上推理（priority=1000）到达：无位可调
t2  调度器挑一个"可被驱逐"的低优 Pod → 发 Preempting 事件
t3  低优 Pod 优雅退出（Terminating，有宽限期）→ 卡腾出
t4  高优任务拿到卡，5 分钟内 ✅
被踢的低优任务：回到队列等位，不是消失（有卡了会再调度）
```

**三步推导**：
1. **为什么 Quota 管不住插队**：ResourceQuota 是**准入控制**，只在"写操作"时拒绝超限（`exceeded quota` 事件），拒绝和排序是两码事；
2. **为什么 Priority 只是"数字"**：优先级在"调度排序 / 驱逐排序"时才生效，任务没到调度这一步，数字再大也白搭；
3. **代入小王场景**：配额 3 卡（老板口径：单团队最多 3 卡）且已占 3 卡 → 第 4 个请求被准入拒绝；高优任务 `value=1000` 无位可调 → 触发 Preemption → 驱逐低优 → 5 分钟内拿卡。**没有优先级的配额只是数字**（W3 记忆点）。

**代码解读：`tenant-quota.yaml`——一个文件装三件事**

```yaml
# ① 设计意图：上限、优先级、要卡的 Pod，三段放一个文件，一次性 apply
apiVersion: v1
kind: ResourceQuota
metadata:
  name: gpu-quota
  namespace: tenant-a
spec:
  hard:
    requests.nvidia.com/gpu: "8"     # 租户 A 最多 8 卡（讲义教学值，改 3 即老板口径）
    limits.nvidia.com/gpu: "8"
    pods: "20"                       # 顺便限 Pod 总数，防撒一堆小 Pod 卡死队列
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: online-infer
value: 1000                         # ② 核心：1000 是排序数字，不是"插队开关"
globalDefault: false                # 不设默认，防止所有 Pod 都变高优
description: "线上推理，可抢占离线任务"
---
apiVersion: v1
kind: Pod
metadata:
  name: online-infer-1
  namespace: tenant-a
spec:
  priorityClassName: online-infer    # ③ 输出判断：带上它 = 高优；不带 = 默认 0
  containers:
    - name: vllm
      image: vllm/vllm-openai:v0.11.0
      resources:
        requests: {nvidia.com/gpu: "1"}
        limits:   {nvidia.com/gpu: "1"}
```

**真实样例输出**（示意，标注口径：无集群环境，事件字段按真实 kubectl）：

```bash
$ kubectl get events -n tenant-a --sort-by=.lastTimestamp | tail -8
... Preempting    pod/online-infer-1 preempted 2/2 nodes for pod online-infer-1 ...
... Terminating   pod/train-low-3                 ← 低优任务被优雅驱逐
... Scheduled     pod/online-infer-1 successfully assigned ...
$ kubectl get pods -n tenant-a | grep train-low-3
train-low-3   0/1   Pending   0   2m            ← 回队列等位，不是消失
```

**调优注意事项**：
- ⚠️ **配额拒绝与抢占是两件事，报告里分开写证据**：`exceeded quota` 是准入控制拦的；`Preempting` 是调度器踢的——写进故障报告要分开列，混着写 = 没分清机制；
- ⚠️ **配额可以大于物理资源（超售），但必须有抢占兜底**：3 个团队各配 3 卡 = 9 > 4，物理调度还是看节点 `allocatable`；超售部分是"承诺的额度"，兑现靠抢占；
- ⚠️ **`globalDefault: false` 必须显式写**：不写或写成 true，所有 Pod 全变一个优先级，高优和低优没区别；
- ✅ 高优任务的验收标准写死：**提交后 5 分钟内拿到卡**，用事件时间线做证据，不靠感觉。

#### 技术点 (9)：调度深入（Extended Resource 与调度链路）——调度器看的不是"卡"，是账本

**小王的麻烦**：小王把配额调到 3 卡，提交一个 4 卡任务，Pod 一直 Pending。他第一次认真看事件，上面写着 `0/2 nodes are available: insufficient nvidia.com/gpu`。原来调度器眼里没有"卡"，只有一串数字。

**图解：调度链路全流程**

```text
Pod spec: requests.nvidia.com/gpu: 1
   │
调度器   在所有节点里找 allocatable ≥ requests 的节点
   │      allocatable = capacity − 已占 − 系统预留
   ├─ 节点带 taint nvidia.com/gpu=present:NoSchedule
   │    Pod 没 toleration → 直接被过滤掉（Pending 最常见原因之一）
   ▼
绑定 → kubelet → Device Plugin.Allocate → 容器拿到卡
```

**图解：默认调度器 vs Volcano/Kueue——各管一段**

```text
K8s 原生调度器：管"这张卡空不空、放不放得下"（分配决策）
Volcano / Kueue：在它上面加一层"队列 + 配额 + 优先级"
   ┌──────────────────────────────────────────┐
   │ 队列：谁先进先出？队列间配额怎么分？        │
   │ 配额：这个队列最多几卡？                   │
   │ 优先级：队列内部谁先挑？                   │
   └──────────────────────────────────────────┘
   → 解决"整卡粒度 + 排队"场景，与原生调度互补，不是替代
```

**三步推导**：
1. **为什么 GPU 是 Extended Resource**：标准资源（CPU/内存）kubelet 原生管理；GPU 是插件上报的"扩展资源"，调度器只把它当**一个整数额度**——它看不见卡长什么样，只数数；
2. **为什么匹配 `allocatable` 而不是 `capacity`**：`capacity=4` 是物理数，`allocatable` 已扣掉被占的卡和系统预留——按 `allocatable` 匹配才不会超卖；
3. **代入小王场景**：4 卡集群，机器 A 2 卡全占、机器 B 2 卡空闲 → 请求 1 卡的 Pod 只能去 B；如果 Pod 没写 toleration，而节点带 taint → 直接过滤，Pending——**Pending 的 reason 就是排障起点**。

**代码解读：`snippet_06.sh` 演练 3——用事件验证调度链路**

```bash
# ① 设计意图：配额占满后再提交，Pending 的 reason 把机制讲清楚
kubectl apply -f tenant-quota.yaml
kubectl get events -n tenant-a --sort-by=.lastTimestamp | tail -20
```

- ① **为什么"占满再提交"**：复现"无位可调"的现场，看事件到底给什么 reason——是资源不够，还是配额拒绝；
- ② **为什么按时间戳倒序取最后 20 条**：抢占、驱逐、调度发生在几秒内，倒序一眼看到最新几条；
- ③ **输出判断**：`FailedScheduling ... insufficient nvidia.com/gpu` = 调度器数数不够（资源层）；`QuotaExceeded` = 准入控制拒绝（配额层）——**两个 reason 是两件事，别混**。

**真实样例输出**（示意，标注口径：无集群环境，事件字段按真实 kubectl）：

```bash
$ kubectl apply -f tenant-quota.yaml
resourcequota/gpu-quota created
$ kubectl get events -n tenant-a --sort-by=.lastTimestamp | tail -6
... FailedScheduling  pod/train-x   0/2 nodes are available: insufficient nvidia.com/gpu
... FailedScheduling  pod/train-y   node(s) had untolerated taint {nvidia.com/gpu: present}
... QuotaExceeded     pod/train-z   exceeded quota: requests.nvidia.com/gpu
```

**调优注意事项**：
- ⚠️ **requests 和 limits 只写一个，账就乱**：调度看 `requests`，运行时隔离看 `limits`，两本账都写、写一样，别只写 limits；
- ⚠️ **TP 推理的卡必须同一 NVLink 域**：跨域会掉到 PCIe 带宽（p2 的 TP 分析）；A10 没有 NVLink，单机内也走 PCIe，选节点时先看拓扑再定卡数；
- ⚠️ **别把 Pending 全算成"排队"**：镜像拉取、PVC 挂载、无 toleration 都不是排队，排队时长口径要剔除这些（讲义 6.3）；
- ✅ 原生调度管"分配"，Volcano/Kueue 管"排队 + 配额 + 优先级"——面试答"调度"先把这两层分清。

#### 技术点 (10)：配额与 LimitRange 的关系——总量账 + 单 Pod 账，缺一个就出事故

**小王的麻烦**：小王配完配额第三天，一个算法同事写了个要 8 卡的任务，提交就成功了——8 卡全被一个 Pod 吃满，整个租户瘫痪。他这才知道：**配额管总量，管不住"单个 Pod 要多少"**。

**图解：总量账和单 Pod 账，各管各的**

```text
ResourceQuota（命名空间总量）            LimitRange（单个 Pod 上下限）
tenant-a 最多 8 卡                      单容器最多 4 卡、默认要 2 CPU / 8Gi
┌───────────────────┐                  ┌──────────────────────┐
│ Pod A: 4卡  ✅      │                  │ 没人能写 8 卡：         │
│ Pod B: 4卡  ✅      │                  │ max.nvidia.com/gpu=4  │
│ Pod C: 8卡  ❌ 超总量│                  │ → "一个 Pod 吃满租户"  │
└───────────────────┘                  │    不可能              │
                                       └──────────────────────┘
两本账：requests.nvidia.com/gpu（调度 / 计费） ≠ limits.nvidia.com/gpu（隔离）
```

**图解：配额超售 + 单 Pod 上限的组合**

```text
物理 4 卡，租户配额 3 卡（老板口径），LimitRange 单 Pod 最多 2 卡：
  配额 3 卡 = 团队承诺上限（逻辑账）
  LimitRange 2 卡 = 单个任务的天花板（物理账）
  → 一个任务最多吃掉 2 卡，另外 1 卡额度留给同团队其他人
```

**三步推导**：
1. **为什么光有 Quota 不够**：总量账只回答"团队最多要多少"，不回答"一个 Pod 能写多少"——大胃王 Pod 一写就是 8 卡，直接把租户占满；
2. **为什么 LimitRange 还要设默认值**：`defaultRequest` 给没写 requests 的 Pod 兜底，防止裸奔 Pod 不受限地抢资源；
3. **代入小王场景**：配额 8 卡 + LimitRange `max: 4 卡` → 单 Pod 最多吃一半，至少留 4 卡给同团队其他人；再把 requests 与 limits 分开记账，计费才知道"谁承诺了多少、实际隔离到多少"。

**代码解读：`tenant-a-full.yaml` 的 LimitRange 段——复制改名字即可开新租户**

```yaml
# ① 设计意图：一个文件 = 一个租户的完整隔离四件套（Namespace/Quota/LimitRange/NetworkPolicy）
apiVersion: v1
kind: LimitRange
metadata:
  name: limits
  namespace: tenant-a
spec:
  limits:
    - type: Container
      max: {nvidia.com/gpu: "4", cpu: "16", memory: 64Gi}   # ② 单 Pod 上限：最多 4 卡
      defaultRequest: {cpu: "2", memory: 8Gi}               # ③ 兜底：没写 requests 也有下限
```

- ① **为什么和 Quota 放一个文件**：配额是"团队总量"，LimitRange 是"单 Pod 上下限"，两者配合才能防"一个 Pod 要 8 卡把整个租户配额占满"；新租户 = 复制文件改名字；
- ② **`max` 是硬上限**：提交超限 Pod 会被拒绝（Forbidden），这是准入控制的第二道闸；
- ③ **`defaultRequest` 的意义**：开发者经常忘写 requests，默认值让"没写"的 Pod 也有下限，不会裸奔；
- ④ **输出判断**：被 LimitRange 拒绝的事件 reason 是 `LimitRange`（或 Forbidden），与 Quota 的 `QuotaExceeded` 分开看。

**真实样例输出**（示意，标注口径：无集群环境，输出按真实 kubectl）：

```bash
$ kubectl apply -f tenant-a-full.yaml
namespace/tenant-a created
resourcequota/quota created
limitrange/limits created
networkpolicy.networking.k8s.io/deny-other-tenants created

$ kubectl apply -f pod-want-5gpu.yaml
Error from server (Forbidden): ... exceeds the max limit 4 ...   ← 单 Pod 上限拦下
```

**调优注意事项**：
- ⚠️ **只给总量配额不给 LimitRange = 一个 Pod 能吃满租户**：这是真实事故现场（小王就栽在这），配 Quota 必须配 LimitRange；
- ⚠️ **计量单位两本账必须写清**：`requests.nvidia.com/gpu` 与 `limits.nvidia.com/gpu` 各自计、各自报，混着写看板上的配额就是错的；
- ⚠️ **高级用法别漏**：按 `scope` 给不同优先级类设**子配额**（如"高优最多 2 卡"），否则高优任务把额度全占了，低优任务永无机会；
- ✅ 新开租户的唯一标准动作：复制 `tenant-a-full.yaml` 改名字，五件套（Namespace + RBAC + NetworkPolicy + Quota + 审计）缺一不可。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task resources
```

运行两节点分配练习，检查不满足的作业为什么应Pending而非假运行。

应留证据：需求、可分配、已分配、Pending原因。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
CPU模拟器只验证规则，不验证实际Kubernetes调度和设备隔离。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

在真实集群只读核对Pod事件和节点资源。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p3-platform-system?unit=standard-p3-project)；[查看实训与环境要求](/courses/p3-platform-system/practice)。

<!-- commercial-depth:start -->
## 独立交付实训：总量够，不代表某个任务能排进去

集群有两台节点，每台两张卡，A、B 租户各提交一个两卡任务。两个任务可以各占一台节点。如果改成两台单卡节点，集群卡数仍然是二，但要求单节点两卡的任务无法运行。课程中必须把总容量、节点局部可满足性和租户配额分开，避免把碎片都归因于“调度器不好”。

### 明确调度模型

本节使用整数设备、单节点分配、先到先服务的可检查 CPU 模型；没有模拟抢占、时间片、显存共享、跨节点 gang scheduling 或真实设备利用率。租户配额限制已获分配的卡数，节点容量约束放置位置。一个任务即使未超配额，也可能因为没有连续可满足的节点资源而 Pending。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线两台两卡节点分配两个两卡任务，剩余 `[0,0]`；故障案例让 A 再申请一张卡，A 已达配额所以拒绝，而 B 后续单卡任务可能因容量不足等待；迁移案例节点改为 `[1,1]`，两卡任务都等待。输出中的 quota-rejected 与 pending 是不同原因，不得合并成“资源不够”。

### 将数字落回工程操作

真实集群还需核对 CPU、内存、拓扑、亲和性、污点、设备健康、资源请求和 LimitRange。每个调度失败保存完整 Pod spec、事件、节点 allocatable 和配额状态。使用配额不证明数据隔离，使用 namespace 也不自动完成全部网络、存储与凭据隔离。

参考答案：给未超配额但放不下的任务增加租户配额没有作用；增加总量但把新增设备分散在无法满足同节点需求的位置，也可能没有作用。先修改任务并行/放置需求或提供满足需求的节点，再验证吞吐和延迟是否值得资源成本。

独立任务：增加一个 3 卡任务并比较 `[2,2]` 与 `[3,1]` 两种相同总量布局。预先写出哪个能放置以及对已有任务的影响，再运行验证。将单节点教学假设写入报告，迁移到昇腾时替换设备资源键与拓扑描述，不改写配额、公平性与容量三种概念的边界。

参考：[Kubernetes Resource Quotas](https://kubernetes.io/docs/concepts/policy/resource-quotas/)。
<!-- commercial-depth:end -->
