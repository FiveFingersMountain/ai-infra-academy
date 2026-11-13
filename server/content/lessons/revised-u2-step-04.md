# 步骤④ 上 K8s：调度与探针，为什么 readiness 比 liveness 更常用（墙 3）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-u2-step-04"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"u2","task":"probes"}
```

> 本节目标：运行实际HTTP探针练习，观察就绪503时存活200，写出路由行为。

```mermaid
flowchart LR
 N0["进程存活"]
 N1["就绪状态"]
 N2["路由资格"]
 N3["恢复"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：readiness允许摘除流量，liveness关注需要重启的状态，两者不可机械共用。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.4 步骤④ 上 K8s：调度与探针，为什么 readiness 比 liveness 更常用（墙 3）｜技术点 (4)

**小王的麻烦**：周四，小王把镜像推到 K8s。`kubectl get pods` 显示 `Running`，但浏览器访问经常 502——因为流量打到了还没准备好的新副本。后来他给容器配了 `livenessProbe`，结果上午高峰容器被反复「杀掉重启」，越重启越慢。

**图解：请求到达路径 + 三个探针各管什么**

```text
用户 → Ingress → Service（端点列表） → Pod A（ready）  ← readiness 通过才进列表
                                     → Pod B（not ready，不接流量）

startupProbe   冷启动慢时先用它挡住后两个；过了才启用 readiness/liveness
readinessProbe 就绪才接流量（管「流量给不给它」）—— 部署 / 滚动更新最该配
livenessProbe  死了才重启容器（管「要不要杀掉它」）—— 配不当会在高峰误杀
```

**图解：忘配 readiness 的滚动更新事故**

```text
发布新版本（未配 readiness）：
旧 Pod  [healthy] [healthy]
新 Pod  [starting...]                ← 还没就绪
Service 端点：旧 + 新 全在           ← 流量也打进新 Pod → 502

配了 readiness：
新 Pod  [starting...] 就绪前不进端点  ← 流量只走旧 Pod
就绪后 → 进端点 → 旧 Pod 才逐步下线   ← 更新不中断
```

**三步推导**：

1. **为什么 readiness 管流量**：Service 的端点列表只放「就绪」的 Pod；不配 readiness，K8s 只能假设「Running 就能接客」，流量就会打空；
2. **为什么 liveness 管重启**：它只回答「进程是不是死了」；高峰时探针本身可能超时（GC、排队），被误判成死 → 杀掉 → 重启 → 更慢，形成雪崩；
3. **代入小王算例**：readiness 每 10 秒探一次、默认连续失败 3 次 → 最多约 30~35 秒才把坏 Pod 摘出端点；liveness 误杀一轮 = 正在处理的请求全部失败重试。

**代码解读：`scripts/deployment.yaml` + `labs/deployment.yaml`（探针 + 资源限制）**

```yaml
# scripts/deployment.yaml —— 就绪才接流量，资源有上限
apiVersion: apps/v1
kind: Deployment
metadata: {name: qa-svc}
spec:
  replicas: 2                                    # ① 参数设计：2 副本起步，滚动更新不中断
  template:
    spec:
      containers:
        - name: app
          image: registry.example/qa-svc:<COMMIT_SHA>   # 用 commit sha，不用 latest（衔接 3.5）
          ports: [{containerPort: 8000}]
          resources:
            requests: {cpu: "250m", memory: "256Mi"}   # 调度器按 requests 决定放哪台节点
            limits:   {cpu: "500m", memory: "512Mi"}   # 运行时上限，防止打满整台机器
          readinessProbe:
            httpGet: {path: /healthz, port: 8000}      # ② 核心：就绪才进 Service 端点
            initialDelaySeconds: 5                     # 容器起来 5 秒后才开始探
            periodSeconds: 10                          # 每 10 秒探一次

# labs/deployment.yaml 把三探针补全（更接近生产）：
#   startupProbe：failureThreshold 12 × periodSeconds 5 → 最多等 60 秒冷启动
#   readinessProbe：periodSeconds 5
#   livenessProbe：periodSeconds 10
#   Service：selector 必须和 Pod 的 label 对上，port 80 → targetPort 8000
# ③ 输出判断：探针路径必须与真实健康检查一致（/healthz 返回 200 才算就绪）
```

**真实样例输出**（示意，逐行标注口径）：

```bash
# 示意：本机无 K8s 集群，按课程 Lab3 验收场景标注
$ kubectl get pods
NAME                     READY   STATUS    RESTARTS
qa-svc-7b9f6c8d4f-xk2a   1/1     Running   0        ← READY 1/1，进 Service 端点
qa-svc-7b9f6c8d4f-9v3b   0/1     Running   0        ← READY 0/1，探针没过，不接流量

$ kubectl describe pod qa-svc-7b9f6c8d4f-9v3b
#   Warning  Unhealthy  ... Readiness probe failed: HTTP probe failed with statuscode: 503
# 示意：探针失败时 events 里会留下证据，配合 3.6 的指标一起看
```

**调优注意事项（实战踩坑）**：

- ⚠️ **忘配 `readinessProbe`**：Pod 显示 Running 就接流量，滚动更新时可能把流量送到尚未就绪的实例，需用请求与事件验证；
- ⚠️ **liveness 与 readiness 共用同一个脆弱检查**：高峰一抖动，liveness 先杀容器，越杀越崩；
- ⚠️ **不填 `requests/limits`**：调度器任意分配，谁都不保证够资源，还可能被驱逐；`limits` 太低又会 OOMKilled；
- ⚠️ **探针路径写错**（比如探 `/health`，实际是 `/healthz`）：Pod 永远不就绪，部署看起来「卡住」；
- ✅ **readiness 管流量、liveness 管重启、startup 管冷启动**，三个职责分开；探针路径与真实健康检查保持一致。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task probes
```

运行实际HTTP探针练习，观察就绪503时存活200，写出路由行为。

应留证据：两类探针响应与状态转移。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
外部依赖暂不可用不应总触发重启风暴；探针与超时要匹配应用状态。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

部署Kubernetes后核对Endpoint和重启次数。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/u2-foundation-camp?unit=standard-u2-project)；[查看实训与环境要求](/courses/u2-foundation-camp/practice)。

<!-- commercial-depth:start -->
## 本章实战：进程还活着，为什么不应该继续接流量？

模型服务加载配置后启动了 HTTP 进程，但模型尚未准备好。负载均衡把请求送过去，用户看到大量失败。团队把所有探针都接到同一个“进程存在就返回 200”的接口。本章要建立的是“可连接”“进程活着”“可以处理业务”和“业务质量合格”之间的边界。

你需要先理解 HTTP 状态和容器入口。本章真实运行本机 HTTP 交互；Kubernetes 行为通过目标集群上的 Pod、EndpointSlice 和事件复核。没有 Kubernetes 时，可以完成协议与状态实验，但不能报告集群路由已经验证。

### 三种探针的责任

| 探针 | 核心问题 | 失败后的典型影响 |
| --- | --- | --- |
| startup | 应用是否完成启动阶段 | 启动探针成功前，存活/就绪探针不应过早干预 |
| liveness | 当前状态是否需要通过重启恢复 | 达到失败条件后重启对应容器 |
| readiness | 现在是否适合接新流量 | 未就绪端点通常不作为常规 Service 流量目标 |

具体流量行为还受 Service、端点传播、连接复用和应用处理在途请求的方式影响。图里的“摘流量”是控制链，不代表所有已建立连接在同一瞬间消失。readiness 失败也不应被画成必然删除 Pod。

### 时间轴算例：探针不是瞬时开关

假定探针每 5 秒检查一次，连续 3 次失败才触发相关动作。若故障恰好发生在一次检查之后，后续检查可能在第 5、10、15 秒才依次观察失败；实际动作还会受到请求超时和控制面传播影响。这里不能直接承诺“15 秒内所有流量完全摘除”。用事件时间和真实请求状态核对，而不是从配置算出一个精确恢复保证。

慢启动模型如果需要几分钟，过于激进的 liveness 可能反复打断加载。临时下游不可用如果被绑定到 liveness，也可能把一个外部故障变成重启风暴。设计探针时先问：重启能解决它吗？它只是暂时不该接新请求吗？

### 实际执行三组状态

```bash
python run_chapter.py --case baseline --out probes-baseline
python run_chapter.py --case fault --out probes-fault
python run_chapter.py --case transfer --out probes-transfer
```

基线按顺序观察 /healthz=200、/readyz=503、恢复后的 /readyz=200。故障组持续未就绪，程序仍应保留三条 503，不能只汇总成功项。迁移组换一个应用版本，核对两个响应的版本身份与请求 ID。

`statuses` 是实际 HTTP 状态；`client_seconds` 是本机客户端测得的壁钟时长，不能解释为模型计算耗时。包内没有假造 Kubernetes 重启事件或 NPU 加载日志。

### 在实际集群上怎样核对

把包内 CPU 部署模板的镜像替换成自己构建并确认的镜像，再在已授权的测试环境部署。记录 Pod 条件、容器重启次数、相关 EndpointSlice 与用户请求结果。修改 readiness 依赖时先明确影响范围，保留回退配置。对真实模型服务，必须核对引擎所选版本的健康接口语义：/health 不一定表示模型已经可用，不能仅靠路径名称推断。

```answer
基线说明进程存活与就绪不同；它没有证明 Kubernetes 已摘流量。故障组应该留下持续失败，而不是伪造一次自动恢复。若观察到 readiness 503 但容器没有重启，这与探针职责并不冲突。若请求仍失败，需要核对端点传播、连接复用、在途请求及业务接口契约。反证可能来自实例身份：探针检查的是一个副本，而失败请求到达另一个副本。
```

### 独立任务与验收

设计一个“慢启动—可接流量—依赖暂失—恢复”的四状态表，为每个状态指定探针响应、用户请求行为与期望事件。只给同伴状态说明，让他选择探针并解释为什么不把临时下游故障直接绑定到重启。提交状态表、三组原始结果和实际集群证据或明确的未执行记录。

原始依据：[Kubernetes 探针配置](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)、[EndpointSlice](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)。
<!-- commercial-depth:end -->
