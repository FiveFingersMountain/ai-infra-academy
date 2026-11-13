# 生产级推理系统设计 · 实训与环境手册

## 场景与边界

让多类型请求在过载和部分故障下仍按明确SLO得到有边界的服务。

队列与路由控制为教学执行；NPU并行效率与生产可用性另验。

本课任务与评分为自主设计，不代表资料来源机构认证、客户背书或真实学员效果。费用和硬件收益没有预填。

## A 档：本机执行

Python 3.11+，无需第三方包、模型、API Key或加速卡。在解压目录运行 `python run_course.py`，或 `python run_course.py --task 任务名`。输出到新目录outputs/时间戳，含任务JSON、环境、HTML与文件哈希。输入为可编辑的inputs.json，所有题材和工作量为教学构造。

- `slo`：给长短两类请求分别定义质量和时延要求，核对聚合均值会掩盖什么。 证据：请求类别、门槛、失败分母、窗口。
- `queue`：改变教学到达间隔和服务时间，比较等待、拒绝和吞吐。 证据：到达计划、排队时间、拒绝、完成。
- `memory`：为短问答与长材料分别算状态预算，解释为什么准入应按工作量区分。 证据：模型参数、长度、并发、原始字节。
- `parallel`：计算教学切分与通信下界，列出拓扑、带宽和利用率假设。 证据：world size、切分对象、字节与通信假设。
- `engine`：为两个候选填写同一能力表，缺失项标待验证，不自填通过。 证据：候选版本、功能、限制与证据来源。
- `gateway`：运行路由与故障教学轨迹，检查尝试数、拒绝和降级原因。 证据：route、tenant、deadline、attempt、结果。
- `scale`：比较不同控制阈值的教学轨迹，解释启动滞后与震荡风险。 证据：队列、控制动作、启动时长、达标请求。

先写预测，运行后引用字段解释，再去在线章节展开参考解析。默认不会运行任何真实模型或集群；输入与方法不同的结果不能拼成硬件收益。

## B 档：连接真实环境或实际证据

先在已有昇腾服务器中按官方兼容组部署模型，保存实际启动日志和版本；再填写profiles/environment.json的地址、served name、模型/tokenizer revision及实际环境。运行 `python live_probe.py --profile profiles/environment.json --execute --requests 3 --out live-chat.json`。程序发送当前租户可见的材料，检查SSE、usage与窄范围精确答案。它只是能力冒烟，不是性能或质量总验收。正式重复对照复用网站P1可信压测实训及其独立标准库包。

不加 --execute 时只检查配置，不做外部请求。模型API密钥从MODEL_API_KEY环境变量读取，不写入JSON或报告；HTTP跳转不会把鉴权信息转发到其他地址。默认127.0.0.1指运行脚本的主机；在服务端本机运行最简单，远端使用受控访问或隧道。

环境档案是声明，不能替代设备、版本与实际生效配置证据。硬件和高级功能未执行时保持待验证。课程网站目前不会因本工具自动租卡或提供已验证的云环境。

## C 档：独立迁移

另建环境档案，换一个未见输入、业务目标或设备/软件版本。重新核对依赖、权限、计量、质量和成本边界；旧记录保留。用report-template.md写出变化、可复用的方法、需要重验的项和一个反证。

## 提交与复核

提交问题卡、输入、环境、命令、原始记录、失败、一页决定和局限。SHA-256只核对一致性；不能证明数据真实。按review-and-pilot.md开展专家核查与真实试学，尚未取得的结果不填通过。

## 复用已有课程代码

本包提供新的方法基线；已有原讲义与专用代码保留在网站 `/courses/p2-inference-system/code`。Embedding、重排、真实训练/集群等需要所选环境和依赖，按原README逐项验证，不以新CPU测试替代旧片段的设备执行。

## 原始资料

- https://sre.google/sre-book/handling-overload/
- https://sre.google/sre-book/addressing-cascading-failures/
- https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/
