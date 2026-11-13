# Kubernetes：让流量只到达可用副本

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "k8s-service"}
```

<!-- commercial-depth:end -->

> 学习目标：用 Deployment、Service、探针和资源声明解释一次请求的路径。
> 建议阅读与推演：35 分钟；实验时间另计。课程版本：2026.11。

## 从一个工程问题开始

发布新模型需要 90 秒加载，流量却在第 5 秒进入新副本。单纯拉长超时不能解决未就绪的服务接收流量的问题。

## 原理与因果关系

Deployment 管副本与滚动策略，Service 按选择器连接可用端点。startupProbe 允许慢启动；readinessProbe 控制是否接流量；livenessProbe 用于处理需要重启的失活。requests 参与调度，limits 限制使用；CPU 与内存的执行机制不同。

## 跟着推演一个例子

```yaml
apiVersion: apps/v1
kind: Deployment
metadata: {name: qa-api}
spec:
  replicas: 2
  selector: {matchLabels: {app: qa-api}}
  template:
    metadata: {labels: {app: qa-api}}
    spec:
      containers:
      - name: api
        image: academy-qa:lab
        ports: [{containerPort: 8000}]
        resources:
          requests: {cpu: 100m, memory: 128Mi}
          limits: {cpu: '1', memory: 512Mi}
        readinessProbe:
          httpGet: {path: /healthz, port: 8000}
          periodSeconds: 5
```
这是 CPU 服务的实验片段，需加载对应镜像并补 Service。GPU 模型服务应另做容量测量，不能照抄内存限制。

## 实验：从复现到独立完成

1. 在本地 kind 或专用实验集群部署 CPU 示例。
2. 添加匹配标签的 Service，通过端口转发访问。
3. 人为让就绪探针失败，观察 endpoints 与请求结果。
4. 记录滚动更新及回滚命令，用请求日志证明切换行为。

## 常见失败与定位线索

readiness 与 liveness 都依赖远程数据库，数据库慢就引发全副本重启；Service selector 拼错；只设置 limit 而不理解 request。

## 验收：交什么，怎样算完成

提交一份能被他人复查的实验记录：环境与版本、执行命令、输入数据、原始输出、结论及局限。

| 维度 | 检查内容 | 分值 |
| --- | --- | --- |
| 问题与口径 | 能说明本节目标与测量边界 | 20 |
| 复现证据 | 输入、命令与原始记录一致 | 30 |
| 对照与解释 | 只改一个条件，解释观察结果 | 30 |
| 边界与表达 | 写出失败、局限和下一步 | 20 |

建议自检线为 70/100，正式结业成绩按对应课程的考核权重计算。没有实际运行的部分必须标为推演。

## 闭卷回想，再打开答案

新副本因为探针失败不接流量时，应该先增加副本数吗？

### 参考分析

先检查探针路径、端口、启动过程和依赖；增加副本可能复制同样的故障，并挤占资源。

### 迁移挑战

将本节实验换成你的项目或另一组输入。先预测会发生什么，再验证；用一段文字解释原结论在哪个条件下失效。下次学习前先不看讲义，重画本节的因果关系。

## 原始资料与版本说明

- [官方文档或原始资料](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- 框架命令和指标名以上课验证的镜像与官方对应版本文档为准。课堂数字均明确区分教学算例和本人实测，不构成性能保证。

<!-- commercial-depth:start -->
## 专题独立任务：Kubernetes：让流量只到达可用副本

依赖短暂不可用时，错误liveness触发重启风暴。先判断应暂停流量还是重启进程。

### 本专题的交付目标

初始未就绪不接Service流量，三种探针各有用途，不承诺零失败发布。

### 机制与完整实验说明

本专题与主线课程复用同一机制实验，下面嵌入完整说明供独立学习，不把重复机制计为新增原创实验。专题图、场景、迁移追问与验收目的另行设计。

### 复用机制：步骤④ 上 K8s：调度与探针，为什么 readiness 比 liveness 更常用（墙 3）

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


### 本专题迁移题

冷启动比平常慢十倍时，设计startup、readiness与liveness及故障触发；写明路由传播延迟。

先独立预测，再运行本专题课包的baseline、fault与transfer。复用机制的参考答案只覆盖教学输入；新场景须提交自己的证据和决定。

### 专题验收

初始未就绪不接Service流量，三种探针各有用途，不承诺零失败发布。 以原始结果为依据，补齐环境、命令、失败、反证、结论和局限；没有执行的设备项继续待验。
<!-- commercial-depth:end -->
