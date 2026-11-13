## 本章实战：扩容请求已提交，为什么队列还在增长？

控制器看见队列上升便增加副本，但模型加载需要时间。新副本尚未就绪，控制器又重复申请；流量短暂下降时再立刻缩容，形成震荡。本章用明确的状态机验证在途副本和缩容稳定窗口，不把教学控制器当成 Kubernetes HPA 的完整实现。

图中分开指标采集、决策、期望副本、正在启动、副本就绪与用户产出。Pod 数量不是就绪模型数；期望容量也不是当前可服务容量。伸缩决策还受实际可调度资源、镜像/权重加载和预算约束。

### 教学控制规则

每副本目标队列4，最少1、最多3副本。期望数按声明的队列规则计算；启动需要2个tick，控制器把已申请但未就绪的副本计入在途计划，避免重复申请。缩容要求连续3个低目标tick，且没有待启动副本。

```bash
python run_chapter.py --case baseline --out scale-baseline
python run_chapter.py --case fault --out scale-fault
python run_chapter.py --case transfer --out scale-transfer
```

基线队列始终为零，不应扩容。故障组队列连续为12，第一轮申请两个副本，第二轮它们仍pending，不能再重复申请；到第三轮就绪。迁移组将启动延迟设为零，再经历连续低队列，稳定窗口满足后才缩回1。

检查 trace 的 current、pending、desired 和 actions。cloud_resources_created=false 表示规则只在本机状态上运行；tick 也不是声明为真实秒数。真实 HPA 的指标算法、稳定窗口和行为配置需对照所选 Kubernetes 版本验证。

| 扩缩容前的问题 | 需要的证据 |
| --- | --- |
| 指标反映什么 | 请求类别、队列、工作量与采样窗口 |
| 新副本何时可用 | 调度、拉镜像、加载模型、探针与首请求 |
| 旧副本怎样退出 | 摘流量、在途生成、取消/超时和状态清理 |
| 是否能付出代价 | 配额、可分配资源与真实费用窗口 |

```answer
未就绪副本不能计作当前服务能力，但要计入已经发出的扩容计划。缩容稳定窗口减少短暂波动造成的反复动作，却可能延长闲置费用。若真实队列没有改善，还应检查新副本是否分到可用设备、后端是否共享瓶颈，以及指标是否滞后，而不是只把maximum继续调大。
```

独立交付：改变启动延迟和低负载持续时间，预测动作轨迹，再运行；写出一条防重复扩容规则和一条安全排空条件。真实昇腾模型副本按环境档案检查加载与就绪证据，未部署时交付控制方法与待执行计划，不填写虚构集群事件。

来源：[Kubernetes HPA](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)、[Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)。
