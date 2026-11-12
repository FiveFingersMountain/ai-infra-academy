# 完整讲义与学习安排 · GPU 算力平台与调度

> 本页收录刷新后的课程讲义和学习安排。图文阅读、代码运行与实际 GPU / 多卡实验分别进行；讲义中的班型、算力和人工服务安排以购买订单实际约定为准。

[打开本课配套代码与下载](/courses/p3-platform-system/code)

# p3 · 算力平台与调度系统班（10 周）

> 适用版本：Kubernetes 1.32 / GPU Operator 25.x / DCGM 4.x / Prometheus 3.x / Grafana 11.x
> 课程编号：p3 ｜ 总学时：80h ｜ 班型：系统班 10 周，≤40 人 ｜ 价格带：¥6,980~8,980
> 前置：Linux + Docker + Kubernetes 基础（能独立部署 Deployment/Service，会看 Pod 事件与日志）
> 上游文档：`CURRICULUM.md` 第 3、4、5、6、7、8、10 节

---

## 1. 课程定位

**一句话**：把“会用 kubectl 起 Pod”的人，训练成“能对一张 GPU 从入库、分配、隔离到回收全程负责”的平台工程师。

很多公司都有“GPU 平台”：能提交任务，能看 Pod 状态，然后呢？卡被谁占了不知道，排队三小时没人管，利用率 30% 还在扩容，坏了靠重启，账单按部门平摊。这不是平台，是一层昂贵的壳。

本课解决四个具体问题：

1. 自建还是上云，怎么用一张 TCO 表说清楚，而不是拍脑袋；
2. 多租户怎么隔离，怎么配额，怎么抢占，让“重要任务”真的能插队；
3. GPU 到底用没用上，指标口径怎么统一，怎么不被“分配率 95%”骗；
4. 出故障时怎么定位、怎么演练、怎么写出能防复发的报告。

结课时，学员交付的是一套**能多租户、能配额、能监控、能演练、能算账**的 K8s GPU 平台。

**在整棵树里的位置**：L2 方向 C 的主干课，L3 作品层。向上衔接 p4 的大规模调度与容错，向下承接 u2/u3 的 K8s 基础。

---

## 2. 适合与不适合

### 适合

- 运维、平台、SRE，1~5 年经验，日常要接“卡不够”“任务排队”“平台又挂了”；
- 管过 K8s，但 GPU 部分只停留在装驱动、跑 `nvidia-smi`；
- 正在做或准备做 GPU 集群建设、多租户改造、利用率治理；
- 能保证每周 8~10 小时（3h 直播 + 1h 答疑 + 5~7h 实验）。

### 不适合

- 没独立部署过 K8s 工作负载的人 → 先上 u2，否则实验全程在补基础；
- 想学 CUDA 编程、GPU 驱动开发、模型推理优化的人 → 本课不教，去看 p2/p4；
- 只想考一张 K8s 证书的人 → 本课不做题库训练，考纲覆盖也不完整；
- 希望“学完保证升职 / 保证进大厂”的人 → 本课只交付平台作品与排障能力。

**一句话判断**：如果你能说清“分配率”和“利用率”的区别，并拿得出一次真实故障的复盘，你已经具备大半基础；如果两个都答不上，这门课能补上平台工程最缺的那层“口径与证据”。

---

## 3. 前置与入学测评

**硬性前置**：能独立完成 Deployment/Service/ConfigMap 部署，理解 requests/limits、探针、命名空间；不要求 GPU 经验。

**入学测评（30 分钟，在线）**

| 模块 | 题量 | 考察点 | 低于阈值怎么办 |
|---|---|---|---|
| Kubernetes | 8 | Pod/Deployment/Service、探针、资源限制、事件排查 | 先补 u2 的 W3~W5 |
| Linux | 6 | 进程、权限、cgroup、磁盘、网络工具 | 预科资料 + 助教 1 次答疑 |
| 网络 | 4 | IP/端口/DNS/NAT、抓包基本操作 | 预科资料，实验前自测 |
| 监控 | 4 | 指标类型、PromQL 基础、告警阈值 | 预科资料 + W7 前补课 |

- 总分 ≥ 60 正常入班；45~59 入班但需完成预科任务；< 45 建议延期一期。
- 不考编程；不要求会 Go，但实验需要能改 YAML 和写 20 行 Python/Shell。
- 环境：共享 K8s 集群 + 2×A10，按命名空间配额，每人每周 12h；集群级操作由讲师在演示环境完成。

---

## 4. 可验证目标

结课时，学员必须能独立完成以下动作：

1. 用 TCO 表对比自建与云租，给出 3 年成本、弹性、合规与人力投入的取舍；
2. 从零装好 GPU Operator，验证 Device Plugin 上报、卡型号与健康状态；
3. 配出配额、优先级与抢占策略，证明高优任务能在 5 分钟内拿到卡；
4. 用命名空间、RBAC、NetworkPolicy、资源配额做出可审计的多租户隔离；
5. 解释 GPU 训练/推理的数据通路，定位一次存储或网络导致的吞吐下降；
6. 用 DCGM + Prometheus + Grafana 做出平台看板，统一“分配率/利用率/排队/碎片”口径；
7. 完成 3 类故障演练，写出“现象—定位—修复—防复发”的报告；
8. 算出每卡小时成本与部门分摊账单，提出可执行的利用率治理方案。

**不包含**：K8s 源码、调度器插件开发、CUDA 编程、模型训练调优。

---

## 5. 模块大纲

| 周次 | 主题 | 关键内容 | 实验 | 产出 |
|---|---|---|---|---|
| W1 | 平台需求与架构 | 自建 vs 云、TCO、SLA、集群分层、控制面与数据面、容量池 | Lab1：为一个 32 卡团队做架构与 TCO | 架构图 + TCO 表 |
| W2 | K8s 回顾 + GPU 接入 | 调度链路、GPU Operator、Device Plugin、驱动/容器运行时、MIG | Lab2：装 Operator，验证卡上报与分配 | 可用 GPU 节点 |
| W3 | 调度、配额与抢占 | requests/limits、ResourceQuota、PriorityClass、Preemption、拓扑感知 | Lab3：配额 + 优先级 + 抢占实测 | 调度策略配置 |
| W4 | 多租户与隔离 | Namespace、RBAC、NetworkPolicy、PodSecurity、配额边界、审计 | Lab4：两个租户互不可见、不可抢卡 | 多租户方案 |
| W5 | 存储与数据通路 | PVC/CSI、对象存储、缓存分层、数据集加载、IO 基准 | Lab5：同一任务换三种存储做 IO 对比 | IO 基准报告 |
| W6 | RDMA/IB 与网络瓶颈 | RoCE/IB、GPUDirect、NCCL 流量、交换机与拓扑、降速定位 | Lab6：带宽测试 + 注入 IB 降速 | 网络诊断记录 |
| W7 | 监控与告警 | DCGM 指标、Prometheus 抓取、Grafana 面板、告警分级、口径统一 | Lab7：平台看板 + 3 条告警 | 监控看板 |
| W8 | 故障演练与 SRE | OOM、NotReady、调度死锁、IB 降速；应急、复盘、防复发 | Lab8：3 类故障演练 | 故障演练报告 |
| W9 | 计费与利用率治理 | 卡小时、账单归因、配额回收、闲置识别、成本分摊 | Lab9：计费脚本 + 治理方案 | 成本分摊表 |
| W10 | Capstone 答辩 | 架构复盘、指标口径、故障证据、答辩与互评 | Capstone 终审 | 平台 + 看板 + 报告 |

