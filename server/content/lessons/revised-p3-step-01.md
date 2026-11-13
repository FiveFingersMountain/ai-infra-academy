# 步骤① 装底盘（墙 1：装不上）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p3-step-01"}
```

<!-- commercial-depth:end -->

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
# ① 设计意图：capacity 与 allocatable 并排输出，一眼看出问题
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
# ② 核心逻辑：插件进程在不在、日志报没报错——掉线了先看这里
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
# ① 设计意图：演练 2（节点 NotReady）用的命令，就是升级路径的骨架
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

<!-- commercial-depth:start -->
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
<!-- commercial-depth:end -->
