# 可信推理压测样板课 · 交付记录

2026-11-13：已升级为昇腾工程实训与可替换环境版，当前交付以 [新版说明](p1-ascend-delivery.md) 为准。下文保留初版记录。

版本：2026.11。范围：P1 推理服务专修内的一节完整图文实训，拆成 8 章；不将整门 P1 或全部 13 门课标记为完成商用验收。

## 学员获得什么

以“吞吐更高，用户体验却更差”为贯穿案例：系统地图 → 流式计量 → 请求时序 → 实验契约 → 基线采集 → 质量与时延取舍 → 成本核算 → 证据交付。每章都有目标、技术图、机制解释、例子、练习、参考解析和本章交付；末章提供 100 分自检量表、五题自测与独立迁移。

8 张图使用内置 image_gen 生成并做技术校核，风格按用户给出的信息密集型企业架构图：中文技术标签、组件、编号主流、观测/证据支撑关系和图例。不是无标签的装饰 3D。图可打开原图缩放，旁边保留可读的文字流程与说明。

- 入口：`/courses/p1-inference-specialty/lab`，P1 课程页与代码页都有入口。
- 前两章：`/preview/p1-inference-specialty/p1-lab-01`、`p1-lab-02`。
- 完整学习：`/learn/p1-inference-specialty?unit=p1-lab-01` 至 `08`，含八章直接切换。
- 公共代码包：`web/public/labs/p1-trustworthy-starter.zip`。
- 原图包：`web/public/labs/p1-trustworthy-diagrams.zip`。
- 原图目录：`web/public/images/lessons/p1-trustworthy/`。
- 生成提示词与技术修正记录：`docs/p1-trustworthy-image-prompts.json`。
- 私有离线讲义：`server/storage/products/p1-trustworthy-lesson.pdf`，27 页，包含图文、参考解析与自测答案。随完整课程资料下载，不放入公共代码包。

## 内容与数据的边界

必修用 Python 3.11+ 标准库，无 GPU、模型下载、API Key 或第三方包。真实执行本机 HTTP/SSE 协议请求；300 条性能比较记录为确定性合成教学数据，所有导出与界面明确标注。真实 GPU 迁移是选做，未宣称已做 GPU 性能验证。质量未知不自动通过；哈希只校对文件一致性。

竞争点是能亲手验证计量错误、观察相同数据在不同业务门槛下的决定变化，并提交可追溯证据。它是一节有实验闭环的自学课；未承诺人工批改、算力配额、外部认证。建议时长 2–3 小时尚需真实学员试学验证。

## 可维护的源与发布步骤

作者源在 `courses/p1-trustworthy/`，同步器保留原有课程、单元、视频、价格及进度 ID。新增 8 个单元接入 P1 的实验模块，未新增售价商品。公开导出仍仅元数据和免费正文。

```powershell
.\server\.venv\Scripts\python.exe scripts/sync_course_sources.py
.\server\.venv\Scripts\python.exe scripts/sync_coursepack.py
.\server\.venv\Scripts\python.exe scripts/package_trustworthy_lesson.py --with-figures
# 在 server 目录运行 import_coursepack.py --apply；导入前备份数据库
```

修改正文后重建前端，再在本地审核模式打开八章并运行 `node scripts/export_trustworthy_pdf.cjs`。PDF 存于被 Git 忽略的私有产品目录；迁移服务器时需要重新导出或随私有产品文件部署。前端公共图与 ZIP 随代码部署。不要把私有 PDF 复制到 public。

## 验证证据

- Next.js 生产构建通过，89 个路由完成构建；TypeScript 检查通过。
- 实训 30 项测试通过；解压公共 ZIP 后独立运行成功，实际采集 12 条 HTTP 请求并导出 300 条合成教学记录。
- 后端 90 项测试通过，包含原有课程、权限和资料边界回归。
- 八章浏览器检查：图片解码、章节跳转、分块交互、门槛滑块、JSON 下载、折叠解析、五题自测；390/820 px 无横向溢出；两章免费、付费正文不从免费预览泄露。
- 13 门课程的 243 个本地章节读取成功；3000/3100 两个本地入口无须登录即可审核；首页按钮和 3D 导览在四种 localhost/127.0.0.1 入口工作。
- 27 页 PDF 核对八章与自测答案，抽查打印排版；完整课程 ZIP 中 PDF 和代码与源文件逐字节一致。
- 完整课程二进制 ZIP 按 64 KiB 块发送，避免按二进制换行切碎造成下载缓慢。本次本机带讲义下载约 2.94 秒，仅作本机观察，不作为用户网络速度承诺。
- 详细运行结果与截图在被 Git 忽略的 `_internal/qa/`。既有依赖的弃用提示未作为本次功能缺陷处理。

`docs/reviews/p1-quality-audit-2026-11.md` 与 `p1-sample-lesson.md` 是本次实施前的审视快照；本文件记录样板课已补齐的交付。其余 P1 专题以及另外 12 门课，仍需逐课按同样标准补齐实验与验收，不能由这一节的通过代替。