**每周节奏**：1 次直播（3h，原理 + 演示 + 故障拆解）+ 1 次答疑（1h）+ 实验（5~7h）。集群类实验必须在维护窗口内完成，逾期不补。

**为什么这样排**

- 前 4 周先解决“卡怎么接进来、怎么分出去”，这是平台的地基；
- 第 5~6 周补数据通路与网络，因为大部分“GPU 慢”其实不是 GPU 的问题；
- 最后 4 周做监控、故障、成本与答辩，把平台从“能用”推到“能被信任、能被算账”。

### 5.1 系统架构：GPU 平台分层视图

**宏观视图**：平台 ≠ 一堆 Pod，是“接卡、分卡、隔离、监控、算账”五层：

```text
用户入口：kubectl / 平台 API / Notebook / 训练框架
   ▼
① 控制面：kube-apiserver + scheduler
   ├─ 队列调度：Volcano / Kueue（排队、配额、优先级）
   ├─ 准入控制：ResourceQuota / LimitRange / PodSecurity
   └─ 扩展：Device Plugin（nvidia.com/gpu 上报与分配）
   ▼
② GPU 接入层：GPU Operator
   ├─ Driver（DaemonSet 安装/升级/健康检查）
   ├─ Container Toolkit（nvidia-container-runtime / CDI）
   └─ 切分：MIG / 时间片（vGPU）
   ▼
③ 数据面：GPU 节点池 ＋ 存储（PVC/CSI、对象存储、缓存分层）＋ 网络（RoCE/IB）
   ▼
④ 可观测：dcgm-exporter → Prometheus → Grafana；告警分级（P1/P2/P3）
   ▼
⑤ 治理：配额、计费（卡小时归因）、审计、容量报告
```

**关键认知**：

- **控制面与数据面分离**：调度器只做“分配决策”，真正的卡分配发生在 kubelet 与 Device Plugin 之间；
- **GPU 是 Extended Resource**：kubelet 通过 `nvidia.com/gpu` 上报，`requests` 才能被调度器看见；
- **配额、优先级、抢占是三件事**：Quota 管“最多能要”，Priority 管“谁先挑”，Preemption 管“能不能踢人”——只配 Quota 不配 Priority，高优任务不会插队。

### 5.2 关键技术微观拆解

#### (1) GPU Operator 工作流（W2）

```text
GPU Operator（Helm 部署）→ 每节点 DaemonSet：
  驱动容器（装驱动 → 健康检查）→ Container Toolkit（配置运行时）
  → Device Plugin（注册到 kubelet）→ 节点 Ready 且 capacity.nvidia.com/gpu=N
Pod 请求 nvidia.com/gpu: 1 → 调度器选节点 → kubelet 调 Device Plugin.Allocate
  → 返回 NVIDIA_VISIBLE_DEVICES / CDI 设备 → 容器内 nvidia-smi 可见
```

#### (2) Device Plugin 协议（面试高频）

- kubelet 与插件通过 **Unix socket** 通信（`ListAndWatch` 上报设备、`Allocate` 分配）；
- 分配结果 = 设备 ID 列表，注入 `NVIDIA_VISIBLE_DEVICES` 或 CDI 注解；
- 插件掉线 → 节点 GPU 资源从 capacity 消失 → Pod 变 Pending，这是 W8 演练的经典场景。

#### (3) 配额 / 优先级 / 抢占（W3）

- `ResourceQuota`：**准入控制**，写操作时拒绝超限（`exceeded quota` 事件）；
- `PriorityClass`：调度优先级数值，不保证“来了就插队”；
- **Preemption**：高优任务无位可调时，驱逐低优 Pod 腾位；被驱逐 Pod 有优雅期；
- 组合拳：`Quota（上限）+ PriorityClass（排序）+ 驱逐（清理）`缺一不可，见 5.3 样例。

#### (4) DCGM 指标口径（W7）

| 指标 | 含义 | 常见误用 |
|---|---|---|
| `DCGM_FI_DEV_GPU_UTIL` | SM 利用率（采样时刻） | 当平均利用率 |
| `DCGM_FI_DEV_MEM_COPY_UTIL` | 显存搬运利用率 | 当显存占用 |
| `DCGM_FI_DEV_FB_USED` | 显存已用 | 当算力占用 |
| `DCGM_FI_DEV_POWER_USAGE` | 瞬时功率 | 直接算电费（应积分） |

- 平台看板必须**按 1 分钟采样积分**，瞬时值会骗人；
- “分配率 vs 利用率”的四指标口径见 6.3，那是本课全部容量结论的地基。

#### (5) RDMA / NCCL（W6）

- **GPUDirect RDMA**：跳过 CPU 内存一跳，数据直接从 GPU 到网卡；
- **RoCE vs IB**：RoCE 走以太网 + 无损/ECN 配置；IB 独立网络，带宽与延迟更好但贵；
- **降速定位顺序**：网卡速率 → 端口误码 → 交换机链路 → NCCL 日志（`P2P`/`SHM`/`NVLink` 关键字）——NCCL 慢不一定是网卡问题。

#### (6) 存储与数据通路（W5）

- GPU 吃数据：数据集 →（缓存分层）→ 本地/内存 → 训练推理；
- “GPU 慢”先查数据通路：`iostat` / `iotop`、PVC 带宽、缓存命中率；
- 三种存储对比实验（Lab5）必须**控变量**：同任务、同批次、同数据量。

#### (7) GPU 共享粒度：MIG 与时间片

- **MIG**：把一张卡切成多个独立实例，隔离最好，但只支持 Ampere/Hopper 系列（A100/A30/H100 等）；**A10 / L20 不支持 MIG**，实施前必须先查 NVIDIA 支持矩阵；
- **时间片（vGPU/time-slicing）**：多 Pod 共享一张卡，切换有开销、隔离弱，适合实验与低优任务；
- 选型口诀：**要隔离用 MIG，要省钱用时间片，要稳定用整卡独占**。

#### (8) GPU Operator 深入：核心组件与升级路径

- 实际部署三个核心 DaemonSet：**driver**（安装/升级 NVIDIA 驱动）、**container-toolkit**（配置 `nvidia-container-runtime`/CDI）、**device-plugin**（向 kubelet 注册 GPU）；
- 驱动版本必须与 CUDA 容器**兼容矩阵**对齐（NVIDIA 官方矩阵可查）；版本不匹配是 Lab2 的头号坑；
- **升级路径**：`cordon` → `drain`（清空节点）→ 滚动升级 Operator → 验证 `nvidia.com/gpu` 重新上报 → `uncordon`；
- 回滚要有备份：记录旧驱动镜像 tag、旧 Operator chart 版本；**没有回滚记录的升级不算完成**。

