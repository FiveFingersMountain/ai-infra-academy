# 可信推理压测：从流式计量到优化决策

Python 3.11+，仅标准库。Windows、macOS、Linux 使用同一入口，无需安装第三方包、模型、API Key 或 GPU。

## 一条命令完成必修实训

```bash
python run_lab.py
```

执行顺序：边界测试 → 启动本机 HTTP/SSE 模拟服务 → 采集 12 条实际协议请求 → 回放 300 条合成教学记录 → 生成 HTML 报告、逐请求 JSONL、汇总和 SHA-256 清单。

打开 `outputs/report.html`。请区分：protocol-requests.jsonl 是本机协议执行记录；baseline / candidate / balanced.jsonl 是合成教学数据，不是 GPU 实测。课堂费用假设不是市场报价。

如果系统默认命令叫 python3，所有命令中的 python 替换为 python3。

## 分步运行与检查

```bash
python -m unittest test_lab -v
python mock_server.py --port 8765
```

另开终端：

```bash
python lab.py collect --base-url http://127.0.0.1:8765 --model lab-model --source protocol-simulation --out outputs/manual.jsonl
python lab.py analyze outputs/baseline.jsonl --ttft 1 --tpot-ms 50 --hourly-cost 12
python lab.py analyze outputs/candidate.jsonl --ttft 1 --tpot-ms 50 --hourly-cost 12
```

模拟器只监听 127.0.0.1。若端口被占用，更换 --port 并同步修改 --base-url。run_lab.py 自动申请临时空闲端口，不影响已运行的网站或模型服务。

## 真实服务迁移：选做

先锁定并核对框架、模型、硬件与官方命令，再运行：

```bash
python lab.py collect --base-url http://127.0.0.1:8000 --model YOUR_SERVED_MODEL --source live-service --requests 32 --concurrency 4 --timeout 120 --out outputs/live.jsonl
python lab.py analyze outputs/live.jsonl --ttft 1 --tpot-ms 50 --hourly-cost 12
```

这个教学采集器是固定并发闭环，不模拟开放到达率。真实服务需要支持单候选文本 Chat Completions 流、usage 和正常终止事件；未覆盖音视频、工具流、推理 token 细分或多个候选。缺少 usage 明确标记，不以数据块估算 token。API 鉴权、复杂协议和生产压测使用经过验证的官方工具扩展；此工具不默认发送密钥。

TTFT 是客户端首个非空文本事件延迟；平均 TPOT 是首末文本事件间隔除以 usage 输出 token 数减一的客户端估计，不代表逐 token ITL。只有一个输出 token，或多个 token 仅形成一个被缓冲的文本事件时，平均 TPOT 不定义。usage-only 尾帧不会当作文本事件。逐请求记录保留原始事件与客户端时间，异常请求保留已收到的部分事件。

真实服务的质量不会自动通过。采集记录 quality_pass=null，不能把 latency_goodput 当作已经满足业务质量的 Goodput。需另行准备有标签质量集与验证脚本。输入输出、reasoning token 和 tokenizer 口径变化时，先核对服务端 usage 语义。

## 交付

复制 report-template.md 和 environment-template.json，填写自己的命令、原始记录、结论与未验证项。不要修改原始记录来获得预设结论。没有 GPU 结果就注明未做 GPU 实测，不影响本课必修的计量与教学数据决策任务，但不能据此声称完成了 GPU 性能优化。

课程对应版本：2026.11。参考协议与参数资料见在线课节；不要把示例模型或包的版本号理解为已验证所有硬件组合。

## 昇腾工程实训与环境更新

版本 2026.11-A 新增 profiles、environment.py、experiment.py 与 ASCEND_RUNBOOK.md。A 档保留无卡工具验证；B 档在真实昇腾服务上采集；C 档更换环境后独立迁移。

```bash
python environment.py plan --profile profiles/ascend-a2.json
```

plan 只生成供检查的启动计划，不自动装包或执行模型。复制档案填写实际环境，按手册在服务端 inspect、手动启动并保存生效日志，再在客户端 smoke/run/compare。缺设备、版本不匹配或档案未填会阻止正式采集。完整步骤与命令见 ASCEND_RUNBOOK.md。

- profiles：参考版本组、硬件和模型绑定；换环境先复制新档案。
- workloads：固定材料问答和独立精确答案规则，不代表开放业务质量。
- cases：三组明确标为 synthetic-diagnostic 的构造证据与参考推理。
- review-and-pilot.md：专家签审与学员试学模板，尚未预填通过结果。
- test_environment.py：环境门禁、证据校验、比较边界与真实本机 HTTP 传输测试；不验证 NPU 硬件。

环境参考来源查询于 2026-11-13。当前参考镜像/依赖组合仍待真实设备验收，旧的 CPU 与合成教学结果不会改名为 NPU 实测。
