# JINBEI AI Infra Academy

AI Infra / Agent / RAG 方向的实战培训教育站：获客 → 交付 → 收款 → 运营分析 → 多平台内容分发。

**2026.11 v2 已实现**：新版课程销售页、54 个图文单元、公开试读、CPU 实验包，以及 ¥99 / 277 页 PDF 引流资料包。当前实际内容见 [课程体系](CURRICULUM.md)，启动、验证和真实收款的剩余接入事项见 [本轮交付说明](docs/RELEASE-v2.md)。下文早期种子课程仅用于理解模型；运营导入使用 `server/import_coursepack.py`，不要再次覆盖为旧演示课程。

**完整设计见 [docs/blueprint.md](docs/blueprint.md)**（商业模型、架构、数据模型、4 周 MVP 计划、合规清单）。

## 项目结构

```
ai-infra-academy/
├── docs/        产品蓝图与运营文档
├── server/      FastAPI 业务 API（课程/订单/权限/进度/支付）
└── web/         Next.js 16 官网（获客 SSR + 学习中心）
```

## 快速开始

### 1. 后端（端口 8000）

```bash
cd server
uv venv --python 3.11 .venv            # 已建可跳过
uv pip install -p .venv/Scripts/python.exe -r <(echo "fastapi uvicorn[standard] sqlalchemy pydantic pydantic-settings python-jose[cryptography] passlib[bcrypt] httpx python-multipart pytest pytest-asyncio")
.venv/Scripts/python.exe -m uvicorn app.main:app --port 8000 --reload
```

首次运行会自动建 SQLite 库（`server/academy.db`）。

### 2. 前端（端口 3000）

```bash
cd web
npm install
npm run dev
```

API 地址通过环境变量覆盖（默认 `http://localhost:8000`）：`web/.env.local` 里写 `API_BASE_URL=...`。

### 3. 种子演示课程

```bash
cd server
.venv/Scripts/python.exe -c "
from app.database import Base, engine, SessionLocal
from app.models import Course, Chapter, Lesson
Base.metadata.create_all(engine)
db = SessionLocal()
c = Course(slug='agent-rag-101', title='Agent & RAG 实战', subtitle='从多模型路由到知识库检索', price_cents=99000, difficulty='intermediate', tags='Agent,RAG,Infra', published=True)
db.add(c); db.flush()
ch = Chapter(course_id=c.id, title='第一章', sort=1); db.add(ch); db.flush()
db.add_all([Lesson(chapter_id=ch.id, title='1.0 导览（试听）', is_free_preview=True, duration_s=540, video_file_id='vod-001', sort=0),
            Lesson(chapter_id=ch.id, title='1.1 Agent 原理', duration_s=1260, video_file_id='vod-002', sort=1)])
db.commit(); print('ok')
"
```

### 4. 测试

```bash
cd server
.venv/Scripts/python.exe -m pytest tests/ -v        # 13 个核心业务测试
cd web
npm run build                                       # 编译验证
```

## 已实现（MVP Sprint 1 完成度）

- **数据模型**：User/Course/Chapter/Lesson/Order/Entitlement/Progress/Coupon/AdminUser/ContentItem/ContentMetric
- **订单状态机**：pending→paid/refunded/closed，幂等支付回调，非法流转拒绝（8 个测试锁定）
- **权限体系**：entitlements 为播放权限唯一事实源，试听章节免登录后可看、付费章节 403 门禁
- **认证**：手机验证码登录（dev 返回验证码，prod 预留腾讯云 SMS 接口位）、JWT、后台 RBAC 依赖
- **API**：/auth /courses /learning /payments（MockGateway 沙箱可用，微信/支付宝适配器接口已定义）
- **官网**：首页（价值主张+精选课程）、课程列表、课程详情（大纲/试听标记/价格），SEO metadata，ISR+Suspense 流式渲染

## 下一步（按 blueprint Sprint 2-4）

- [x] 学习中心播放页（VOD 播放器 + 断点续播 UI）
- [ ] 腾讯云 VOD 集成（上传/转码/签名播放；签名逻辑已就位，待凭证）
- [ ] 微信支付 Native + 支付宝真实网关接入（沙箱→商户号；mock 沙箱已可用）
- [x] admin 后台（课程 CRUD/订单/学员/数据看板）
- [x] 内容分发 pipeline（公众号草稿 API / 素材库 / 发布排期，见 `pipeline/`）

