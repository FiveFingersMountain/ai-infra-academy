# Kubernetes：让流量只到达可用副本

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