#### (9) 调度深入：Extended Resource 与调度链路

- `nvidia.com/gpu` 是 Extended Resource：调度器按 Pod 的 `requests` 匹配节点 `allocatable`；
- GPU 节点通常带 taint（如 `nvidia.com/gpu=present:NoSchedule`），Pod 必须加 toleration；
- **拓扑感知**：TP 推理要求同一 NVLink 域的卡；跨域会掉到 PCIe 带宽（见 p2 的 TP 分析）；
- Volcano/Kueue 在默认调度器之上加"队列 + 配额 + 优先级"，解决"整卡粒度 + 排队"场景，与 K8s 原生调度互补。

#### (10) 配额与 LimitRange 的关系

- `ResourceQuota` 管**命名空间总量**（requests/limits 分别计），`LimitRange` 管**单个 Pod 的上下限**；
- 两者配合才能防"一个 Pod 要 8 卡把整个租户配额占满"；
- 高级用法：按 `scope` 给不同优先级类设置**子配额**（如"高优最多 2 卡"）；
- 计量单位要写清：`requests.nvidia.com/gpu` 与 `limits.nvidia.com/gpu` 是两本账。

#### (11) DCGM 指标家族（看板设计的基础）

- **利用率**：`DCGM_FI_DEV_GPU_UTIL`（SM）、`DCGM_FI_DEV_MEM_COPY_UTIL`（显存带宽）；
- **时钟**：`DCGM_FI_DEV_SM_CLOCK`、`DCGM_FI_DEV_MEM_CLOCK`（判断是否降频）；
- **温度/功率**：`DCGM_FI_DEV_GPU_TEMP`、`DCGM_FI_DEV_POWER_USAGE`（撞 power cap 会掉性能）；
- **显存**：`DCGM_FI_DEV_FB_USED` / `FB_FREE`；
- **带宽**：PCIe/NVLink 吞吐；**错误**：ECC 错误计数（硬件健康）。
- 训练看 SM + 显存；推理看 SM + 功率 + 显存；**任何"平均利用率"必须按卡积分，不能按 Pod 平均**。

#### (12) 数据通路与缓存分层

- 典型分层：**对象存储**（便宜、延迟高）→ **并行文件系统/缓存**（贵、快）→ **本地 NVMe/内存**；
- 训练数据读取顺序：先命中本地/缓存，未命中再回源；热点数据集要**预加载**，否则"GPU 慢"其实是 IO 慢；
- Lab5 的变量控制：同一任务、同一批次、同一数据量，只换存储后端，才能比出真实差异。

#### (13) 计费与卡小时的口径

- **卡小时 = 卡数 × 占用时长**；"占用"从 Pod Running 起算还是从 GPU 分配起算，必须先定口径（建议从 GPU 分配起算，更贴近真实成本）；
- **利用率积分**：DCGM 采样积分得到"真实使用量"，与"分配量"分开；
- **账单归因**：按 `namespace + priority + team label` 三维聚合，才能回答"这个部门花了多少"；
- 反例：用"分配量"当"使用量"计费，会把闲置卡也算成消费，激励错位。

### 5.3 代码样例（K8s manifests / 命令，可运行，中文注释）

#### 样例 1：检查 GPU 上报与分配（W2 验收）

```bash
# 节点 GPU 容量与可分配量（两列不一致 = 有 Pod 在占卡或插件异常）
kubectl get node -o json | jq '.items[] | {name: .metadata.name,
  cap: .status.capacity["nvidia.com/gpu"], alloc: .status.allocatable["nvidia.com/gpu"]}'
# 查看 Device Plugin Pod 与日志
kubectl -n gpu-operator get pods
kubectl -n gpu-operator logs -l app=nvidia-device-plugin-daemonset --tail=20
```

#### 样例 2：多租户配额 + 优先级 + 抢占（W3/W4）

```yaml
# tenant-quota.yaml —— 租户 A：上限 8 卡；高优任务可抢占
apiVersion: v1
kind: ResourceQuota
metadata:
  name: gpu-quota
  namespace: tenant-a
spec:
  hard:
    requests.nvidia.com/gpu: "8"
    limits.nvidia.com/gpu: "8"
    pods: "20"
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: online-infer
value: 1000
globalDefault: false
description: "线上推理，可抢占离线任务"
---
apiVersion: v1
kind: Pod
metadata:
  name: online-infer-1
  namespace: tenant-a
spec:
  priorityClassName: online-infer
  containers:
    - name: vllm
      image: vllm/vllm-openai:v0.11.0
      resources:
        requests: {nvidia.com/gpu: "1"}
        limits:   {nvidia.com/gpu: "1"}
```

> 验证抢占：先提交无 Priority 的低优任务占满 8 卡，再提交本 Pod，观察 `kubectl get events -n tenant-a` 出现 `Preempting` 与被驱逐 Pod 的 `Terminating`；高优任务应 5 分钟内拿卡。

#### 样例 3：DCGM 监控链路（W7）

```yaml
# dcgm-exporter DaemonSet（生产必须锁定 tag，此处 latest 仅作示例）
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: dcgm-exporter
  namespace: gpu-monitoring
spec:
  selector: {matchLabels: {app: dcgm-exporter}}
  template:
    metadata: {labels: {app: dcgm-exporter}}
    spec:
      tolerations:
        - {key: nvidia.com/gpu, operator: Exists}
      containers:
        - name: dcgm-exporter
          image: nvcr.io/nvidia/k8s/dcgm-exporter:latest
          ports: [{containerPort: 9400, name: metrics}]
          env:
            - name: DCGM_EXPORTER_INTERVAL
              value: "60000"     # 60 秒采样，匹配 6.3 口径
```

```promql
# PromQL 示例（1 分钟均值，避免瞬时值骗人）
avg_over_time(dcgm_gpu_utilization[1m])
avg_over_time(dcgm_fi_dev_fb_used[1m])
# 告警：温度 > 85°C 持续 5 分钟
avg_over_time(dcgm_gpu_temp[5m]) > 85
```

#### 样例 4：三类故障演练命令（W8）

```bash
# 演练1 显存 OOM：在 GPU Pod 内快速占满显存，观察引擎/调度行为
kubectl -n tenant-a exec <pod> -- bash -c 'nvidia-smi; python -c \
  "import torch; x=torch.ones(2**30//4, device=\"cuda\"); import time; time.sleep(30)"'

# 演练2 节点 NotReady：封锁并腾空，观察工作负载迁移
kubectl cordon <gpu-node>
kubectl drain <gpu-node> --ignore-daemonsets --delete-emptydir-data
kubectl get nodes ; kubectl get pods -A | grep -i pending

# 演练3 调度死锁：配额占满后再提交，观察 Pending 与 quota 事件
kubectl apply -f tenant-quota.yaml
kubectl get events -n tenant-a --sort-by=.lastTimestamp | tail -20
```

> 三条纪律：只在自己的命名空间演练；每类都留时间线 + 截图 + 日志；**禁止“重启即修复”当结论**。

#### 样例 5：一个租户的完整隔离清单（Namespace/Quota/LimitRange/NetworkPolicy）

