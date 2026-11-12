# Coursepack v2

`academy.json` 是课程页面与图文导入的结构化来源；`lessons/` 是图文课正文，不能放入静态公共目录。

- 教研编写源：`scripts/create_coursepack.py`；现有 RAG 资料通过 `scripts/reuse_rag.py` 收录，不修改原项目。
- 发布前运行 `python scripts/sync_coursepack.py`；`--check` 校验索引、正文和免费内容边界。
- 网页只接收结构化目录和明确标记 `free=true` 的免费样课。
- `cd server && .venv/Scripts/python.exe import_coursepack.py` 默认预览；`--apply` 事务导入，保留已有课节 ID、视频、价格、发布状态和学习进度。
- 课程是图文与实验教材。阅读估时不是视频时长；实验尚未在 GPU 集群回归的部分，不标记实测或承诺性能收益。
- 小班、GPU 额度、讲师答疑及回放需按具体班期另行确认，不自动包含在图文教材中。

## ¥99 PDF 产品

`scripts/package_notes.py` 从所有者的 `D:/tool` 读取三份 PDF，生成 `server/storage/products/ai-infra-fieldguide.zip`。原稿不改动，公开目录仅保存三张选择的内页图。ZIP 已加入 Git 忽略，必须作为私有运行文件单独部署或挂载。

`ACADEMY_PRODUCTS_ROOT` 可指定私有目录。API 在登录和购买权限校验后签发 60 秒下载票据，浏览器直接流式接收；每次文件请求重新核对权限，支持 Range。票据使用与登录令牌隔离的签名密钥，不能用作登录令牌。

## 再生成

常规改课：修改 `courses/*.md` → `sync_course_sources.py` → `sync_coursepack.py` → `write_curriculum_docs.py` → 备份数据库后 `import_coursepack.py --apply`。重建基础课程时先运行 `create_coursepack.py`，再执行这条同步链。

`source-index.json` 记录完整讲义与学习安排的内容哈希。改了源文档而未同步时，`sync_coursepack.py --check` 会报错，避免只刷新文档却仍向学员展示旧正文。

代码包：`node web/scripts/build-code-packs.mjs` → `python scripts/verify_code_packs.py`，校验实际 ZIP 内全部文件与样例，并运行 CPU 入口。

重新收录原始 RAG 时：先 `reuse_rag.py <作者原目录>`，再 `review_rag.py`、`finish_rag_assets.py`、`sync_coursepack.py`。后两步不可省略，否则会重新带入原稿中的示例收益、环境说明问题，或遗漏代码数据目录。
