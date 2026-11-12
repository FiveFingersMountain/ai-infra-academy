# 2026-11-12 课程刷新访问与运行检查

本次基于 OpenCode 提交 5fc850b / 9c9a490 检查实际学员访问链路，并修复发现的问题。

已修复：

- `courses/*.md` 中的刷新讲义和学习安排原先未进入课节。增加幂等同步脚本与源文件哈希检查，正式课程库新增 10 个完整讲义课节，保留原有分节；企业内训方案保留在咨询课程目录中，按约定交付。
- “浏览包内文件”原先指向静态目录而返回 404，改为真实文件清单和逐项查看/下载。
- ZIP 在样例 JSON/CSV 写入前生成，导致平台、作品集和研究项目的运行输入缺失。打包改为最后一步，并核对全部 264 个文件。
- 平台计费脚本的输入路径修正为 scripts/pods.json；一键运行沿用当前 Python 虚拟环境，去除重复 RAG 任务，缺依赖明确提示，失败返回非零状态。
- 自动运行清单与实际工作目录对齐，长驻服务和 GPU 示例不再列入自动运行清单。
- 手机学习页被长表格撑宽，增加网格收缩和表格滚动容器。

验证结果：

- 13 个课程介绍入口、13 个代码页面、32 个免费课节 URL 正常。
- 12 个 API 课程中的 124 个正式课节逐一验证：免费内容匿名可读，付费内容匿名 / 未购买被拒绝，获得权限后正文与私有源文件一致。
- 付费完整讲义不进入公开试读；已购课程 ZIP 包含刷新讲义。
- 13 个实际 ZIP / 264 个文件核对归档、文件大小、JSON/Python 语法与 SHA-256；全部 CPU 自动任务运行通过。
- 全部 264 个单文件 URL 返回 200，13 个浏览文件按钮均实际点击成功。
- 390px 下代码页面、完整免费讲义与正式学习页无页面横向溢出。
- 49 个后端测试通过；Next / TypeScript 生产构建通过。
- 本地导入前完成 SQLite 一致性备份；核对已有用户、订单、权益、进度、价格、上下架状态及既有课节 ID 均保留。

验证命令：

```powershell
.\server\.venv\Scripts\python.exe scripts\sync_course_sources.py --check
.\server\.venv\Scripts\python.exe scripts\sync_coursepack.py --check
.\server\.venv\Scripts\python.exe scripts\verify_code_packs.py
# server 目录下运行 .venv\Scripts\python.exe -m pytest -q
node scripts/content_access_qa.cjs
```

运行记录与截图位于不入库的 `_internal/qa/`。GPU、多卡、Kubernetes 集群、第三方模型 API 与真实云服务未在本机执行，本轮通过结果限于页面、权限、归档与 CPU 示例。
