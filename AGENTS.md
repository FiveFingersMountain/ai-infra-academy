# AGENTS.md — HoBel AI Academy 网站（academy-delivery）

> 面向后续会话的项目记忆。先读本文件；客服系统细节读 `docs/support-ai-runbook.md`。
> 站点是中文 AI 学院：FastAPI + Next.js + Postgres，本机用 Docker 跑。

## 0. 仓库与分支政策

- 仓库路径（2026-12 磁盘迁移后）：`D:\agentwork\CodexWork\local-test\academy-delivery`
  - 旧路径 `C:\Users\wanghongxin\CodexWork\local-test\academy-delivery` 已迁移并清空，不要再往那里写。
- 远端：`git@github.com:FiveFingersMountain/ai-infra-academy.git`（SSH 可用）。
- **只在 `delivery/launch-wrapup` 分支开发并推送；不要 push 公开仓 `main`。**
- 密钥/域名/商户参数走 `.env` 与服务器私密配置，**不要提交**。
- 注意：`D:\code\ai-infra-academy` 是同一远端的另一处检出，两个目录别混淆。

## 1. 目录速览

| 路径 | 作用 |
| --- | --- |
| `server/app/` | FastAPI 应用（routers/services/config/models） |
| `server/tests/` | pytest 后端测试 |
| `server/content/support-knowledge.generated.json` | 客服召回目录（构建产物，勿手改） |
| `server/.venv/` | 后端虚拟环境（用其中的 python 跑测试） |
| `web/app/` | Next.js App Router 页面/组件 |
| `web/content/` | 站内内容 JSON（课程、FAQ 源等） |
| `web/content/support/faq-source.json` | 客服知识库**唯一源文件** |
| `web/scripts/build-support-knowledge.mjs` | 生成客服知识库三件套 |
| `deploy/prod/docker-compose.yml` | 生产 compose（db/server/web/caddy/ollama profile） |
| `docs/support-ai-runbook.md` | 客服系统维护手册（FAQ 流程/排查/调参） |
| `docs/runbook-local.md` | 本地环境 runbook（端口/启动） |

## 2. 常用命令

```powershell
# 后端测试（必须带 cache/basetemp 参数；用 venv 的 python）
cd D:\agentwork\CodexWork\local-test\academy-delivery\server
.\.venv\Scripts\python.exe -m pytest tests -q -p no:cacheprovider --basetemp=C:\Users\wanghongxin\AppData\Local\Temp\opencode\pytest-base

# 客服知识库：改完 faq-source.json 后重新生成并校验
cd ..\web
node scripts/build-support-knowledge.mjs
node scripts/build-support-knowledge.mjs --check   # 不一致即报错，CI 用

# Web 本地开发
cd ..\web
npm run dev        # Next 16 + Turbopack，http://localhost:3000

# 本地 Docker（prod compose + 临时 override；override 在 temp，勿提交）
cd ..
docker compose --env-file .env -f deploy/prod/docker-compose.yml -f C:\Users\wanghongxin\AppData\Local\Temp\opencode\academy-compose.local.yml up -d --build --force-recreate server
```

- 本地服务：API `http://localhost:8000`，Web dev `http://localhost:3000`（CORS 还含预览端口 3210）。
- 后端测试基线：**104 项全绿**；改客服召回/护栏后必须全量跑。

## 3. 客服系统（L1/L2/L4）要点

处理顺序（`server/app/services/support_ai.py` → `answer()`）：
1. 联系方式/敏感信息正则 → handoff
2. `OUT_OF_SCOPE_STANDALONE`（生活/闲聊/硬性无关：股市、美食、失恋、老师电话、英文版、iOS、什么GPU…）→ handoff
3. `OUT_OF_SCOPE_INTENT` × `OUT_OF_SCOPE_TOPIC`（帮我写周报/做 PPT/订机票…）→ handoff
4. `_candidates()`：bge-m3 向量 + bigram，RRF 取 top6（`support_select_candidates`）；`_weak_match()` 命中 → 空候选 → handoff
5. `_select()`：qwen3:4b 从候选取 1~2 条；空列表 → handoff
6. 并发/频率护栏：单请求 + 60s 内最多 12 次，超出返回 `unavailable`

阈值（`server/app/config.py`）：`support_recall_min_cosine=0.45`、`support_recall_mid_cosine=0.60`、`support_recall_min_bigram=5.0`。选择阶段 `support_select_candidates=6`、`num_ctx=8192`、`num_predict=40`、`trim=True`。

