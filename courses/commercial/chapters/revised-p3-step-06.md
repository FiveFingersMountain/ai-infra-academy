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
