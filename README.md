# JINBEI AI Infra Academy

AI Infra / Agent / RAG 方向的实战培训教育站：获客 → 交付 → 收款 → 运营分析 → 多平台内容分发。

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