**硬约束/结论（实测）**：
- 延迟几乎全在候选 prompt 长度：top10→top6 实测 18-23s→2s（本机 16 核 CPU）；`num_ctx/num_predict` 几乎无影响。裁剪卡片（answer[:120]、aliases[:3]）不牺牲选对率（quality probe 11 合法 + 10 越界全过）。FAQ 原文/别名命中走前端本地秒回。
- Ollama 需 `OLLAMA_KEEP_ALIVE=30m` + `OLLAMA_MAX_LOADED_MODELS=2`，否则 bge/qwen 逐请求换入换出，每次加载 5-10s。
- qwen3:4b 面对 10 个候选**从不返回空**（10/10 越界问题硬选），所以护栏是必需层，不能只靠提示词；候选降到 6 后必须重跑 quality probe 校验选对率。
- 分数存在重叠（讲师背景 0.483/9.1 ≈ GPU规格 0.481/7.4），**明显越界类用确定性正则**，不要为提高召回而硬抬门线（会误杀合法问题）。
- 合法但召回弱的问题，靠给对应条目补 `aliases`（把用户原话写进别名）抬 cos/bigram。
- 分数校准必须用**生产代码函数**（`_embed_all/_embed_query/_cosine/_bigram_scores`），文档侧不加 BGE 指令前缀、query 侧加；用临时脚本自加前缀会虚高 0.1~0.2。

## 4. 高频坑（务必遵守）

1. **HTTP 测中文必须 UTF-8 字节 body**（PowerShell 默认 GBK 会乱码）：
   `[Text.Encoding]::UTF8.GetBytes((@{question=$q}|ConvertTo-Json -Compress))`，ContentType 带 `charset=utf-8`。
2. **Docker `up -d --build` 不会重建容器**：旧进程 `lru_cache` 会一直用旧 catalog/旧 embed 缓存，看起来"没生效"——必须 `--force-recreate`。
3. **compose 要 `--env-file .env`**：`.env` 在仓库根，prod compose 在 `deploy/prod/`，不传会报 `required variable ... missing`。
4. **Next 16 与训练数据不同**：写 `web/` 代码前先读 `web/node_modules/next/dist/docs/`；`web/AGENTS.md` 由 `next dev` 自动维护，**不要手改/不要提交**（否则反复出现未提交变更）。
5. **前端验证**：dev(Turbopack) 的 chunk 不落 `.next`，要抓页面实际引用的 JS/HTML 核对内容，不能只看构建目录。
6. **ollama**：`ollama.exe` 在 `%LOCALAPPDATA%\Programs\Ollama\ollama.exe`（不在 PATH）；**模型库在 `D:\Ollama\Models`**（用户环境变量 `OLLAMA_MODELS=D:\Ollama\Models`，2026-12 迁移后由桌面版 serve，勿再用旧的 `D:\agentwork\ollama\models`——那是迁移前路径，曾导致 bad manifest/404）；拉模型需 Clash 代理 `127.0.0.1:7897`；已装 `bge-m3`（向量）+ `qwen3:4b`（选择）+ `glm-5.3-flash:cloud`。容器访问宿主机 Ollama 用 `host.docker.internal:11434`。选择阶段已提速到 ~2s/次（见 §3）。
7. **不要动用户未提交的改动**：`web/app/courses/page.tsx`、`web/app/hobel-experience.css`、`web/app/page.tsx`、`web/lib/course-posters.ts`、`web/public/images/ai-career-roadmap.png`、`web/public/metro-map/`。`web/tsconfig.json`/`web/AGENTS.md` 的变更通常是用户或工具产生的，提交时只 `git add` 自己改的文件。

## 5. 客服知识库维护流程

1. 编辑 `web/content/support/faq-source.json`（`question`/`aliases`/`sources`/`links`；别名跨条目必须唯一；`sources` 必为站内真实文件）。
2. `node scripts/build-support-knowledge.mjs` → 生成 `web/content/support/knowledge.generated.json`、`web/content/support/FAQ.md`、`server/content/support-knowledge.generated.json`（三者一起提交）。
3. `node scripts/build-support-knowledge.mjs --check` 必须通过。
4. 跑全量后端测试；改动召回/护栏时追加真实链路实测（越界类必须 handoff、合法类必须 matched 到正确 id）。
5. `--force-recreate` 重建 server 容器后再验。

## 6. 当前状态与待办

- 已完成并推送：L1 扩容（62 条 FAQ）、L2 bge-m3 向量召回 + RRF、L4 越界正则 + 分数门（`0d6b871`）、维护手册（`8e7ab23`）。
- 待办/外部依赖：L3 接云端大模型 API（需网关 key，未启用，可根治 4B 延迟与硬选）；生产部署（华为云 ECS 入口、真实域名、企微 webhook）需用户提供。已补实测："周报怎么写"→`weekly-sales`、"能包就业吗"→`instructor-credential`（2026-12 实链路验证）。
