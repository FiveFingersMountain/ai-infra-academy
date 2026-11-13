# 昇腾工程实训增强 · 2026.11-A

2026-11-13。完整样板课入口仍为 `/courses/p1-inference-specialty/lab`，八章和原有课程/单元 ID 保留。新增内容属于现有 P1 图文实训，没有新增售价或承诺人工服务。

## 交付变化

- 三档路径：A 无卡协议与教学诊断；B 真实昇腾服务采集；C 更换环境后独立迁移。页面按档位显示要求与交付，模板与设备验收状态明确区分。
- 八章增加昇腾执行栈、Prefill/Decode、KV 容量估算、排队/缓存/通信的竞争假设、独立质量规则、重复实验、成本与专家答辩。
- 三个有原始片段的构造诊断案例：短请求等待、缓存与抢占、usage 缺失。浏览器支持选择下一项检查、反馈、参考推理与反证。构造数据不会标为 NPU 实测。
- 新增 `environment.py` 和 `experiment.py`，仍使用 Python 标准库。支持启动计划、服务端 inventory、接口冒烟、暖机分离、重复采集、指标前后快照、原始请求、HTML 报告、哈希核对和单变量比较。
- 质量规则与请求材料独立存放，真实输出按 JSON 结构与已知答案校验。它只适用于受控材料问答，不替代开放业务质量评估。
- `review-and-pilot.md` 提供专家签审与两类学员的试学观察表。没有编造专家背书、项目经历、设备收益或学员效果。
- 内置 image_gen 生成并校核三张新图：昇腾业务/执行栈、可替换环境、诊断与分级交付。其余五图复用，原通用版本保留。
- 私有讲义更新为 33 页，包含所有三个案例与参考推理、自测答案和八章正文；随完整课程资料包下载，未放进公共代码包。

## 环境更新的边界

课程方法保持稳定，变化集中于 `server/content/materials/p1-trustworthy/profiles/`：卡型/数量、驱动/固件/CANN、依赖包、镜像 digest、模型/tokenizer revision、服务参数、服务监听与客户端地址、鉴权变量名、模型请求选项。

Ascend A2 档案为参考模板。参考组按查询日官方矩阵选择 vLLM/vLLM Ascend 0.30.0 等配套版本，卡型、驱动/固件、内存、镜像 digest、权重和 tokenizer 必须从实际部署填写。它不代表课程已验证此硬件组合。

更换卡型、模型或引擎：复制新档案 → 查询支持与完整兼容组 → 在服务端重新 inspect → 验证协议/质量 → 建立新基线并评审。其他引擎只复用兼容 HTTP 测量契约；启动参数、指标和 profiler 要重新审查，不能机械复用 vLLM 命令。

inspect 自动检查包版本、NPU 可用性与可见数量；驱动/固件、CANN、镜像内容与实际生效参数仍须对照原始部署记录。环境清单不等同完整硬件认证。工具不自动安装软件、运行容器或启动模型。

## 验证结果与未验证项

- 工具 47 项测试通过；包含真实本机 HTTP、环境门禁、质量、原始证据校验、比较拒绝条件、暖机分离和重复产物测试。服务端无卡时正确输出阻断原因。
- 后端共 107 项测试通过；生产构建与 TypeScript 检查通过。构建时包含工作区中并行开发的功能，该功能不属于本次提交范围。
- 原样板课八章、两个交互沙盒、答案、自测、下载、免费/付费正文边界回归通过。
- 新增 A/B/C 切换、三个诊断案例及反馈、参考反证、390/820 px 无横向溢出检查通过。
- 解压公共实训包后独立运行成功：47 项测试、12 条本机协议请求、300 条合成比较记录。公共包有 24 个源/材料文件及哈希清单。
- 33 页 PDF 核对八章、所有案例与自测答案；完整课程下载中的 PDF 和新增代码/材料与源逐字节一致。
- 原有课程排布、单元 ID 和学习关系保留，更新八个样板单元的阅读时长等元数据与前两章免费正文。

**未完成设备验收**：当前机器未检测到可用昇腾 NPU/软件栈，尚未执行真实 NPU 基线或性能对照。也未取得真实专家签审与学员试学结果。B/C 档保留待验证状态，必须按手册实际执行后才能填写结果。

## 文件与重建

- 作者源：`courses/p1-trustworthy/`。
- 实验、环境档案与手册：`server/content/materials/p1-trustworthy/`。
- 图片：`web/public/images/lessons/p1-trustworthy/*-ascend-v2.png`。
- 提示词与修正记录：`docs/p1-ascend-image-prompts.json`、`docs/p1-ascend-figure-review.json`。
- 公共代码/导图包：`web/public/labs/p1-trustworthy-{starter,diagrams}.zip`。
- 私有 PDF：`server/storage/products/p1-trustworthy-lesson.pdf`，被 Git 忽略，迁移部署时需重新导出或随私有产品文件部署。
- 检查结果、截图与本次导入前数据库备份分别在忽略的 `_internal/qa/`、`_internal/backups/`。

正文更新后运行两个课程同步器，再运行 `scripts/package_trustworthy_lesson.py --with-figures`；导入前备份数据库。前端构建后在本地审核环境运行 `scripts/export_trustworthy_pdf.cjs`，需要 3100 页面和 8100 API。新增浏览器检查在 `scripts/ascend_lesson_qa.cjs`。环境参考数据从档案生成到前端，避免手抄版本表。

## 核对的原始资料

查询日为 2026-11-13。版本页可能更新，真正运行时应保存所选版本、时间和部署证据。

- [vLLM Ascend 兼容矩阵与版本策略](https://docs.vllm.ai/projects/ascend/en/latest/community/versioning_policy.html)
- [安装与硬件软件栈](https://docs.vllm.ai/projects/ascend/en/main/getting_started/installation.html)
- [服务启动与功能验证](https://docs.vllm.ai/projects/ascend/en/latest/getting_started/quick_start.html)
- [服务与算子 Profiling](https://docs.vllm.ai/projects/ascend/en/latest/developer_guide/performance_and_debug/service_profiling_guide.html)
- [系统优化参考](https://docs.vllm.ai/projects/ascend/en/latest/developer_guide/performance_and_debug/optimization_and_tuning.html)
- [Qwen 官方模型卡与思考模式](https://huggingface.co/Qwen/Qwen3-0.6B)
