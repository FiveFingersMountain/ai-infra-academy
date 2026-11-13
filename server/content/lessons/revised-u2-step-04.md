# 步骤④ 上 K8s：调度与探针，为什么 readiness 比 liveness 更常用（墙 3）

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