```yaml
# tenant-a-full.yaml —— 复制改名字即可开新租户
apiVersion: v1
kind: Namespace
metadata:
  name: tenant-a
  labels: {tenant: a}
---
apiVersion: v1
kind: ResourceQuota
metadata:
  name: quota
  namespace: tenant-a
spec:
  hard:
    requests.nvidia.com/gpu: "8"
    limits.nvidia.com/gpu: "8"
    pods: "20"
    requests.cpu: "32"
    requests.memory: 128Gi
---
apiVersion: v1
kind: LimitRange           # 防单个 Pod 吃满整个租户配额
metadata:
  name: limits
  namespace: tenant-a
spec:
  limits:
    - type: Container
      max: {nvidia.com/gpu: "4", cpu: "16", memory: 64Gi}
      defaultRequest: {cpu: "2", memory: 8Gi}
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy       # 默认拒绝跨租户，再按需放行
metadata:
  name: deny-other-tenants
  namespace: tenant-a
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
  ingress:
    - from: [{namespaceSelector: {matchLabels: {tenant: a}}}]
  egress:
    - to: [{namespaceSelector: {matchLabels: {tenant: a}}}]
    - to: [{ipBlock: {cidr: 10.96.0.0/12}}]   # 放行集群 DNS/服务网段，按需调整
```

#### 样例 6：平台三级告警规则（Prometheus）

```yaml
# gpu-alerts.yaml —— P1 硬件/可用性，P2 性能，P3 治理
groups:
  - name: gpu-platform
    rules:
      - alert: GPUTempHigh
        expr: avg_over_time(dcgm_gpu_temp[5m]) > 85
        for: 5m
        labels: {severity: P2}
        annotations: {summary: "GPU 温度过高 {{ $labels.instance }}"}
      - alert: GPUXidError
        expr: increase(dcgm_fi_dev_xid_errors[5m]) > 0
        labels: {severity: P1}          # XID 错误通常意味着硬件/驱动故障
        annotations: {summary: "GPU XID 错误，需立即排查"}
      - alert: GPUUtilLowWhileAllocated
        expr: avg_over_time(dcgm_gpu_utilization[30m]) < 10
        for: 30m
        labels: {severity: P3}          # 分配了但没在用 → 闲置治理
        annotations: {summary: "GPU 分配后长期低利用，触发闲置回收"}
      - alert: QueueDepthHigh
        expr: avg_over_time(llm_queue_depth[5m]) > 64
        for: 5m
        labels: {severity: P2}
        annotations: {summary: "推理队列积压，考虑扩容"}
```

#### 样例 7：按命名空间统计卡小时（账单归因）

```python
# billing.py —— 读 kubectl pods.json，按 namespace 估算卡小时与金额
# 用法：kubectl get pods -A -o json > pods.json; python billing.py --file pods.json --price 12
import argparse, datetime, json

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--file", default="pods.json")
    ap.add_argument("--price", type=float, default=12.0, help="卡小时单价（元）")
    a = ap.parse_args()
    data = json.load(open(a.file, encoding="utf-8"))
    now = datetime.datetime.now(datetime.timezone.utc)
    bill = {}
    for p in data["items"]:
        gpus = 0
        for c in p["spec"].get("containers", []):
            gpus += int(c.get("resources", {}).get("limits", {}).get("nvidia.com/gpu", 0))
        if gpus == 0:
            continue
        start = p["metadata"].get("creationTimestamp")
        if not start:
            continue
        t0 = datetime.datetime.fromisoformat(start.replace("Z", "+00:00"))
        hours = max(0.0, (now - t0).total_seconds() / 3600)
        ns = p["metadata"].get("namespace", "default")
        bill[ns] = bill.get(ns, 0.0) + gpus * hours
    total = 0.0
    for ns, ch in sorted(bill.items()):
        print(f"{ns:<20} {ch:10.1f} 卡小时  ≈ {ch * a.price:10,.0f} 元")
        total += ch
    print(f"{'合计':<20} {total:10.1f} 卡小时  ≈ {total * a.price:10,.0f} 元")
    print("口径：按 Pod 创建至今 × 卡数估算；生产请用 DCGM 利用率积分，区分“分配”与“使用”")

if __name__ == "__main__":
    main()
```

#### 样例 8：3 年 TCO 对比计算器

```python
# tco.py —— 自建 vs 云租的 3 年 TCO 简化模型（假设均可改）
import argparse

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gpus", type=int, default=32, help="卡数")
    ap.add_argument("--gpu_price", type=float, default=120000, help="单卡采购价（元）")
    ap.add_argument("--node_price", type=float, default=60000, help="每节点其余硬件（元）")
    ap.add_argument("--cards_per_node", type=int, default=8)
    ap.add_argument("--cloud_hour", type=float, default=12, help="云上单卡小时价（元）")
    ap.add_argument("--util", type=float, default=0.6, help="年利用率")
    a = ap.parse_args()
    nodes = (a.gpus + a.cards_per_node - 1) // a.cards_per_node
    capex = a.gpus * a.gpu_price + nodes * a.node_price
    opex_year = capex * 0.15              # 运维/电力/机房按 capex 15%/年估（按实际改）
    build3 = capex + opex_year * 3
    cloud3 = a.gpus * a.cloud_hour * 24 * 365 * 3 * a.util
    print(f"自建：{a.gpus} 卡 / {nodes} 节点，CAPEX ≈ {capex:,.0f} 元，3 年 ≈ {build3:,.0f} 元")
    print(f"云租：{a.gpus} 卡 × {a.cloud_hour} 元/h × 3 年 × 利用率 {a.util:.0%} ≈ {cloud3:,.0f} 元")
    print(f"差额（自建-云租）≈ {build3 - cloud3:,.0f} 元；负值=自建更省，但未算弹性/合规/人力")
    print("提醒：TCO 要同时比弹性、合规、人力、退出成本，只比卡价是拍脑袋")

if __name__ == "__main__":
    main()
```

### 5.4 业界实践（真实可查，注明口径）

