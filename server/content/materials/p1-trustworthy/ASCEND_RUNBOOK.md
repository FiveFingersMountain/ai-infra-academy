# 昇腾真实服务实验手册

版本 2026.11-A。这是待真实 NPU 验收的环境路径；代码、协议与教学案例可以在无卡环境验证。

## 三档学习与完成标准

| 档位 | 环境 | 必须完成 | 可以声称什么 |
| --- | --- | --- | --- |
| A 工具与诊断 | Python 3.11+，无卡 | run_lab.py、三组构造案例、问题卡 | 已完成协议计量与教学诊断 |
| B 昇腾实测 | 已配置的 Linux 昇腾服务 | 环境证据、冒烟、重复基线、单变量对照、质量与成本 | 仅报告实际硬件/模型/负载下的结果 |
| C 独立迁移 | 新卡型、模型或服务版本 | 新档案、重新验收、未覆盖项说明 | 已在新环境复核；不自动等同生产容量 |

先用小模型和单可见 NPU 完成冒烟。profiles/ascend-a2.json 的 Qwen3-0.6B 仅用于接口与方法实训；不代表目标业务模型、最优性能或部署容量。扩大模型或更换 310P/A3 等设备时，重新选对应镜像、模型支持与配置；多卡增加拓扑、HCCL 和通信证据，不能沿用单卡结论。

## 1. 复制并填写环境档案

复制 profiles/ascend-a2.json 为 profiles/my-baseline.json。完整记录实际卡型、可见数量、单设备内存、驱动、固件、CANN、包版本、镜像内容 digest、权重与 tokenizer 的不可变 revision。参考组来自 2026-11-13 查询的官方矩阵，不是本课实测认证。main/latest 是可变来源，不能当作冻结版本。

参考安装路径：按官方 [安装指南](https://docs.vllm.ai/projects/ascend/en/main/getting_started/installation.html) 选设备专用预构建镜像，按 [版本矩阵](https://docs.vllm.ai/projects/ascend/en/latest/community/versioning_policy.html) 选整组依赖；核对设备映射及驱动挂载，进入环境后执行 npu-smi info。课程工具不自动装包、运行 Docker、修改系统或启动模型。

## 2. 服务端生成环境证据和启动计划

在运行推理服务的同一个容器/解释器内执行，不是在 Windows 压测客户端执行：

```bash
python environment.py plan --profile profiles/my-baseline.json
python environment.py inspect --profile profiles/my-baseline.json --out evidence/inventory.json
```

plan 输出经过引用的 Linux 命令，供你检查后手动执行。默认只监听 127.0.0.1；远程压测使用已授权网络或隧道并修改 base_url。inspect 记录包版本、npu-smi 原始输出、NPU 可用性与数量。无设备或不匹配时返回 2。主机驱动、固件、CANN 与镜像 digest 是声明字段，必须另外对照宿主机/镜像/安装记录，不能因包检查通过就称全栈认证。

保留 engine-start.log、实际启动参数、镜像 inspect 与 CANN/驱动版本证据。启动计划只是期望配置，实际是否生效要由服务日志确认。服务端 Python 兼容范围与客户端工具 Python 3.11+ 是两项要求。

## 3. 客户端先做接口冒烟

将服务端生成的 inventory.json 和冻结的档案复制到压测机。若有鉴权，在环境变量 MODEL_API_KEY 中设置，JSON 档案只写变量名；报告不记录密钥。

```bash
python experiment.py smoke --profile profiles/my-baseline.json
```

这一步检查实际文本流、usage 和完成状态，不证明业务质量。Qwen3 非思考模式放在 profile 的 request_options 中；换模型后要核对其聊天模板、reasoning 与 completion_tokens 语义，重新检查。模型依据：[官方模型卡](https://huggingface.co/Qwen/Qwen3-0.6B)。

## 4. 固定输入与质量规则，运行重复基线

```bash
python experiment.py run --profile profiles/my-baseline.json --inventory evidence/inventory.json --out outputs/ascend-baseline --requests 30 --concurrency 2 --repeat 3 --warmup 2 --ttft 1 --tpot-ms 50 --hourly-cost 12
```

30 次 × 3 轮是小规模训练起点，不是统计充分性保证。每轮暖机单独保存，不进入测量；正式请求全部保留。窗口前后采 /metrics，缺失会明确记录，不能被补零。UTC 时间用于关联服务端日志，本机单调时钟用于计量；跨主机时钟须核对同步误差。

workloads/acceptance.jsonl 有长短材料问答；quality-rules.json 独立保存精确答案。规则只检查 JSON 结构和已知答案，不代表开放业务正确性。记录实际 prompt/output token，输出上限相同仍可能产生不同长度。升级模型或改聊天模板后先验质量再比较性能。

--hourly-cost 12 是自填课堂假设，不是设备报价；不给费用时成本为未定价，不能写成免费。资源小时费用须与本轮窗口和计费范围一致。

## 5. 只改一个服务参数，重新采集

复制档案为 my-candidate.json，递增档案 revision，只改 server.parameters.max_num_batched_tokens，例如从 2048 到 1024；这只是待验证假设，不许诺收益。手动重启属于自己的实验服务，确认日志中的生效配置；重新 inspect，保持其他条件一致。

```bash
python experiment.py run --profile profiles/my-candidate.json --inventory evidence/candidate-inventory.json --out outputs/ascend-candidate --requests 30 --concurrency 2 --repeat 3 --warmup 2 --ttft 1 --tpot-ms 50 --hourly-cost 12
python experiment.py compare outputs/ascend-baseline outputs/ascend-candidate --parameter max_num_batched_tokens
```

compare 先核对文件哈希，再从原始请求重算；若模型、依赖、负载、采集器、质量规则或门槛同时改变，会拒绝称为单变量对照。结果提供每轮 Goodput、中位数与范围，最终仍需人工审查失败、质量、长度分布和实际配置。SHA-256 不证明实验真实性。

正式验收增加 ABBA 或交错顺序、更多重复和置信区间分析，排除温度、后台任务与顺序效应。清理还是保留前缀缓存应事先定义；本工具不会偷偷清缓存。需要开环到达率或 tokenizer 精确长度控制时，按所选引擎版本使用官方基准工具，另留命令与数据。

## 6. 用证据定位瓶颈

客户端 TTFT 高：先查入口等待和网络，再查服务队列与 Prefill；平均 TPOT 高：查 Decode、缓存、重算与通信，但不能由一个指标直接断言。npu-smi 是设备视角，/metrics 是服务视角，逐请求 JSONL 是客户视角，三者按窗口关联。

按 [官方服务 Profiling 指南](https://docs.vllm.ai/projects/ascend/en/latest/developer_guide/performance_and_debug/service_profiling_guide.html) 选择算子或服务时间线。profiler 会扰动运行，诊断采样与正式基线分开；其参数会随版本变化，以所选版本文档为准。不要把 GPU 的 CUDA 开关机械照搬到昇腾，也不要把 NPU 的开关写进通用计量公式。

## 7. 环境更新的五步

新建档案而不覆盖旧实验 → 查询完整兼容组与模型支持 → 重跑环境/协议/质量检查 → 重新建立基线与重复对照 → 更新讲师验收记录。新增引擎保留 OpenAI-compatible 传输契约，但启动命令、能力、指标标签和 profiler 独立审查。compatible-service.json 是迁移模板，不是跨引擎认证。