## 合规前置（尽早启动）

域名 ICP 备案（2-4 周）→ 营业执照 + 微信支付商户号 → 支付宝商户 → 隐私政策页。

---

## 招生页与课程体系（2026-11 新增）

面向高考生 / 大学生 / 在职者的招生落地页与 11 门课程的课件体系，独立于上面的业务系统，不需要改任何现有代码。

### 目录

```
ai-infra-academy/
├── web/public/enroll/index.html   # 招生落地页（零依赖单文件，由 Next 以 /enroll 提供）
├── CURRICULUM.md                  # 课程唯一事实源：11 个 SKU、先修、考核、GPU 配额、退款
├── courses/                       # 11 份基础课件（Markdown）
│   ├── g1-major-map.md            # 高考：专业地图
│   ├── g2-prep-camp.md            # 高考：大学先修营
│   ├── u1-job-map.md              # 免费：岗位地图 + 测评
│   ├── u2-foundation-camp.md      # 大学：就业底座营（课件模板）
│   ├── u3-employment-camp.md      # 大学：实战就业营
│   ├── u4-advanced-track.md       # 大学：高阶方向课
│   ├── p1-inference-specialty.md  # 在职：推理优化专题
│   ├── p2-inference-system.md     # 在职：推理优化系统班
│   ├── p3-platform-system.md      # 在职：算力平台系统班
│   ├── p4-training-rl-infra.md    # 在职：训练 / RL Infra 训练营
│   └── b1-enterprise.md           # 企业：内训 / 顾问
└── _internal/                     # 后台运营手册（私有，不部署、不链接）
```

### 预览招生页

**方式一（推荐）**：直接启动现有 Next 前端，访问 `http://localhost:3000/enroll`

```bash
cd web
npm run dev
```

`web/public/` 是 Next 的静态资源目录，`enroll/index.html` 会被原样以 `/enroll/` 提供，不参与打包、不影响现有页面。

**方式二（不启动 Next）**：进入 `web/public` 起一个静态服务

```bash
cd web/public
python -m http.server 8080
# 打开 http://127.0.0.1:8080/enroll/
```

**方式三**：直接用浏览器打开 `web/public/enroll/index.html`（单文件、内联 CSS/JS、无外部依赖）。

### 集成到现有站点

招生页是自包含的，三种接法任选：

1. **保持独立页**：在导航加一个链接 `<Link href="/enroll/">课程体系</Link>`，或做 301 从 `/enroll` 到正式招生域。
2. **整段嵌入**：把 `index.html` 中 `<style>`、`<main>`、`<script>` 的内容搬进一个 Next 页面（注意把 `class` 改 `className`，或使用 `dangerouslySetInnerHTML`）。
3. **独立部署**：把 `web/public/enroll/` 整个目录上传到任意静态托管，绑子域名。

表单目前是**演示实现**（提交写入 `localStorage`，无后端）。正式收集线索前，把 `index.html` 中 `form.addEventListener` 里的 `TODO` 段替换为你的接口 / 企微活码 / SCRM。**不要直接上线收真实手机号**，否则违反隐私承诺。

### 私有边界（重要）

- `_internal/OPERATIONS.md` 是给自己看的运营手册，包含成本、转化率、话术、风险清单。
- 它位于仓库根目录，**不在** `web/public/`，Next 不会发布；Docker 只构建 `server/` 与 `web/`，不会复制。
- 部署后用浏览器访问 `/../_internal/OPERATIONS.md` 或 `/_internal/OPERATIONS.md`，确认返回 404。
- 仓库若转公开，先把 `_internal/` 移出或加入 `.gitignore`。

### 维护顺序

1. 调价 / 调课时 / 改先修：先改 `CURRICULUM.md`；
2. 同步 `web/public/enroll/index.html` 里的课程卡与价格；
3. 同步对应 `courses/*.md` 的文件头与大纲；
4. 运营动作看 `_internal/OPERATIONS.md`，不对外引用。
