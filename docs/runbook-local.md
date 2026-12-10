# 本地操作手册（Runbook）

> 记录 ai-infra-academy 本地开发环境的启动、登录、QA 与数据操作的标准流程。
> 面向后续会话复用：按步骤照做即可，均为实测可行的命令（Windows + PowerShell，2026-11-14 验证）。

## 0. 服务架构与端口

| 服务 | 端口 | 启动命令 |
| --- | --- | --- |
| API（uvicorn） | 8100 | `server\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8100` |
| Web 生产预览（next start） | 3100 | `web\node_modules\.bin\next start -p 3100`（需先 `npm run build`） |
| Web dev server | 3000 | `npm run dev`（在 `web\` 下） |
| code-server 沙箱 | 8080 | Docker 容器 `academy-ws-sample` |

数据流：Web(SSR 直连 API) ← API 8100；workspace 环境 ← 8080 容器。

## 1. 一键启动本地实战环境（Docker 沙箱）

前置：Docker Desktop 已安装。`docker version` 连不上 → 引擎未启动。

```powershell
# 1) 启动 Docker Desktop（若引擎未就绪）
Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"
# 等待引擎（轮询，最长约 90s）
docker version --format "{{.Server.Version}}"

# 2) 起 code-server 容器
cd D:\code\ai-infra-academy\deploy\workspace
docker compose -f docker-compose.workspace.yml up -d

# 3) 验证
Invoke-WebRequest http://localhost:8080 -UseBasicParsing   # 期望 HTTP 200
```

容器名 `academy-ws-sample`，镜像 `academy/cpu:u2`（本机已有，无需构建）。

## 2. 登录实战环境（实测链路）

1. **站点登录**：`http://localhost:3100/login`
   - 输入手机号 → 获取验证码 → **dev 环境验证码自动填入**（`/auth/sms-code` 返回 `debug_code`）
   - 现有账号：`13900001111` / `13900002222` / `13700009999`；任意新号自动注册
2. **启动环境**：`http://localhost:3100/workspaces` → 点「启动」→ 状态 `运行中`
3. **打开环境**：点「打开环境 ↗」→ code-server 登录页
4. **code-server 密码**：⚠️ **不要用页面「复制密码」**（那是 local 模拟驱动的 `dev-…` 占位 token，容器不认）。容器真实密码：

```
academy-demo-2026
```

课程代码预置在 `/home/coder/workspace`。指南：`http://localhost:3100/workspaces/guide`

### 登录 API 快速验证（PowerShell + python）

```python
# server\.venv\Scripts\python.exe -c ...
# POST /auth/sms-code {phone} -> debug_code
# POST /auth/login {phone, code} -> access_token
# GET  /workspaces/my  (Bearer) -> 环境列表（access_url / access_token）
```

## 3. 环境配置（server\.env 关键项）

```
ENVIRONMENT=dev
WS_PROVIDER=local          # local = 模拟驱动 + 真实 code-server 容器
WS_LOCAL_BASE_URL=http://localhost:8080
WS_IDLE_TIMEOUT_MINUTES=120
WS_TICK_SECONDS=60
```

`local` 驱动：启动即 `running`，`access_url=WS_LOCAL_BASE_URL`，`access_token="dev-"+随机`（占位，容器不认）。

## 4. QA 套件（全部实测通过）

在仓库根目录跑（`web\node_modules\playwright` 已装）：

| 脚本 | 内容 | 期望 |
| --- | --- | --- |
| `node scripts/architecture_qa.cjs` | 3D 探索器 3 场景、KV 读写、回滚、移动端 | 7/7 |
| `node scripts/visual_qa.cjs` | 视觉 | 6/6 |
| `node scripts/interaction_qa.cjs` | 4 个 origin（3000/3100 × 双 host） | 全过 |
| `node scripts/local_preview_qa.cjs` | 13 门课、256 节匿名可读、下载 | errors: [] |

**注意**：`local_preview_qa.cjs` 下载 zip 会覆盖 `web/public/labs/chapters/*.zip`（QA 副作用）。
跑完后恢复：
```powershell
git checkout -- web/public/labs/chapters/
```

## 5. 服务端测试与内容生成

```powershell
# pytest（全量 196 通过，2026-11-14 验证）
cd server; .\.venv\Scripts\python.exe -m pytest -q

# 内容生成器 --check（校验内容与源一致）
cd scripts; & "..\server\.venv\Scripts\python.exe" sync_course_sources.py --check

# 重新生成（修复 stale；会改 server/content、web/content、lessons、zip 等）
& "..\server\.venv\Scripts\python.exe" sync_course_sources.py
```

生成链：`sync_course_sources.py`（organize → integrate_topics → organize → integrate → apply_standard → export_metadata → 写 academy.json/source-index.json）。

**已知坑**：lesson 缺 ` ```mermaid ` 会让
`test_curriculum_structure.py::test_every_refreshed_course_has_a_complete_learning_cycle_and_safe_quiz`
和 `test_standard_release.py::test_every_course_has_distinct_task_bindings_and_verified_kit` 失败。
根因是旧生成物（`steps.json` 有 flow 但 lesson 没图）。**正确修法是重跑生成器，不要手改 lesson**（手改会报 `body is stale`）。

## 6. 数据下线（agent-rag-101 案例，2026-11-14 已执行）

目标：下线课程 = `published 1→0`，保留数据与已购权限（orders/entitlements 不动），并改测试样本。

```python
# server\.venv\Scripts\python.exe
import sqlite3
conn = sqlite3.connect(r"server\academy.db")
conn.execute("update courses set published=0 where slug='agent-rag-101'")
conn.commit()
```

配套改动：
- `server/seed_demo.py`：`published=True` → `False`（演示课不再上线）
- 测试样本 slug `agent-rag-101` → `sample-course`（3 个文件：`test_auth_api.py`×7、`test_content_pipeline.py`×1、`test_orders_entitlements.py`×1）
  - 用**不在目录里的专用 slug**（如 `sample-course`），保持 `course_outline()` 返回 None → 回退 DB 路径的等价行为；**不要**换成真课 slug（local_preview 会优先返回真实 outline 破坏断言）

DB 备份惯例：改 DB 前先 `Copy-Item server\academy.db <temp>\academy.db.bak-<yyyyMMdd>`。

**泄漏检查**（下线后验证）：`/courses/{slug}`、`/learn/{slug}`、`/checkout/{slug}`、`/practice`、`/code` 应全部 404；`/courses` API 列表不再含它。

## 7. 全站一致性核对（实测通过口径）

- 13 门课统一 5 模块：01 目标与全局地图 / 02 核心工作流|决策与行动步骤 / 03 实验与专题|配套阅读与实践 / 04 验收与复盘 / 补充参考
- 106 份 revised 讲义（13 overview + 13 review + 80 step）；80 任务 / 39 诊断 / 106 课节
- 39 free 单元 = 39 previews.json 正文，一一对应
- DB 价格 vs `web/content/academy.json` 13 门全一致
- 模块/课节标题匹配 API 全 0 缺失
- 全站死链：429 条内部链接 0 死链 0 页面错误

## 8. 在途文件（勿动）

以下文件属于用户其他在途工作，处理时不要覆盖/删除：
- `server/content/materials/commercial/Dockerfile.cpu-training`
- `_internal/strict-inventory.json`
- `web/public/images/chapters/`（未跟踪图片）