| 主题 | 业界出处（可核查） | 示例口径 |
|---|---|---|
| GPU Operator | NVIDIA 官方（[github.com/NVIDIA/gpu-operator](https://github.com/NVIDIA/gpu-operator)；[docs.nvidia.com 对应手册](https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/)） | 官方文档覆盖驱动/运行时/Device Plugin 生命周期；版本间配置差异以官方 release note 为准 |
| 队列调度 / 多租户 | Volcano（CNCF，[github.com/volcano-sh/volcano](https://github.com/volcano-sh/volcano)）；Kueue（[github.com/kubernetes-sigs/kueue](https://github.com/kubernetes-sigs/kueue)，文档含采用者） | Kueue 官方文档列出生产采用案例；配额/优先级语义以各自文档为准 |
| GPU 监控 | DCGM + dcgm-exporter（NVIDIA 官方）；Prometheus / Grafana（CNCF 标准） | DCGM 指标定义见 [NVIDIA 官方指标手册](https://docs.nvidia.com/datacenter/dcgm/latest/user-guide/)；采样口径须按 6.3 对齐 |
| 成本治理 | OpenCost（CNCF）/ Kubecost（开源版），官方文档 | 账单归因需结合自身 GPU 计费模型，官方工具只给分配率视角 |
| MIG / 时间片 | [NVIDIA MIG User Guide](https://docs.nvidia.com/datacenter/tesla/mig-user-guide/)（docs.nvidia.com，A100/A30/H100 支持矩阵） | MIG 只支持特定卡与 CUDA 版本，实施前先查支持矩阵 |
| 故障演练 | Chaos Mesh / Litmus（CNCF，GitHub 与官方文档） | 项目文档给出注入类型与用例；GPU 节点故障用 `kubectl drain/cordon` 更贴近真实运维 |

#### 关键技术落地细节

- **GPU Operator 的版本链**：Operator chart → driver 镜像 → toolkit → device-plugin，四者版本必须对齐；升级先看官方 release note 的兼容矩阵，再走 `cordon → drain → 升级 → 验证 → uncordon`；
- **Device Plugin 的故障表现**：插件掉线后节点 `capacity.nvidia.com/gpu` 消失，存量 Pod 不受影响但新 Pod Pending；判断方法：`kubectl describe node` 对比 capacity 与 allocatable，看 `gpu-operator` 命名空间 Pod 状态；
- **多租户的审计链**：Namespace + RBAC（谁能进租户）+ NetworkPolicy（谁的网络能通）+ Quota（能用多少）+ 审计日志（干过什么）五件套缺一不可；**面试被问"隔离怎么做"就按这五层答**；
- **抢占的边界**：Preemption 只对"已调度但未运行完的低优 Pod"生效；配额拒绝（exceeded quota）与抢占是两件事，报告里要分开写证据；
- **容量治理的节奏**：先看四指标（分配/利用/排队/碎片）→ 找到闲置与碎片 → 配额回收 + 拓扑重排 → 再看是否真缺卡 → 才谈扩容。**"先治理再扩容"是平台工程师和普通运维的分水岭**。

#### 与其他课程的口径衔接

- p3 的 `billing.py`/`tco.py` 与 p2 的 `capacity.py` 一起构成"平台侧成本账 + 业务侧容量账"的完整闭环；
- p3 讲的 NCCL/IB 降速定位，在 p2 的 TP 排障里直接复用；
- p4（训练/RL Infra）会用到本课的队列调度、存储通路与故障演练基础，这里打不牢后面会反复返工。

**使用原则**：本课只采用官方文档/论文口径；任何“某公司如何做”的说法在课堂上一律要求给出可点击来源，否则视为传闻。

### 5.5 测试与验收（命令 + 检查清单）

| # | 动作 | 命令/方法 | 通过标准 |
|---|---|---|---|
| 1 | 卡上报 | `kubectl get node -o json | jq ...capacity` | capacity == allocatable，能跑 GPU Pod |
| 2 | 配额生效 | 提交超限 Pod | 被 Quota 拒绝（有 `exceeded quota` 事件） |
| 3 | 抢占成功 | 高优 vs 低优同池争卡 | 5 分钟内拿卡，低优被驱逐留证据 |
| 4 | 租户隔离 | 跨租户访问 | 服务不可达、Pod 不可见（NetworkPolicy 双向） |
| 5 | 指标口径 | 看板四指标同屏（分配/利用/排队/碎片） | 口径一致，能复述公式 |
| 6 | 告警触发 | 人为制造温度/利用率阈值 | 告警真实到达（P1/P2/P3 分级） |
| 7 | 故障演练 | 3 类演练时间线 + 截图 + 日志 | 有根因、修复、防复发，非“重启即好” |
| 8 | 计费归因 | 计费脚本跑通 | 账单可归因到租户，闲置卡可识别 |

**答辩必问三题**：分配率和利用率差多少、为什么；坏一个 GPU 节点会怎样；卡不够时先扩容还是先治理。

### 5.6 常见坑与排障清单（照着查，不用猜）

| 现象 | 最可能原因 | 排查动作 | 处理 |
|---|---|---|---|
| 节点 Ready 但没有 GPU 容量 | Device Plugin 没起来/驱动未装好 | `kubectl -n gpu-operator get pods`；看 plugin 日志 | 重装 Operator、对齐驱动与 CUDA 版本 |
| GPU Pod 一直 Pending | 无 toleration、卡被占满、配额超限 | `kubectl describe pod` 看事件 | 加 toleration；看 quota 事件；确认卡数 |
| 高优任务不插队 | 只配 Quota 没配 Priority | `kubectl get priorityclasses` | 加 PriorityClass，配 preemptionPolicy |
| 跨租户能访问服务 | NetworkPolicy 只写了 ingress | 检查 egress 与 namespaceSelector | 双向策略；用审计日志验证 |
| 分配率 95% 还在排队 | 资源形状不匹配/碎片 | 看队列请求规格 vs 空闲卡形状 | 引导小任务填充、拓扑重排（见 6.3 算例） |
| "GPU 慢"其实是存储慢 | 数据集未预加载、PVC 带宽不足 | `iostat`/`iotop`、缓存命中率 | 预加载热点数据、加缓存层（Lab5） |
| NCCL 掉速 | IB/RoCE 降速、误码、交换机关联 | 网卡速率 → 端口误码 → 链路 → NCCL 日志 | 修链路；必要时 reroute（Lab6） |
| 利用率口径打架 | 瞬时值/按 Pod 平均 | 统一 1 分钟采样、按卡积分 | 用 6.3 四指标口径做唯一事实源 |
| 告警不触发 | exporter 没抓全、metric 名不符 | `curl :9400/metrics` 核对名字 | 用官方 dcgm-exporter 指标名 |

**排障顺序（三看）**：先看**事件与日志**（Pending 的 reason）→ 再看**指标**（DCGM/Prometheus）→ 最后动**资源**（cordon/调度）。**没留下证据之前，不要重启。**

### 5.7 扩展阅读与工具链

- **官方项目**：NVIDIA GPU Operator（[github.com/NVIDIA/gpu-operator](https://github.com/NVIDIA/gpu-operator)）、dcgm-exporter、[DCGM 指标手册](https://docs.nvidia.com/datacenter/dcgm/latest/user-guide/)（docs.nvidia.com）、[MIG User Guide](https://docs.nvidia.com/datacenter/tesla/mig-user-guide/)、[Kubernetes Device Plugins](https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/device-plugins/)（k8s.io 官方文档）；
- **调度与队列**：Volcano（[github.com/volcano-sh/volcano](https://github.com/volcano-sh/volcano)，CNCF）、Kueue（[github.com/kubernetes-sigs/kueue](https://github.com/kubernetes-sigs/kueue)，文档含采用者列表）、[PriorityClass/Preemption 官方文档](https://kubernetes.io/zh-cn/docs/concepts/scheduling-eviction/pod-priority-preemption/)；
- **监控与成本**：Prometheus/Grafana 官方文档、OpenCost（CNCF）、Kubecost 开源版；
- **故障演练**：Chaos Mesh（CNCF）、Litmus（CNCF）；GPU 场景以 `kubectl drain/cordon` + XID 注入为主；
- **进阶方向**：p4 训练/RL Infra 会用到本课的队列调度、存储通路与故障演练基础；面试时"平台四指标口径 + 一次真实故障复盘"是最有说服力的两样东西。

---

## 6. 实验与项目

### 6.1 九个实验（必做）

| 实验 | 任务 | 验收标准 | 常见坑 |
|---|---|---|---|
| Lab1 | 架构与 TCO | 3 年成本、弹性、人力、合规四项对比；假设可核查 | 只比卡价，不算网络、存储、运维 |
| Lab2 | GPU Operator | 节点 Ready、卡型号正确、能跑一个 GPU Pod | 驱动与运行时版本不匹配；忽略 taint |
| Lab3 | 配额与抢占 | 高优任务 5 分钟内抢占；低优任务可被驱逐 | 只配 Quota 不配 Priority，抢占不生效 |
| Lab4 | 多租户隔离 | 跨租户不可见、不可调度、不可访问服务 | NetworkPolicy 只写 ingress，忘 egress |
| Lab5 | 存储 IO | 三种存储的吞吐/延迟对比；给出选型建议 | 用缓存冒充存储；不控变量 |
| Lab6 | IB 诊断 | 带宽/误码/降速可定位到端口或链路 | 把 NCCL 慢都归因于网卡 |
| Lab7 | 监控看板 | 6 个核心指标口径一致；告警能真实触发 | 抓瞬时值；只看 GPU Util |
| Lab8 | 故障演练 | 3 类故障均有现象、定位、修复、防复发 | 直接重启，没留下证据 |
| Lab9 | 计费与治理 | 账单可归因到租户；闲置卡可识别 | 用分配量当使用量计费 |

### 6.2 结业项目（Capstone）

**题目**：为一个 3 租户、16 卡的团队交付 K8s GPU 多租户平台。

**必须包含**

1. 集群架构图与网络拓扑，标注控制面、GPU 节点、存储、镜像仓库；
2. GPU Operator 与 Device Plugin 的部署清单、版本锁、回滚步骤；
3. 多租户：命名空间、RBAC、配额、NetworkPolicy、PodSecurity；
4. 调度：优先级、抢占、拓扑约束，附一次抢占成功的证据；
5. 监控：DCGM + Prometheus + Grafana 看板，含 6 个核心指标与 3 条告警；
6. 故障：3 类演练记录（现象、定位路径、修复、防复发）；
7. 成本：每卡小时成本、租户账单、利用率治理建议；
8. 复盘：两个没解决的坑，以及下一步的验证计划。

**提交形式**：Git 仓库（manifests + 脚本 + 看板 JSON）+ 10 页以内报告 + 10 分钟答辩。

### 6.3 平台指标口径（本课重点，必须统一）

> 这一节的目的只有一个：**别把“分配了”当成“用上了”**。四个指标必须在同一张看板、同一套口径下出现，否则所有容量决策都会错。

| 指标 | 定义与公式 | 数据来源 | 常见误读 |
|---|---|---|---|
| GPU 分配率 | 已分配给 Pod 的 GPU 数 ÷ 集群可调度 GPU 总数 × 100% | 调度器/Device Plugin 分配记录 | 当成利用率；忽略已分配但空闲的卡 |
| GPU 利用率 | Σ（每卡 `DCGM_FI_DEV_GPU_UTIL` × 采样间隔）÷（卡数 × 总时长） | DCGM，建议 1 分钟采样 | 用瞬时值；把显存占用当算力占用 |
| 有效利用率 | 实际产出 ÷ 同卡基线产能，如 tokens/s ÷ 基线 tokens/s；训练看 MFU | 业务指标 + 基线 | 高 Util 等于高产出；忽略内存/通信瓶颈 |
| 排队时长 | Pod Running 时间 − 入队时间，剔除镜像拉取与挂载；报 P50/P95 | 调度器事件/Pod condition | 只看平均；把 Pending 全算成排队 |
| 碎片率 | 无法满足待调度请求的空闲 GPU 数 ÷ 集群总 GPU 数 | 调度器快照 + 队列请求规格 | 把“空闲”当“可用”；忽略拓扑与整卡粒度 |

**算例**：8 卡节点空闲 3 卡，但队列里待调度任务全是 4 卡请求 → 这 3 卡当前无法被利用，碎片率 = 3 ÷ 8 = 37.5%。此时“分配率 62.5%、利用率 0%”并不矛盾，问题是**资源形状不匹配**，应引导小任务填充或做拓扑重排。

**三条纪律**

1. 申请量（requested）、分配量（allocated）、使用量（used）必须分列，不能用一个数字讲三种事；
2. 利用率按卡积分，不按 Pod 平均，否则大 Pod 会掩盖空闲卡；
3. 任何“扩容/缩容”结论，必须同时给出分配率、有效利用率、排队 P95 与碎片率四个数。

**反例**：分配率 95%、GPU Util 28%、排队 P95 40 分钟。结论不是“卡不够”，而是“卡被占着没用 + 队列里有人等”，应先做闲置回收与配额治理，再谈扩容。

### 6.4 故障演练要求

- 必做 3 类：显存 OOM（含泄漏）、节点 NotReady/Device Plugin 掉线、调度死锁（配额/亲和性互锁）；
- 选做 1 类：IB 降速或误码，要求定位到端口与链路；
- 每类必须留下：时间线、监控截图、命令与日志、根因、修复、防复发措施；
- 禁止“重启即修复”式演练；重启只能作为止损，不能作为结论。

---

## 7. 考核与结业

| 项目 | 权重 | 评分要点 |
|---|---|---|
| 作业/实验（9 次） | 25% | 是否跑通、证据是否完整、口径是否正确 |
| 结业项目 | 55% | 按 CURRICULUM 6.3 五项 rubric，各 11 分 |
| 答辩与报告 | 20% | 架构、指标、故障、成本、问答防守 |

- 及格线：70 分；缺勤超过总直播次数的 1/3 不予结业。
- 未通过：结业后 6 个月内可免费重读一次（仅一次）。
- 证书：结业证书，注明“非学历教育、非职业资格证书、不构成就业或薪资承诺”。

**答辩必问三题**：这套平台的分配率和利用率差多少、为什么；坏一个 GPU 节点会怎样；下个月卡不够，你先扩容还是先治理。

---

## 8. 交付物清单

**给学员**

- 10 周学习地图 / 每周任务卡（`p3-weekly-map.md`，每周目标/必做/产出/验收）
- 10 周讲义（Markdown + PDF）+ 指标口径卡（一页纸）
- 9 个实验手册、manifests、脚本、参考实现（结课后开放）
- GPU Operator 部署清单与版本锁、回滚手册
- 多租户模板（Namespace/RBAC/Quota/NetworkPolicy）
- 看板 JSON + 告警规则 + 故障演练模板、计费脚本 + TCO 表模板 + 容量报告模板
- 回放（12 个月）

**给讲师/助教**

- 讲师版讲义（原理、演示 checkpoint、故障注入脚本）
- 实验评分 rubric + 参考答案 + 典型错误库
- 共享集群的配额与回收脚本
- 每期故障演练的复盘汇总（脱敏）

---

## 9. 首课 90 分钟逐段脚本

> 目标：让学员第一天就意识到“平台不是装出来的，是被指标和故障逼出来的”。

| 时间 | 环节 | 内容 | 讲师动作 |
|---|---|---|---|
| 0~5 | 开场 | 真实履历、课程规则、集群使用约定 | 不吹头衔，只讲管过什么 |
| 5~15 | 三个现场 | 分配率 95% 却排队、NotReady 靠重启、账单无人认领 | 让学员投票“你公司有几个” |
| 15~28 | 地图 | 10 周路线、每周产出、Capstone 标准；明确不教什么 | 把“不教 CUDA/推理”说清 |
| 28~48 | 演示 | 提交一个 GPU Pod → 看调度 → 看 DCGM → 杀掉驱动看 NotReady | 提前录屏，防集群故障 |
| 48~62 | 拆解 | 一张图讲清“申请—分配—使用”三层，指出口径陷阱 | 现场对比分配率与利用率 |
| 62~75 | 算账 | 用 8 卡节点算一遍碎片率与卡小时成本 | 让学员报数，现场纠错 |
| 75~85 | 动手 | 学员进各自命名空间，提交第一个 GPU Pod | 助教处理权限与配额问题 |
| 85~90 | 作业 | 布置 Lab1：32 卡团队 TCO；说明评分标准 | 展示及格版与优秀版 |

**首课成功标准**：≥80% 学员能在自己命名空间跑起 GPU Pod；≥60% 学员能复述“分配率 ≠ 利用率”。

---

## 10. 讲师提示

- **先讲口径，再讲工具**。指标定义不清，装再多 exporter 都是噪音。
- **每周一个必须记住的结论**。W3 是“没有优先级的配额只是数字”，W8 是“不能复现的故障等于没修”。
- **故障演练必须留证**。要求学员交时间线和截图，不接受“我重启了，好了”。
- **不要替学员点控制台**。让他们自己敲命令、自己看事件，平台能力是手练出来的。
- **演示环境与学员环境隔离**。集群级破坏性操作只在演示环境做，避免影响全班。
- **成本要贴到租户**。不讲账单归因，平台永远会被当成免费资源。
- **主动展示一次误判**。比如把“分配率高”当成“资源紧张”，是很好的教学锚点。
- **合规**：不承诺就业、薪资、升职；不虚构企业案例；客户集群信息必须脱敏。

---

## 学习安排与任务卡

# p3 · GPU 算力平台与调度 —— 10 周学习地图 / 每周任务卡

> 用途：每周只看「目标 / 必做 / 产出 / 验收」四行，细节回讲义对应章节。
> 周主题与课程大纲（`/courses/p3-platform-system`）逐周一致；讲义第 5 节是同一内容的教学展开。
> 实验编号按内容编排，不按周次顺序；**周次以本表与课程大纲为准**。
> 价格带 ¥6,980~8,980（课程卡为准）；共享 K8s 集群 + 2×A10，按命名空间配额，**每人每周 12h**；集群级操作由讲师在演示环境完成。

## 十周一览

| 周 | 主题 | 必做实验 | 当周产出 | 验收一句话 |
|---|---|---|---|---|
| W1 | GPU 资源发现 | Lab1 架构与 TCO + Lab2 GPU Operator | 架构图 + TCO 表 + 可用 GPU 节点 | 3 年四项对比可核查，卡上报正确 |
| W2 | Kubernetes 资源语义 | 探针与资源演练 | Pod 资源与探针方案 | 新 Pod 能拿卡，故障有事件证据 |
| W3 | 多租户权限与配额 | Lab4 多租户隔离 | 多租户方案 | 跨租户不可见、不可调度、不可访问 |
| W4 | GPU 共享机制 | 隔离与利用率决策表 | 选型表 | MIG / 时间片 / 整卡取舍有依据 |
| W5 | 调度与抢占 | Lab3 配额与抢占 | 调度策略配置 | 高优任务 5 分钟内拿到卡 |
| W6 | 数据、网络与异构适配 | Lab5 存储 IO + Lab6 IB 诊断 | IO 基准 + 网络诊断记录 | 瓶颈能定位到存储或链路 |
| W7 | GPU 与业务可观测 | Lab7 监控看板 | 平台看板 + 告警 | 6 指标口径一致，告警能触发 |
| W8 | 发布与恢复 | Lab8 故障演练 | 故障演练报告 | 3 类故障均有现象—定位—修复—防复发 |
| W9 | 成本与容量 | Lab9 计费与治理 | 成本分摊表 + 治理方案 | 账单可归因到租户，闲置可识别 |
| W10 | 平台交付评审 | Capstone 终审 | 平台 + 看板 + 报告 | 指标口径能自证，答辩被追问不崩 |

---

## W1 · GPU 资源发现

| 项 | 内容 |
|---|---|
| 目标 | 先算账（自建 vs 云租），再把节点变成可调度资源 |
| 必做 | 读完讲义 5.1 与 5.2(1)~(3)；用 `tco.py` 完成 3 年成本、弹性、人力、合规四项对比；装 GPU Operator，验证 Device Plugin 上报、卡型号与健康状态 |
| 产出 | 架构图 + TCO 表 + 可用 GPU 节点（节点 Ready、卡型号正确） |
| 验收 | TCO 假设可核查（不只比卡价）；`kubectl describe node` 显示 GPU capacity 且能跑一个 GPU Pod |
| 工时 | 10~12h（直播 3h + 答疑 1h + 实验 5~7h + 报告） |
| GPU 配额 | 12h/周；集群级安装由讲师演示，学员在自己的命名空间验证 |
| 常见坑 | 只比卡价，不算网络、存储、运维；驱动与运行时版本不匹配 |
| 记忆点 | 先治理再扩容；TCO 要同时比弹性、合规与人力 |
| 关联实验 | Lab1 + Lab2 |

## W2 · Kubernetes 资源语义

| 项 | 内容 |
|---|---|
| 目标 | 搞清 Pod 的 GPU 资源语义：requests/limits、探针、taint/toleration 怎么配合 |
| 必做 | 读完讲义 5.2(4)~(6) 与 5.3 的样例 1~2；写带 readinessProbe 与 toleration 的 GPU Pod；制造一次探针失败并记录事件链 |
| 产出 | Pod 资源与探针方案 + 一次故障事件证据 |
| 验收 | 模型加载完才接流量；调度失败能从 `kubectl describe pod` 事件读出原因 |
| 工时 | 10~12h |
| GPU 配额 | 12h/周 |
| 常见坑 | 只有 requests 没有 limits；忘了 toleration 导致 Pending；用重启代替证据 |
| 记忆点 | 事件与日志先于指标：Pending 的 reason 就是排障起点 |
| 关联实验 | 无独立实验（为 W5 抢占打基础） |

## W3 · 多租户权限与配额

| 项 | 内容 |
|---|---|
| 目标 | 用命名空间、RBAC、NetworkPolicy、ResourceQuota 做出可审计的隔离 |
| 必做 | 读完讲义 5.2(7)~(10) 与 5.3 样例 5；复制 `tenant-a-full.yaml` 开两个租户；验证跨租户不可见、不可调度、不可访问 |
| 产出 | 多租户方案（隔离五件套：Namespace + RBAC + 网络策略 + 配额 + 审计） |
| 验收 | 跨租户服务不可访问（双向策略）；配额超限有拒绝事件；能给出负例截图 |
| 工时 | 10~12h |
| GPU 配额 | 12h/周 |
| 常见坑 | NetworkPolicy 只写 ingress 忘 egress；只配 Quota 不配 Priority |
| 记忆点 | 隔离是五件套，不是一张 NetworkPolicy |
| 关联实验 | Lab4 |

## W4 · GPU 共享机制

| 项 | 内容 |
|---|---|
| 目标 | 比较 MIG、时间片、整卡独占的隔离与成本，做出选型决策 |
| 必做 | 读完讲义 5.2(6) 与 5.4；列三种机制在隔离性、吞吐、单卡成本、运维复杂度上的对比表；给出本团队场景的选型依据 |
| 产出 | 隔离与利用率决策表 |
| 验收 | 每条选择都有依据；写明"什么场景不选" |
| 工时 | 8~10h（无独立实验，产出决策表） |
| GPU 配额 | 12h/周（以对比与读官方文档为主） |
| 常见坑 | 要隔离用时间片、要省钱用整卡——机制与目标错配 |
| 记忆点 | 要隔离用 MIG，要省钱用时间片，要稳定用整卡独占 |
| 关联实验 | 无（决策表进入 Capstone） |

## W5 · 调度与抢占

| 项 | 内容 |
|---|---|
| 目标 | 配出配额 + 优先级 + 抢占，证明高优任务能在 5 分钟内拿到卡 |
| 必做 | 读完讲义 5.2(8)~(10) 与 5.3 样例 3；建 PriorityClass 与 preemptionPolicy；制造一次真实抢占并截图证据 |
| 产出 | 调度策略配置 + 抢占证据（事件 + 时间线） |
| 验收 | 高优任务 5 分钟内抢占；低优任务被驱逐且可恢复；能分清"配额拒绝"与"抢占" |
| 工时 | 10~12h |
| GPU 配额 | 12h/周 |
| 常见坑 | 只配 Quota 不配 Priority，抢占不生效；把抢占当扩容 |
| 记忆点 | 抢占只对已调度未跑完的低优 Pod 生效，与配额拒绝是两回事 |
| 关联实验 | Lab3 |

## W6 · 数据、网络与异构适配

| 项 | 内容 |
|---|---|
| 目标 | 定位一次存储或网络导致的吞吐下降，并完成昇腾适配清单 |
| 必做 | 读完讲义 5.2(11)~(13) 与 5.4；同一任务换三种存储做 IO 基准；用 `billing.py` 之外的工具测带宽、误码、降速；对照 `heterogeneous-deployment` 做迁移清单 |
| 产出 | IO 基准报告 + 网络诊断记录 + 昇腾适配清单 |
| 验收 | 瓶颈能定位到存储层或链路（不是"GPU 慢"）；变量受控 |
| 工时 | 10~12h（本周两个实验） |
| GPU 配额 | 12h/周；集群网络演练在维护窗口内完成 |
| 常见坑 | 用缓存冒充存储；把 NCCL 慢都归因于网卡；不控变量 |
| 记忆点 | 大部分"GPU 慢"其实不是 GPU 的问题 |
| 关联实验 | Lab5 + Lab6 |

## W7 · GPU 与业务可观测

| 项 | 内容 |
|---|---|
| 目标 | 用 DCGM + Prometheus + Grafana 做出统一口径的平台看板 |
| 必做 | 读完讲义 5.2(11) 与 6.3（四指标口径）；配 dcgm-exporter 抓取；建 6 个核心指标面板；写 3 条能真实触发的告警 |
| 产出 | 平台看板 + 告警规则 |
| 验收 | 分配率 / 利用率 / 排队 / 碎片同口径；告警能真实触发（演示一次） |
| 工时 | 10~12h |
| GPU 配额 | 12h/周 |
| 常见坑 | 抓瞬时值；只看 GPU Util；告警从没触发过 |
| 记忆点 | 别把"分配了"当成"用上了" |
| 关联实验 | Lab7 |

## W8 · 发布与恢复

| 项 | 内容 |
|---|---|
| 目标 | 完成 3 类故障演练，写出现象—定位—修复—防复发报告 |
| 必做 | 读完讲义 5.6（排障清单）与 6.4；选 3 类故障（OOM / NotReady / 调度死锁，可加 IB 降速）；留下时间线 + 截图 + 日志 |
| 产出 | 故障演练报告 |
| 验收 | 每类都有现象、定位路径、修复、防复发；不写"重启即修复" |
| 工时 | 10~12h |
| GPU 配额 | 12h/周；演练必须在维护窗口内完成 |
| 常见坑 | 直接重启没留下证据；只复现不防复发 |
| 记忆点 | 没留下证据之前，不要重启 |
| 关联实验 | Lab8 |

## W9 · 成本与容量

| 项 | 内容 |
|---|---|
| 目标 | 算出每卡小时成本与租户分摊账单，提出可执行的利用率治理方案 |
| 必做 | 读完讲义 5.2(13) 与 5.3 样例 7；用 `billing.py` 做账单归因；识别闲置卡；设计配额回收与成本分摊 |
| 产出 | 成本分摊表 + 治理方案 |
| 验收 | 账单可归因到租户；闲置卡可识别；用"使用量"而不是"分配量"计费 |
| 工时 | 10~12h |
| GPU 配额 | 12h/周 |
| 常见坑 | 用分配量当使用量计费；只算卡价不算闲置 |
| 记忆点 | 卡小时从 GPU 分配起算，利用率按卡积分 |
| 关联实验 | Lab9 |

## W10 · 平台交付评审

| 项 | 内容 |
|---|---|
| 目标 | 交付多租户 GPU 平台方案并完成 10 分钟答辩 |
| 必做 | 汇总 Capstone 八件套（架构 / Operator / 隔离 / 调度 / 监控 / 故障 / 成本 / 复盘）；彩排答辩 |
| 产出 | Git 仓库（manifests + 脚本 + 看板 JSON）+ 10 页以内报告 + 10 分钟答辩 |
| 验收 | 能回答：分配率与利用率差多少、为什么；坏一个节点会怎样；卡不够先扩容还是先治理 |
| 工时 | 10~12h（以整理与答辩为主） |
| GPU 配额 | 12h/周；答辩演示提前彩排 |
| 常见坑 | 指标口径不一致；故障证据缺失；只讲成功不讲未解决的坑 |
| 记忆点 | 平台四指标口径 + 一次真实故障复盘，是面试最有说服力的两样东西 |
| 关联实验 | Capstone 终审 |

---

## 结业你会带走

1. 多租户隔离方案（命名空间 / 配额 / 网络策略 / RBAC）；
2. GPU 利用率四指标看板 + 告警规则；
3. 调度与抢占实验记录（含一次抢占证据）；
4. 故障 Runbook 与租户账单归因方案。

## 合规说明

本课程不承诺就业、不承诺薪资、不承诺面试通过；交付物是作品集 + 实验数据 + 报告，能否转化看学员投入。价格、权重与 GPU 配额以课程订单说明为准。
