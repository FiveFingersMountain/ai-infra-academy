# 完整讲义与学习安排 · GPU 算力平台与调度

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "source-p3-handbook"}
```

## 完整课程讲义汇编：GPU 算力平台与调度

本页将当前主线各章的完整正文、专属图示和实训说明集中，方便独立查阅。它是明确标注的汇编，不将重复内容计作新增原创课程。历史专题另有独立章节；P1保留已经批准的八节样板。

### 使用方式

先读目标地图，再按主线顺序完成；每章都有独立课包和三组案例。读完回到项目与复盘，提交原始证据、失败、迁移与决定。图片数字若为教学设定，应以对应实验的实际输入和字段定义为准。

### 本手册独立实验

下载本页课包运行 `python run_chapter.py`。它组合本课主线基线并检查字段门禁；故障改变阶段输入，迁移移除必要阶段。结果仅为方法验证，不能替代学员或真实环境验收。

---

## 课程单元 01 · 步骤① 装底盘（墙 1：装不上）

## 步骤① 装底盘（墙 1：装不上）


```chapter-delivery
{"uid": "revised-p3-step-01"}
```



```course-standard
{"sku":"p3","task":"device"}
```

> 本节目标：对教学节点清单核对可见设备与可分配数量，列出真实节点需采集的字段。

```mermaid
flowchart LR
 N0["设备与驱动"]
 N1["插件注册"]
 N2["节点资源"]
 N3["健康核对"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：设备可见、插件注册与业务可用是三层检查，不能只看npu-smi。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.1 步骤① 装底盘（墙 1：装不上）｜技术点 (1)(2)(8)

**小王的麻烦（本节共用）**：周一，小王把 GPU Operator 装上，节点一个接一个变 Ready，他松了口气。然后 `kubectl get node` 一看——`nvidia.com/gpu` 那一栏**什么都没有**。再查 Pod 事件，一堆 `FailedScheduling: insufficient nvidia.com/gpu`。装个驱动而已，怎么这么难？"装不上"这堵墙，拆开是三个问题：驱动谁装、卡谁上报、升级怎么办。

#### 技术点 (1)：GPU Operator 工作流——把"装驱动"从手工活变成自动活

**小王的麻烦**：小王以为"装驱动 = 拷个安装包上去跑一遍"。结果 GPU Operator 一装，每台机器上自动多出来好几个容器，他完全不知道谁在干活、谁该验什么。

**图解：GPU Operator 每个 GPU 节点上自动起三个容器**

```text
GPU Operator（Helm 装一次，集群级）
        │ 每个 GPU 节点上自动起 3 个容器（DaemonSet，每节点一份）
        ▼
┌──────────────────────────────┐
│ ① driver 容器                 │  装驱动 → 健康检查 → 报告"驱动 OK"
├──────────────────────────────┤
│ ② container-toolkit 容器      │  配置 nvidia-container-runtime / CDI
├──────────────────────────────┤
│ ③ device-plugin 容器          │  向 kubelet 注册 nvidia.com/gpu，上报 4 张卡
└──────────────────────────────┘
        ▼
节点 Ready，capacity.nvidia.com/gpu = 4  ← 调度器从此"看得见"这 4 张卡
```

**图解：从"装 Operator"到"Pod 跑起来"的全流程**

```text
小王提交一个要 1 张卡的 Pod
   │
调度器  在 4 张卡的节点里选一个装得下的 → 绑定
   │
kubelet  发现 Pod 要 nvidia.com/gpu → 调 Device Plugin 的 Allocate
   │
Device Plugin  返回设备 ID（GPU-xxxx…）
   │
kubelet  把设备 ID 注入容器（NVIDIA_VISIBLE_DEVICES 或 CDI 注解）
   │
容器内 nvidia-smi 能看到那张卡   ← "卡真的分到我了"
```

**三步推导**：
1. **为什么装驱动不能靠人肉**：节点会加、驱动要升级、装完还要验证健康——人肉在 2 台机器上都容易出错，何况以后要扩到 20 台；
2. **为什么拆成三个容器**：驱动（装 / 升级）、运行时（配置容器怎么用 GPU）、设备注册（告诉 kubelet 有几张卡）三个职责独立，各自能单独升级、单独查故障，不互相拖累；
3. **代入小王场景**：4 张卡挂 2 台机器 → 两个 driver DaemonSet 各装一次驱动 → 两台都 Ready 后 `capacity = 2 + 2 = 4`。如果一台机器挂了，容量自动变 2——**卡数是活的，不是写死的**。

**代码解读：`snippet_02.sh` 前 3 行——把"卡到底上没上来"变成两列数字**

```bash
## ① 设计意图：capacity 与 allocatable 并排输出，一眼看出问题
kubectl get node -o json | jq '.items[] | {name: .metadata.name,
  cap: .status.capacity["nvidia.com/gpu"], alloc: .status.allocatable["nvidia.com/gpu"]}'
```

- ① **为什么查 JSON 不查表格**：`kubectl get node` 的表格里没有 GPU 列，JSON 里 `capacity`（物理数）和 `allocatable`（还能分的数）两个字段并排，对比才看得见问题；
- ② **为什么两列一起看**：`cap=4 / alloc=4` 是干净状态；`cap=4 / alloc=2` 说明有 2 张卡被 Pod 占着或系统预留；`cap` 缺失说明设备没上报——问题在插件层；
- ③ **输出判断**：两列不一致 ≠ 没装好，先分清"被占了"还是"没上报"，再去 3.1.2 看插件日志。

**真实样例输出**（示意，标注口径：kubectl 命令需真实集群，本机无环境；格式与字段按真实 jq 输出）：

```bash
$ kubectl get node -o json | jq '.items[] | {name: .metadata.name,
  cap: .status.capacity["nvidia.com/gpu"], alloc: .status.allocatable["nvidia.com/gpu"]}'
{
  "name": "gpu-node-1",
  "cap": 2,
  "alloc": 2
}
{
  "name": "gpu-node-2",
  "cap": 2,
  "alloc": 0          ← 两列不一致：2 张卡都被占（或插件异常）
}
```

**调优注意事项（实战踩坑）**：
- ⚠️ **驱动版本与 CUDA 容器版本不匹配，是 Lab2 的头号坑**：装完节点 Ready 但容器里 `nvidia-smi` 报错，先查 NVIDIA 官方兼容矩阵，别让 driver 镜像 tag 和训练镜像的 CUDA 版本打架；
- ⚠️ **升级前必须锁镜像 tag**：operator 默认参数可能拉到 `latest`，一次升级让所有节点版本漂移，回滚都不知道回哪一版；
- ⚠️ **"节点 Ready" 不等于 "GPU 已注册"**：Ready 是 kubelet 的状态，GPU 容量是插件上报的，两个信号不要混着看；
- ✅ 验收动作固定两件套：`kubectl get node` 看 capacity / allocatable 两列 + 提交一个要卡的 Pod，容器内 `nvidia-smi` 必须能看到卡。

#### 技术点 (2)：Device Plugin 协议（面试高频）——kubelet 和插件的"三次握手"

**小王的麻烦**：面试官问"kubelet 怎么知道节点上有 4 张卡、怎么把卡分给 Pod？"小王只能说"装个插件呗"。细节一问三不知——他这才发现，自己会用命令，但不懂协议。

**图解：三次握手，一次说完**

```text
kubelet                      Device Plugin
  │                                │
  │─────① 注册（Unix socket）──────→│   插件说"我是谁、管什么资源"
  │←──────── 验证通过 ──────────────│
  │                                │
  │←───② ListAndWatch 长连接 ──────│   持续上报：现在有 4 张卡（设备 ID 列表）
  │       （插件掉线 = 这个流断了）    │
  │                                │
  │─────③ Allocate(请求 1 张卡)────→│   调度落定后按需分配
  │←──────── 设备 ID 列表 ─────────│
  │→ 注入 NVIDIA_VISIBLE_DEVICES / CDI → 容器内 nvidia-smi 可见
```

**图解：分配结果两种落地方式**

```text
方式 A：环境变量（传统）
  容器 env: NVIDIA_VISIBLE_DEVICES=GPU-6a1c…-8e2f
  → CUDA 运行时只认这一张卡

方式 B：CDI 注解（现代）
  annotations: cdi.k8s.io/nvidia.com/gpu=...
  → 容器运行时按 CDI 规格挂载设备节点 + 驱动库
两者本质一样：把"物理卡"映射进"容器"，让容器里的程序用得上
```

**三步推导**：
1. **为什么 GPU 要靠插件上报**：CPU、内存是标准资源，kubelet 自己数；GPU 是异构设备，厂商才知道它健不健康、长什么样，得靠插件"告诉"kubelet；
2. **为什么用长连接而不是轮询**：设备列表会变（插件掉线、卡热插拔），长连接一断 kubelet 立刻知道"容量该收回了"，轮询要等下一个周期才反应过来；
3. **代入小王场景**：4 张卡 = 4 个设备 ID 进 `ListAndWatch` 的列表；一个 Pod 要 1 卡 → `Allocate` 返回 1 个 ID → 容器里 `nvidia-smi` 只看到 1 张——**分配结果就是一张"设备 ID 清单"**。

**代码解读：`snippet_02.sh` 后 3 行——插件掉线的第一现场**

```bash
## ② 核心逻辑：插件进程在不在、日志报没报错——掉线了先看这里
kubectl -n gpu-operator get pods
kubectl -n gpu-operator logs -l app=nvidia-device-plugin-daemonset --tail=20
```

- ① **为什么先看 Pod 再看日志**：`get pods` 告诉你插件进程死了没（`CrashLoopBackOff`？`Running`？），日志告诉你为什么死（NVML 初始化失败 = 驱动没装好）；
- ② **为什么用 `-l` 标签选择器**：DaemonSet 每个节点一份，用标签一次看全所有副本，不用挨个敲 Pod 名；
- ③ **输出判断**：插件掉线 → 节点 `capacity` 里的 GPU **消失** → 存量 Pod 不受影响（卡已经给了），但**新 Pod 全部 Pending**——这就是 W8 故障演练的经典场景，先复现、再修，别一上来就重启。

**真实样例输出**（示意，标注口径：无集群环境，格式按真实日志）：

```bash
$ kubectl -n gpu-operator get pods
NAME                                   READY   STATUS            RESTARTS
nvidia-driver-daemonset-abc12           1/1     Running           0
nvidia-container-toolkit-daemonset-def  1/1     Running           0
nvidia-device-plugin-daemonset-gh56     0/1     CrashLoopBackOff  3   ← 插件挂了

$ kubectl -n gpu-operator logs -l app=nvidia-device-plugin-daemonset --tail=20
2026-11-12T08:10:12Z error: failed to detect NVML initialization ...   ← 驱动没装好
```

**调优注意事项**：
- ⚠️ **插件掉线的连锁反应必须背熟**：capacity 消失 → 新 Pod Pending；存量 Pod 照跑——这解释了"为什么之前能跑的任务没事，新的起不来"；
- ⚠️ **别把"重启插件"当修好**：CrashLoopBackOff 的根因在日志里（多半是驱动/运行时版本），不查根因重启多少次都没用；
- ⚠️ **节点重启后插件没自动拉起**：DaemonSet 一般会自动补，但如果 operator 被误删或 `--set` 参数错了，节点要重新注册，检查 socket 文件与插件版本；
- ✅ 判断插件异常用 `kubectl describe node` 对比 capacity 与 allocatable，再用事件和日志佐证——**证据链三件套，缺一不算排查完**。

#### 技术点 (8)：GPU Operator 深入（核心组件与升级路径）——升级驱动的五步曲

**小王的麻烦**：半年后要升级驱动。小王图省事，直接 `helm upgrade`——升级到一半，节点全变 NotReady，训练任务全掉。他这才知道：驱动升级有标准动作，跳一步都是事故。

**图解：三个 DaemonSet 的分工与版本链**

```text
GPU Operator chart（Helm）
   ├── driver 镜像 tag  ──────→ 装驱动（DaemonSet）
   ├── container-toolkit 镜像  → 配置运行时（DaemonSet）
   └── device-plugin 镜像      → 注册设备（DaemonSet）
                    │
        四个版本必须对齐：chart 版本 + driver + toolkit + device-plugin
        升级前先看官方 release note 的兼容矩阵
```

**图解：升级路径五步，一步都不能跳**

```text
改前                   改中                   改后
┌──────────┐ ① cordon ┌──────────┐ ⑤ uncordon ┌──────────┐
│ 节点在调度 │────────→│ 新 Pod 进不来 │←─────────│ 恢复调度   │
└──────────┘          └──────────┘            └──────────┘
                       ② drain 清空节点（Pod 迁走）
                       ③ 滚动升级 Operator（驱动/运行时/插件）
                       ④ 验证 capacity 重新上报 + 能跑 GPU Pod
                       ⚠️ 没验证就 uncordon = 把坏节点交给调度器
```

**三步推导**：
1. **为什么必须先 cordon**：封锁节点，调度器不再把新 Pod 放上来，否则升级到一半新任务冲进来跟着炸；
2. **为什么必须 drain 清空**：旧驱动还在被 GPU 任务用着，卸载/替换时正在跑的任务会直接挂，先清空、先止损；
3. **代入小王场景**：2 台机器 4 张卡 → 先 cordon + drain 机器 A（2 卡）→ A 上的任务迁到 B → A 升级 → 验证 A 的 `capacity=2` 重新上报 → uncordon A → 再处理 B。**全程只有 A 的 2 卡在"下线"，另外 2 卡继续干活**。

**代码解读：`snippet_06.sh` 演练 2——升级路径的骨架就是这一组命令**

```bash
## ① 设计意图：演练 2（节点 NotReady）用的命令，就是升级路径的骨架
kubectl cordon <gpu-node>                                # 封锁：新 Pod 不许来
kubectl drain <gpu-node> --ignore-daemonsets --delete-emptydir-data  # 清空：存量 Pod 迁走
kubectl get nodes ; kubectl get pods -A | grep -i pending # 观察：迁移结果与 Pending
```

- ① **为什么 `--ignore-daemonsets`**：DaemonSet 的 Pod 是每个节点必有的，drain 会拒绝驱逐它们，不忽略就直接卡住不动；
- ② **升级语义中间插入**：drain 完成之后、uncordon 之前，做 `helm upgrade` + 验证 `nvidia.com/gpu` 重新上报——演练命令管"封、清、看"，升级在中间那一步；
- ③ **输出判断**：升级完成的定义不是"Operator 变成 Running"，而是**容量重新上报 + 能跑 GPU Pod**；没有回滚记录的升级不算完成。

**真实样例输出**（示意，标注口径：无集群环境，格式按真实事件）：

```bash
$ kubectl cordon gpu-node-2
node/gpu-node-2 cordoned
$ kubectl get nodes
NAME         STATUS                     ROLES    ...
gpu-node-2   Ready,SchedulingDisabled   worker   ← cordon 生效
$ kubectl drain gpu-node-2 --ignore-daemonsets --delete-emptydir-data
pod/train-b-0 evicted
pod/svc-a-1   evicted
$ # …… 升级 Operator → 验证 capacity 重新上报 → 再 uncordon
$ kubectl uncordon gpu-node-2
node/gpu-node-2 uncordoned
```

**调优注意事项**：
- ⚠️ **升级前不查兼容矩阵 = 赌运气**：驱动必须与 CUDA 容器版本对齐，四件套（chart / driver / toolkit / device-plugin）版本必须一起锁，官方 release note 是唯一事实源；
- ⚠️ **没有回滚记录 = 升级白做**：记录旧驱动镜像 tag、旧 chart 版本，出问题 5 分钟内能滚回去，这是"升级完成"的组成部分；
- ⚠️ **drain 卡住的三大原因**：忘 `--ignore-daemonsets`、PDB 不允许驱逐、本地数据没处理（`--delete-emptydir-data` 没加）——逐项排查，别硬删 Pod；
- ✅ **先测一台，全绿再滚全集群**：单节点走完五步曲、验证通过，再动下一台；一次滚全部节点 = 自己把墙 1 又撞一遍。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task device
```

对教学节点清单核对可见设备与可分配数量，列出真实节点需采集的字段。

应留证据：设备、驱动、插件、allocatable。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
资源键由实际插件报告，不能把示例名称当通用昇腾标准。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

更换插件或卡型后重验资源与健康上报。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p3-platform-system?unit=standard-p3-project)；[查看实训与环境要求](/courses/p3-platform-system/practice)。


## 独立交付实训：设备可见到业务可用之间的五道门

接到一台昇腾服务器，`npu-smi` 能显示设备，只能证明当前宿主机层可枚举，不能证明容器可访问、设备插件已注册、调度器能分配或模型能正确运行。先画五层链路：宿主机设备与驱动 → 运行时与库 → 容器设备映射 → Kubernetes 插件与可分配资源 → 获得设备的业务 Pod。每层分别保存命令、版本、输出和时间。

### 版本与证据的组合

建立可替换环境清单：硬件型号、固件/驱动、CANN、容器运行时、设备插件、推理引擎、模型 revision、镜像 digest。兼容关系按对应版本的官方资料和实机验证，不使用“最新即可”的策略。CUDA 的设备资源键、共享机制与内核参数不能原样当作昇腾设置。把资源键放到配置，而非写死在课程正文或业务代码。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线检查五层证据字段齐全；故障输入只有宿主机可见，应列出其余缺失项；迁移输入缺少业务探针，应仍然未完成。这里实际执行的是能力清单检查，没有连接集群，`actual_engine_verified=false`。字段齐全表示可以开始真实验证，不构成设备已验收。

### 排障树与参考答案

Pod Pending 时先看调度事件和请求资源，再看节点可分配量、污点、亲和性、配额；不要先重装驱动。Pod 已启动却导入运行库失败，核对容器内库、ABI、挂载与权限；设备可见但推理失败，继续检查模型格式、算子与引擎版本。每次只改一个可解释变量，保存修改前后证据。不要在共享节点上任意重启运行时。

独立任务：把原本一个“设备正常”的布尔字段拆成五道门，并给每道门写一个可失败的探针。设备提供后，用独立 namespace、明确资源限额、短生命周期测试模型验证；保留清理命令和回滚方式。验收交付物是一张版本矩阵、一份失败定位记录及一个实际业务响应，而不是设备列表截图。

参考：[Kubernetes 设备插件](https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/device-plugins/)。具体昇腾插件安装与资源名称须随环境适配文件更新。

---

## 课程单元 02 · 步骤② 分资源（墙 2：抢卡）

## 步骤② 分资源（墙 2：抢卡）


```chapter-delivery
{"uid": "revised-p3-step-02"}
```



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
## ① 设计意图：上限、优先级、要卡的 Pod，三段放一个文件，一次性 apply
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
## ① 设计意图：配额占满后再提交，Pending 的 reason 把机制讲清楚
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
## ① 设计意图：一个文件 = 一个租户的完整隔离四件套（Namespace/Quota/LimitRange/NetworkPolicy）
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

---

## 课程单元 03 · 步骤③ 看健康（墙 3：看不见）

## 步骤③ 看健康（墙 3：看不见）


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

---

## 课程单元 04 · 步骤④ 拉高速（墙 3 的延伸：看不见的网络）

## 步骤④ 拉高速（墙 3 的延伸：看不见的网络）


```chapter-delivery
{"uid": "revised-p3-step-04"}
```



```course-standard
{"sku":"p3","task":"network"}
```

> 本节目标：用教学传输字节估算下界，说明为何实际时间可能更长。

```mermaid
flowchart LR
 N0["请求与通信"]
 N1["链路"]
 N2["带宽与等待"]
 N3["瓶颈假设"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：单机互联与跨机网络不同；带宽峰值不等于应用有效带宽。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.4 步骤④ 拉高速（墙 3 的延伸：看不见的网络）｜技术点 (5)：RDMA / NCCL

**小王的麻烦**：第三周，训练任务普遍变慢，老板说"加卡"！小王冷静地先查了查——4 张卡之间走的是 PCIe，因为 **A10 根本没有 NVLink**；跨节点通信又疑似降速。他想：加卡？先把路修好再说。

**图解：卡间通信的两条路——绕 CPU 和不绕 CPU**

```text
【CPU 一跳的慢路径】
GPU → 显存 → PCIe → CPU 内存 → 网卡 → 网络 → 对端 CPU → 对端 GPU
        两次拷贝 + 高延迟，通信量大时 CPU 就是瓶颈

【GPUDirect RDMA】
GPU → 显存 → 网卡 → 网络 → 网卡 → 对端 GPU 显存
        跳过 CPU 内存这一跳，少两次拷贝
```

**图解：NCCL 慢 ≠ 网卡坏——定位顺序固定四步**

```text
① 网卡速率     ethtool / ibstat      是不是降到了 1GbE？
② 端口误码     ethtool -S            有没有 CRC 错误在涨？
③ 交换机链路   到核心的链路 / 拥塞     单点 / 单链路限速？
④ NCCL 日志    找 P2P / SHM / NVLink  实际走了哪条路？
   └─ 顺序不能反：跳过前三步直接怪 NCCL，等于没定位
```

**三步推导**：
1. **为什么卡间通信要绕过 CPU**：每经过 CPU 内存一次 = 数据拷贝两次 + 延迟叠加，通信量一大就卡在 CPU 总线上；
2. **为什么 A10 之间没有"高速通道"**：A10 无 NVLink，单机内也走 PCIe（约 16 GB/s 量级，示意）；跨机走 RoCE/IB（约 12 GB/s 量级，示意）——拓扑决定带宽上限，不是调参能解决的；
3. **代入小王场景**：4 卡训练做梯度 AllReduce，通信量随卡数涨；走 PCIe 与走 NVLink 的带宽差 2~3 倍（示意），通信占比越高，"加卡不加性能"的拐点来得越早。

**代码解读：示意诊断命令链**（标注口径：基于讲义 5.2(5) / Lab6 的定位顺序编写；仓库无独立网络脚本，命令为示意）：

```bash
## ① 网卡速率：100000Mb/s 正常；1000Mb/s = 降速了
ethtool <ifname> | grep Speed
## ② 端口误码：CRC 错误在涨 = 链路质量差
ethtool -S <ifname> | grep -i crc
## ③ 交换机链路（维护窗口内查）
## ④ NCCL 日志：训练输出里找关键字
grep -E "P2P|SHM|NVLink" nccl.log | head
```

**真实样例输出**（示意，标注口径：无集群环境，NCCL 日志字段按真实输出格式）：

```text
## nccl.log 片段（示意）
[0] P2P transport: no request ... using SHM       ← 同机走共享内存
[0] NET/IB : connected to 10.0.0.2 port 1         ← 跨机走 IB / RoCE
[0] NCCL INFO NET : Using network AI 100G RDMA     ← 链路本身是好的
```

**调优注意事项**：
- ⚠️ **把 NCCL 慢都归因于网卡，是 Lab6 的头号坑**：先走完"网卡速率 → 端口误码 → 交换机链路 → NCCL 日志"四步，最后才轮到网卡背锅；
- ⚠️ **RoCE 要配无损 / ECN**：走以太网没配 PFC/ECN，一拥塞就丢包，RoCE 直接降速——这不是"卡不行"，是网络配置不行；
- ⚠️ **别忽略驱动与固件版本**：网卡驱动、固件、交换机固件版本不匹配也会掉速，升级前先对版本表；
- ✅ GPUDirect RDMA 是"跳一跳"的功夫：能省 CPU 一跳就省，这通常不是调参，是选型（网卡直连方案）时定下来的。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task network
```

用教学传输字节估算下界，说明为何实际时间可能更长。

应留证据：字节、有效带宽假设、拓扑与待测项。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
不把估算差值全部归因于网络，还需调度、同步与存储证据。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

昇腾集群补实际HCCL链路与通信时间线。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p3-platform-system?unit=standard-p3-project)；[查看实训与环境要求](/courses/p3-platform-system/practice)。


## 独立交付实训：网络连得上，为何多卡通信仍可能很慢

TCP 连通、带宽充足和集合通信高效是三种不同主张。先划分路径：发送进程 → 套接字/通信库 → 主机网络栈与网卡 → 交换网络 → 接收端；真实 RDMA 还涉及设备直通、注册内存、队列、拓扑和对应传输栈。不能用一次 ping 或本机 TCP 速率证明 HCCL 的端到端效率。

### 先验证数据完整，再谈性能

本节用真实 socketpair 发送已知字节序列，收端循环读到 EOF，记录实际接收长度与 SHA256。它验证本机字节流处理，不是跨机网络压测，更不是 RDMA 或设备集合通信。一次 recv 不保证拿到整个应用消息，这是将网络程序写成“偶发丢数据”的常见原因。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线发送 8192 字节并验证一致；故障仅发送 4096 字节，接收端应报告不完整；迁移发送 32768 字节并继续验证。运行时墙钟时间受本机负载影响，不设虚构带宽合格线。`rdma_tested=false` 是本实验的重要边界。

### 通信预算的手算

理想情况下，128 MiB 有效数据经过 16 GiB/s 有效单向带宽至少需要 0.0078125 秒；这不含时延、协议、排队、同步、分块和争用。网卡标称 Gbit/s 与报告 GiB/s 要先统一单位；不能以物理链路线速直接替代应用有效带宽。多租户时分别测空载、受控并发和真实负载，保留方向与并发数。

独立任务：给消息加入长度前缀，故意将发送切成小块，验证接收端不会把分包当消息边界。迁移到真实昇腾双机后，分开保存主机 TCP、设备通信微基准与训练/推理任务证据，核对版本、接口、rank、拓扑及业务负载。任何一次低速结果都先提出候选原因和区分实验，不直接调整共享交换机配置。

参考：[Python socket HOWTO](https://docs.python.org/3/howto/sockets.html)，[PyTorch distributed](https://docs.pytorch.org/docs/stable/distributed.html)。

---

## 课程单元 05 · 步骤⑤ 管数据（墙 3 的延伸：看不见的存储）

## 步骤⑤ 管数据（墙 3 的延伸：看不见的存储）


```chapter-delivery
{"uid": "revised-p3-step-05"}
```



```course-standard
{"sku":"p3","task":"storage"}
```

> 本节目标：比较课堂冷/热加载预算，明确哪些阶段计入用户等待。

```mermaid
flowchart LR
 N0["权重与数据"]
 N1["镜像或卷"]
 N2["加载"]
 N3["缓存"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：设备空闲可能在等镜像、权重或数据；热缓存结果不能替代冷启动。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.5 步骤⑤ 管数据（墙 3 的延伸：看不见的存储）｜技术点 (6)(12)

**小王的麻烦（本节共用）**：小王接到反馈"GPU 利用率不到 30%，训练任务却慢得离谱"。加卡没用。查到最后——**数据集在对象存储上，每个 epoch 都回源下载，GPU 一直在等数据**。管数据拆两个技术点：数据通路怎么走、缓存怎么分层。

#### 技术点 (6)：存储与数据通路——"GPU 慢"先查数据，别急着怪卡

**小王的麻烦**：小王第一反应是"卡被占满了"，一看监控——卡闲得很（利用率 20%），任务却慢。他第一次意识到：GPU 是算得快，**喂不喂得饱数据是另一回事**。

**图解：数据从哪来、往哪走**

```text
训练要吃数据，路径上每跳都可能卡：
对象存储（便宜、慢） → 并行文件系统/缓存 → 本地 NVMe/内存 → GPU
   ↑ 回源路径                            ↑ 命中路径
"GPU 慢"先查这里：iostat / iotop、PVC 带宽、缓存命中率
```

**图解：同一个 epoch，两种读法差 40 倍**

```text
10 GB 数据集每个 epoch 全量读一次：
本地 NVMe 2 GB/s   → 5 秒        ← 命中路径
对象存储 50 MB/s   → 200 秒      ← 回源路径
同一个 epoch，差 40 倍 → GPU 一直在等数据
```

**三步推导**：
1. **为什么 GPU 会等数据**：训练每步先取 batch 再算，IO 跟不上计算就空转——利用率低 + 任务慢两个信号同时出现，先怀疑数据没喂进来；
2. **为什么先查数据通路再怪卡**：`iostat` 看磁盘忙不忙、`iotop` 看谁在读写、PVC 带宽看卷的吞吐——三步走完再谈加卡；
3. **代入小王场景**：10 GB 数据集，本地 NVMe 2 GB/s 读 5 秒，对象存储 50 MB/s 读 200 秒（3 分 20 秒）——每个 epoch 白等 3 分多钟，一天几十个 epoch，全浪费在 IO 上。

**代码解读：示意排查命令链**（标注口径：基于讲义 5.2(6) / Lab5 流程；仓库无存储专项脚本，命令为示意）：

```bash
## ① 磁盘到底忙不忙：await 高 = IO 在排队
iostat -x 1 | grep nvme
## ② 谁在读写：GPU Pod 的进程在不在读
iotop -a | head
## ③ 缓存命中率：对象存储网关 / 缓存层指标
```

**真实样例输出**（示意，标注口径：无集群环境，iostat 字段按真实输出格式）：

```text
Device   r/s    w/s   rkB/s   wkB/s   await
nvme0n1  1234    0   2468      0     812ms      ← await 812ms，IO 在排队
```

**调优注意事项**：
- ⚠️ **"GPU 慢"先证伪存储，再谈优化引擎**：`iostat` / `iotop`、PVC 带宽、缓存命中率三步走完，结论才有依据——这是 Lab5 的纪律；
- ⚠️ **三种存储对比必须控变量**：同任务、同批次、同数据量，只换存储后端——不控变量比出来的差异不可信；
- ⚠️ **别用缓存冒充存储**：命中率高的缓存测出来的速度不是存储的真实能力，报告里冷 / 热要分开写；
- ✅ 大文件 / 多文件场景先看 `iostat` 的 await 和带宽，命中率指标和 `iotop` 交叉验证，用数字定位到层。

#### 技术点 (12)：数据通路与缓存分层——热点预加载，命中先走上层

**小王的麻烦**：小王"预加载"了热点数据集之后，训练一步从 10 分钟降到 2 分钟。他这才明白：数据通路不是一条线，是一套**分层缓存**，每一层都在换钱买时间。

**图解：缓存分层金字塔——命中走快层，未命中才回源**

```text
        ┌────────────┐
        │ 内存 / 显存  │   最快，容量小，命中一次少一次拷贝
        ├────────────┤
        │ 本地 NVMe   │   训练前把热点数据集预加载到这里
        ├────────────┤
        │ 缓存/文件系统 │   便宜一点、快一点
        ├────────────┤
        │ 对象存储    │   最便宜、最慢，只当回源
        └────────────┘
读的顺序：先命中上层，未命中才往下层回源
```

**图解：预加载前后——同一个 10 GB，一个在等、一个在算**

```text
预加载前：每个 epoch 回源对象存储 → 一步等 3 分 20 秒
预加载后：热点数据在本地 NVMe → 一步等 5 秒
             ↑ 同样是 10 GB，GPU 一个在等数据、一个在算
```

**三步推导**：
1. **为什么热点要预加载**：训练每个 epoch 都读同一批数据，每次都回源就是重复浪费——预加载把"每 epoch 回源"变成"一次拷贝、n 次命中"；
2. **为什么命中率决定有效带宽**：`有效带宽 = 命中率 × 本地带宽 + (1 − 命中率) × 回源带宽`——命中率就是性能杠杆；
3. **代入小王场景**：命中率 90% → 0.9×2 GB/s + 0.1×0.05 GB/s ≈ 1.8 GB/s；命中率 0 → 0.05 GB/s——**差 36 倍，改的是数据通路，不是 GPU**。

**代码解读：示意预加载配置**（标注口径：基于讲义 5.2(12)；仓库无存储专项脚本，命令为示意）：

```bash
## ① 训练前把热点数据集拉到本地 NVMe（一次拷贝）
cp -r /mnt/objstore/dataset /mnt/local/nvme/ 2>&1 | tail -1
## ② 训练进程从本地读：命中即走 fast path，未命中才回源
## ③ 输出判断：第一次（冷）与后续（热）的耗时差 = 缓存收益
```

**真实样例输出**（示意，标注口径：示意数据，用于说明冷热差异量级）：

```text
cold: 10GB 回源，200.3s   ← 对象存储
hot : 10GB 本地，  5.1s   ← 本地 NVMe
→ 命中率 90% 场景，有效带宽 ≈ 1.8 GB/s
```

**调优注意事项**：
- ⚠️ **热点数据集不预加载 = GPU 给存储打工**：epoch 越短、数据越热点，回源浪费越大——预加载是训练前必做动作；
- ⚠️ **只测第一次读（冷缓存）当结论，严重低估性能**：报告必须标注冷 / 热，Lab5 的验收就是看你会不会分开报；
- ⚠️ **不是所有数据都值得缓存**：一次性数据、无热点的场景，加缓存层是纯开销——先看访问模式再决定分层；
- ✅ 缓存分层按"热度"放：热点放内存 / 本地 NVMe，冷数据留在对象存储，用命中率指标说话，不靠感觉。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task storage
```

比较课堂冷/热加载预算，明确哪些阶段计入用户等待。

应留证据：文件规模、阶段、冷热状态、加载时间。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
真实吞吐与缓存命中必须测量，不以文件大小除带宽代替完整启动。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

换对象存储或PVC后重测启动与故障恢复。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p3-platform-system?unit=standard-p3-project)；[查看实训与环境要求](/courses/p3-platform-system/practice)。


## 本章实战：数据能读出来，还要证明读的是正确那份

模型启动慢可能发生在下载、存储读取、反序列化、传到设备、图编译或就绪之前。另一个更隐蔽的问题是文件读取成功却内容不完整。本章先实际验证写入、读取、哈希与替换，再设计真实冷启动阶段的观测边界。

Python 标准库实验在临时目录执行文件 I/O 和 fsync，不测试并行文件系统、NPU权重加载或断电恢复。先修是字节、内容哈希、挂载与进程权限。

### 沿图拆开数据路径

| 阶段 | 可观察的证据 | 不能混用的结论 |
| --- | --- | --- |
| 拉取/读取 | 来源、字节量、开始/结束与异常 | 存储读取速度不是模型就绪时间 |
| 内容校验 | 完整长度、哈希与版本清单 | 文件存在不代表内容正确 |
| 解析/加载 | 框架日志、CPU内存与实际模型身份 | import成功不等于权重已加载 |
| 设备与编译 | 设备内存、执行与编译阶段 | Pod Running不代表能接业务 |
| 首请求 | 探针、实际请求与质量 | 健康路径200不代表回答正确 |

8GiB 除以假设1GiB/s是8秒的理想读取下界，没有包含其余阶段。真实冷/热比较还必须说明缓存状态；本章第二次读取即使更快，也不能自动解释为你已控制并验证操作系统缓存。

```bash
python run_chapter.py --case baseline --out storage-baseline
python run_chapter.py --case fault --out storage-fault
python run_chapter.py --case transfer --out storage-transfer
```

基线写入4096字节、flush/fsync后读回，核对长度和哈希。故障组主动改坏一个字节，文件仍能读但 matches=false。迁移组使用更大文件并通过临时文件替换目标，atomic_replace=true；它只说明本次调用了替换操作，不证明跨文件系统或断电后的持久性。

os_cache_controlled=false 与 power_loss_durability_verified=false 都有实际含义，不能为了让报告全绿而删掉。时间字段是本机这次操作的观察，不适合直接拿来给NPU平台做吞吐承诺。

```answer
完整性校验先于性能解释。读到损坏内容的“高吞吐”没有交付价值；原子替换也不自动覆盖目录持久化、远端语义与并发读。反证可能来自实际挂载：两台节点看到不同版本文件，即使各自的单机读写正常，平台数据一致性仍需检查。
```

独立任务：为真实或教学权重产物写版本/哈希清单，再把启动划为读取、解析、设备加载和就绪四段。固定输入、记录缓存条件及失败，说明最小补测怎样区分存储慢与CPU解析慢。没有真实模型环境时提交方法验证，不生成虚构的加载日志。

来源：[Python 文件与同步接口](https://docs.python.org/3/library/os.html)、[Kubernetes 存储卷](https://kubernetes.io/docs/concepts/storage/volumes/)。

---

## 课程单元 06 · 步骤⑥ 切共享（墙 2 的延伸：卡不够分）

## 步骤⑥ 切共享（墙 2 的延伸：卡不够分）


```chapter-delivery
{"uid": "revised-p3-step-06"}
```



```course-standard
{"sku":"p3","task":"quota"}
```

> 本节目标：运行两个租户争用同一资源，检查超配额拒绝与合法排队。

```mermaid
flowchart LR
 N0["租户与需求"]
 N1["配额"]
 N2["调度"]
 N3["公平复核"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：Namespace与配额不提供完整数据/网络安全隔离；优先级可能造成饥饿。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.6 步骤⑥ 切共享（墙 2 的延伸：卡不够分）｜技术点 (7)：GPU 共享粒度——MIG 与时间片

**小王的麻烦**：5 个团队抢 4 张卡，小王想"把一张卡切成 8 块分给 8 个人"。兴冲冲一查 NVIDIA 支持矩阵——**A10 根本不支持 MIG**。他这才知道：共享不是想切就能切，切法和卡的型号绑定。

**图解：三种共享方式，隔离与成本各不同**

```text
一张 24G 卡怎么给多个人用？
┌──────────────┬───────────────────┬──────────────┐
│ MIG（硬件切分） │ 时间片（轮流用）     │ 整卡独占       │
│ 显存/算力独立  │ 共享整卡，切换有开销   │ 谁占谁用       │
│ 隔离最好      │ 隔离弱              │ 最稳定         │
│ A100/H100…支持│ 几乎所有卡都行       │ 所有卡         │
└──────────────┴───────────────────┴──────────────┘
A10 / L20：不支持 MIG！→ 只能时间片或整卡
口诀：要隔离用 MIG，要省钱用时间片，要稳定用整卡独占
```

**图解：支持矩阵不是猜的，是查的**

```text
卡                MIG？        常见切法（示意）
A100 / H100       ✅ 支持      最多 7 个独立实例
A30              ✅ 支持      最多 4 个
A10 / L20         ❌ 不支持    别想了
实施前必查：NVIDIA 官方 MIG 支持矩阵（讲义 5.4 有链接）
```

**三步推导**：
1. **为什么 MIG 隔离最好**：硬件级切分，显存 / 算力 / L2 各自独立，一个实例崩了不影响邻居——隔离是它最大的卖点；
2. **为什么 A10 不支持**：MIG 只支持 Ampere/Hopper 系列（A100/A30/H100 等），实施前必须先查 NVIDIA 支持矩阵——**选型错，方案全错**；
3. **代入小王场景**：一张 A100 可切多个独立实例（示意最多 7 个）；而 4 张 A10 → MIG 路不通，**只能时间片共享或整卡独占**——共享方案先看卡，再谈切法。

**代码解读：示意查询命令**（标注口径：基于讲义 5.2(7)；仓库无独立脚本，命令为示意）：

```bash
## ① 设计意图：先确认卡支不支持 MIG，再谈共享方案
nvidia-smi -q -d MIG
## ② 核心字段：MIG Mode: N/A = 不支持；Enabled = 可切
## ③ 输出判断：N/A → 走时间片或整卡；Enabled → 按实例规格切
```

**真实样例输出**（示意，标注口径：无集群环境，nvidia-smi 字段按真实输出格式）：

```text
$ nvidia-smi -q -d MIG
MIG Mode:
    Current      : N/A            ← A10 不支持，别想了
$ nvidia-smi --query-gpu=name,mig.mode.current --format=csv
name         mig.mode.current
NVIDIA A10    N/A
NVIDIA A100   Enabled           ← 支持，但你没这个卡
```

**调优注意事项**：
- ⚠️ **机制与目标错配是 W4 的头号坑**：要隔离用时间片、要省钱用整卡——反着来，两头不讨好；
- ⚠️ **时间片共享 ≠ 免费**：切换有开销、隔离弱，一个 Pod 打满会拖同卡邻居——共享的同时，配额 / 优先级照配，抢卡问题还在（回到 3.2）；
- ⚠️ **别把时间片当 MIG 的替代品**：隔离等级完全不同，线上推理和离线训练混在同一张时间片卡上，抖动会互相传染；
- ✅ 选型先查支持矩阵、再对业务需求：要隔离用 MIG、要省钱用时间片、要稳定用整卡独占——**三条路选一条，写进决策表**。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task quota
```

运行两个租户争用同一资源，检查超配额拒绝与合法排队。

应留证据：tenant、quota、分配轨迹、等待。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
记录拒绝和等待；高利用率不意味着租户公平。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

增加抢占策略后复核被抢占作业的恢复。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p3-platform-system?unit=standard-p3-project)；[查看实训与环境要求](/courses/p3-platform-system/practice)。


## 本章实战：资源配额挡住超用，并没有证明数据隔离

租户A的配额只有一个设备单位，节点仍有空闲时第二个请求被拒绝；另一种配置按优先级让B先占资源，A开始排队。你需要同时解释额度、公平、共享与数据边界，而不是把Namespace画成一个万能安全盒。

本章实际运行教学资源准入规则，不执行硬件切片、MIG或NPU虚拟化。先修包括设备资源单位、Namespace/ServiceAccount、配额与可见数据规则。实际共享能力必须按设备、插件和运行时核对，NVIDIA MIG不能直接写成昇腾功能。

| 边界 | 约束什么 | 不自动约束什么 |
| --- | --- | --- |
| ResourceQuota | 被准入的资源声明与数量 | 每次实际设备使用率、模型质量 |
| 请求/限制 | 当前插件暴露的资源单位 | 未配置的物理切分或绝对公平 |
| 身份与RBAC | 谁可以操作哪些API对象 | 运行进程的全部网络/数据访问 |
| 网络与数据策略 | 授权连接、卷与资料可见性 | 其他层的身份错误或缓存越权 |
| 硬件/运行时隔离 | 对应机制实际提供的边界 | 端到端应用安全认证 |

```bash
python run_chapter.py --case baseline --out tenancy-baseline
python run_chapter.py --case fault --out tenancy-fault
python run_chapter.py --case transfer --out tenancy-transfer
```

基线按额度接纳合法请求；故障组即使有空闲容量也应拒绝租户超用；迁移组按声明优先级重排后，放置结果会改变。检查每个任务的status、reason、node、remaining，以及data_isolation_proven=false。

配额拒绝与资源不足分别记录，不用一个“失败”概括。高优先级能改变先后次序，但本模型没有承诺长期公平或防饥饿；真实策略还需要等待时间、抢占副作用和业务优先级的验收。

### 最小隔离测试怎样设计

至少包含两种真实身份、各自资源和资料、允许与拒绝路径。除正常访问外，测试跨租户引用、共享缓存、卷权限和日志；将“请求未被调度”与“数据未泄漏”分别留证。平台资源实验本身不能代替这些安全测试。

```answer
空闲资源与租户额度是独立约束，配额拒绝不一定是调度器出错。Namespace、配额和共享策略各有边界，不能由一个Python分配结果宣布安全隔离通过。反证之一是被拒绝分配设备的身份仍能读取另一租户的资料，说明资源控制与数据授权没有闭合。
```

独立交付：写出两租户的资源/网络/资料访问矩阵，设计一次合法排队、一次超额度拒绝和一次数据越权反例。真实昇腾共享配置留存实际资源键、单位、隔离说明和现场测试；未执行部分保留待验收。

来源：[Kubernetes 多租户](https://kubernetes.io/docs/concepts/security/multi-tenancy/)、[资源配额](https://kubernetes.io/docs/concepts/policy/resource-quotas/)、[NVIDIA MIG 文档](https://docs.nvidia.com/datacenter/tesla/mig-user-guide/)。

---

## 课程单元 07 · 步骤⑦ 定口径（墙 4：算不清）

## 步骤⑦ 定口径（墙 4：算不清）


```chapter-delivery
{"uid": "revised-p3-step-07"}
```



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
## ① 参数设计：file 是 kubectl 导出的 Pod 快照，price 是单价入参（示例 12 元/卡小时）
ap.add_argument("--file", default="pods.json")
ap.add_argument("--price", type=float, default=12.0, help="卡小时单价（元）")
## ② 核心逻辑：只数 limits.nvidia.com/gpu，按创建时间算小时，按 namespace 聚合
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
## ③ 输出判断：最后一行打印口径——分配量估算，生产用 DCGM 积分区分“分配”与“使用”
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

---

## 汇编后的最终验收

重画完整系统与业务流，选择一个未见输入，再现一个故障并给出决定。对每个关键结论引用原始字段、命令与版本；哈希核对一致性，不证明真实性。没有设备时明确列出待验项。专家审查、学员试学与真实昇腾结果不预填通过。

[回到本课项目](/learn/p3-platform-system?unit=standard-p3-project) · [回到复盘](/learn/p3-platform-system?unit=revised-p3-review)
<!-- commercial-depth:end -->
