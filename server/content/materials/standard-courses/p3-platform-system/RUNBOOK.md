# GPU 算力平台与调度 · 实训与环境手册

## 场景与边界

把昇腾设备接成可声明资源，核对租户配额、排队、公平和证据。

CPU 整数资源与配额调度器实际运行；不模拟驱动、Kubernetes或硬件隔离。

本课任务与评分为自主设计，不代表资料来源机构认证、客户背书或真实学员效果。费用和硬件收益没有预填。

## A 档：本机执行

Python 3.11+，无需第三方包、模型、API Key或加速卡。在解压目录运行 `python run_course.py`，或 `python run_course.py --task 任务名`。输出到新目录outputs/时间戳，含任务JSON、环境、HTML与文件哈希。输入为可编辑的inputs.json，所有题材和工作量为教学构造。

- `device`：对教学节点清单核对可见设备与可分配数量，列出真实节点需采集的字段。 证据：设备、驱动、插件、allocatable。
- `resources`：运行两节点分配练习，检查不满足的作业为什么应Pending而非假运行。 证据：需求、可分配、已分配、Pending原因。
- `deploy`：审查课包deployment.yaml.template的CPU服务探针与资源声明；换成真实NPU负载时，另核对插件资源键、兼容镜像和一次失败回退流程。 证据：manifest、事件、就绪、服务检查。
- `network`：用教学传输字节估算下界，说明为何实际时间可能更长。 证据：字节、有效带宽假设、拓扑与待测项。
- `storage`：比较课堂冷/热加载预算，明确哪些阶段计入用户等待。 证据：文件规模、阶段、冷热状态、加载时间。
- `quota`：运行两个租户争用同一资源，检查超配额拒绝与合法排队。 证据：tenant、quota、分配轨迹、等待。
- `cost`：从教学分配轨迹积分设备秒，区分总费用、闲置与有效产出。 证据：资源秒、费率来源、失败与产出。

先写预测，运行后引用字段解释，再去在线章节展开参考解析。默认不会运行任何真实模型或集群；输入与方法不同的结果不能拼成硬件收益。

## B 档：连接真实环境或实际证据

配置已有授权集群的context与真实资源键后运行 `python live_probe.py --profile profiles/environment.json --execute --out cluster-snapshot.json`。命令只读获取nodes/pods/events，不创建、修改或租用资源。Pod Running、设备可见和业务可用分别验证。

不加 --execute 时只检查配置，不做外部请求。模型API密钥从MODEL_API_KEY环境变量读取，不写入JSON或报告；HTTP跳转不会把鉴权信息转发到其他地址。默认127.0.0.1指运行脚本的主机；在服务端本机运行最简单，远端使用受控访问或隧道。

环境档案是声明，不能替代设备、版本与实际生效配置证据。硬件和高级功能未执行时保持待验证。课程网站目前不会因本工具自动租卡或提供已验证的云环境。

## C 档：独立迁移

另建环境档案，换一个未见输入、业务目标或设备/软件版本。重新核对依赖、权限、计量、质量和成本边界；旧记录保留。用report-template.md写出变化、可复用的方法、需要重验的项和一个反证。

## 提交与复核

提交问题卡、输入、环境、命令、原始记录、失败、一页决定和局限。SHA-256只核对一致性；不能证明数据真实。按review-and-pilot.md开展专家核查与真实试学，尚未取得的结果不填通过。

## 复用已有课程代码

本包提供新的方法基线；已有原讲义与专用代码保留在网站 `/courses/p3-platform-system/code`。Embedding、重排、真实训练/集群等需要所选环境和依赖，按原README逐项验证，不以新CPU测试替代旧片段的设备执行。

## 原始资料

- https://kubernetes.io/docs/tasks/manage-gpus/scheduling-gpus/
- https://kubernetes.io/docs/concepts/policy/resource-quotas/
- https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/
