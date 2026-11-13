# 大学先修：第一个 AI 工程作品 · 实训与环境手册

## 场景与边界

从终端与Git入手，独立完成第一个带引用和拒答的材料检索作品。

CPU 检索原型与文件版本校验实际执行；没有伪装为LLM推理。

本课任务与评分为自主设计，不代表资料来源机构认证、客户背书或真实学员效果。费用和硬件收益没有预填。

## A 档：本机执行

Python 3.11+，无需第三方包、模型、API Key或加速卡。在解压目录运行 `python run_course.py`，或 `python run_course.py --task 任务名`。输出到新目录outputs/时间戳，含任务JSON、环境、HTML与文件哈希。输入为可编辑的inputs.json，所有题材和工作量为教学构造。

- `terminal`：从解压包运行程序，换一个工作目录再用明确输入路径，记录差异。 证据：命令、cwd、输入、输出位置。
- `version`：比较两次输入摘要，手动在自己的仓库保存一次提交并说明变更。 证据：文件差异、内容哈希、自己的提交ID。
- `retrieve`：加一条有据问题与一条无据问题，核对文档ID与拒答。 证据：题目、材料、检索ID、输出与失败。
- `explain`：用三分钟讲清材料怎样变成结果，引用一条原始记录并展示反例。 证据：README、命令、测试、演示提纲。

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

本包提供新的方法基线；已有原讲义与专用代码保留在网站 `/courses/g2-prep-camp/code`。Embedding、重排、真实训练/集群等需要所选环境和依赖，按原README逐项验证，不以新CPU测试替代旧片段的设备执行。

## 原始资料

- https://docs.python.org/3/tutorial/
- https://git-scm.com/book/en/v2
- https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-in-information-retrieval-1.html
