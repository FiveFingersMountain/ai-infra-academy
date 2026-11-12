# JINBEI AI Infra Academy — 产品蓝图与架构设计

> v1.0 ｜ 2026-11-12 ｜ 项目路径 d:/code/ai-infra-academy
> 定位：AI Infra / Agent / RAG 方向的实战培训教育站

## 1. 商业模型与转化漏斗

```
公域内容（公众号/抖音/小红书/B站）
        │  短视频/图文 带钩子（免费资料/试听课）
        ▼
私域沉淀（企微/微信群里 + 官网注册）
        │  免费试听 + 学习资料包（换取手机号/微信）
        ▼
官网转化（ai-infra-academy.com）
        │  课程详情页 → 限时优惠 → 支付
        ▼
交付（录播课 + 源码仓 + 作业批改 + 社群答疑）
        │  完课率 → 口碑 → 复购/转介绍
        ▼
增值（进阶课/企业内训/1v1 咨询）
```

设计原则（业界实践）：
- **试听课永远免费**（课程第 1 章免费开放），低门槛注册（手机号+验证码）
- **价格锚点**：单课买断制 + 学习营（含服务）双形态，营期制造紧迫感
- **完课率是北极星**：督学（进度提醒）、作业、结业证书全流程设计

## 2. 技术架构

```
┌────────────────────────────────────────────────────────┐
│ web/  Next.js 15 (App Router)                          │
│   - 获客页（SSR/SEO）：首页/课程/讲师/博客              │
│   - 学习中心（CSR）：播放器/笔记/进度                   │
│   - admin/ 后台（RBAC）：课程/订单/学员/数据/分发       │
├────────────────────────────────────────────────────────┤
│ server/  FastAPI + SQLAlchemy + PostgreSQL             │
│   routers: auth / courses / orders / admin / analytics │
│   services: 订单状态机、权限、进度、对账               │
│   - JWT(学员) + Session(后台) 双认证                   │
├────────────────────────────────────────────────────────┤
│ pipeline/  内容分发流水线（Python）                     │
│   - 素材库(课纲/脚本/图文) → 平台规格适配 → 发布排期    │
│   - 公众号(草稿API) / 抖音(图文) / 小红书(笔记) / B站   │
│   - AI 辅助：一稿多发改写、封面生成、数据回流          │
├────────────────────────────────────────────────────────┤
│ 基础设施                                                │
│   - 视频：腾讯云 VOD（转码/HLS/防盗链/播放器）          │
│   - 支付：微信支付 Native(JSAPI备用) + 支付宝当面付     │
│   - 存储：COS(资料/源码包) + CDN                        │
│   - 部署：Docker Compose → 云服务器(2C4G起步)           │
│   - 邮件/短信：腾讯云 SES/SMS                           │
└────────────────────────────────────────────────────────┘
```

### 选型依据
- **Next.js SSR**：SEO 是获客站生命线，课程页必须可被搜索引擎收录
- **FastAPI**：与后续 AI 流水线（内容改写/Agent 自动发布）同栈，你熟 Python
- **腾讯云 VOD 而非自存视频**：防盗链、转码、自适应码率、播放器开箱即用，自建成本高一个数量级
- **双认证**：学员 JWT（App/网页）与后台 RBAC Session 分离，权限边界清晰

## 3. 数据模型（核心表）

```
users(id, phone, wechat_openid, nickname, role, created_at)
courses(id, slug, title, subtitle, cover, price_cents, status,
        difficulty, tags, free_preview_chapter_id)
chapters(id, course_id, title, sort, is_free_preview)
lessons(id, chapter_id, title, video_file_id, duration_s, sort,
        doc_url, code_repo_url, is_free_preview)
orders(id, user_id, course_id, amount_cents, status[pending/paid/
        refunded/closed], channel[wechat/alipay], out_trade_no,
        paid_at, refund_at)
entitlements(user_id, course_id, source[purchase/coupon/gift],
             granted_at)  ← 权限唯一事实源，订单只是触发器
lesson_progress(user_id, lesson_id, position_s, completed, updated_at)
coupons(id, code, discount_cents, valid_until, max_uses, used_count)
admin_users(id, username, password_hash, role[owner/ops/ta])
content_items(  ← pipeline 的素材库
   id, title, platform, status[draft/scheduled/published],
   body, media_urls, scheduled_at, published_url, course_id)
content_metrics(item_id, platform, impressions, likes, comments,
                conversions, fetched_at)
```

关键设计：
- **entitlements 与 orders 分离**：退款、赠课、兑换码都只动 entitlements，播放权限判断 O(1)
- **lesson_progress 存 position_s**：断点续播 + 完课判定（>90% 算完成）
- **金额一律 cents 整数**：杜绝浮点误差

## 4. MVP 范围（4 周可上线）

### Sprint 1（第 1 周）：骨架与获客
- Monorepo 脚手架（web/server/pipeline）
- 数据模型 + 迁移（Alembic）
- 学员注册/登录（手机验证码，mock 到短信接好）
- 课程详情页（SSR/SEO）+ 首页落地页

### Sprint 2（第 2 周）：交付闭环
- 腾讯云 VOD 集成（上传/转码/播放）
- 播放器页 + 进度上报 + 断点续播
- 免费试听章节逻辑（entitlement 校验中间件）

### Sprint 3（第 3 周）：收款闭环
- 微信支付 Native + 支付宝（沙箱先行）
- 订单状态机 + 支付回调 + entitlement 发放
- 退款流程 + 对账任务

### Sprint 4（第 4 周）：运营后台与分发
- admin：课程 CRUD、订单查询、学员列表、优惠券
- 数据看板：UV/注册/转化率/完课率/收入（日粒度）
- pipeline MVP：公众号草稿 API 打通 + 素材库

### 后续演进（非 MVP）
- 学习营/督学/作业批改、证书
- AI 内容流水线（一稿多发改写、封面生成、数据回流报表）
- 企业内训版、分销/邀请机制

## 5. 合规清单（上线前必须）

- [ ] 域名 + ICP 备案（2-4 周，**最先启动**）
- [ ] 营业执照 + 微信支付商户号 + 支付宝商户（个体户可）
- [ ] 个人信息保护：隐私政策页、手机号收集告知
- [ ] 视频内容版权自查（BGM/素材）
- [ ] 教育类广告词合规（禁"保过/最大/第一"等极限词）

## 6. 目录结构

```
ai-infra-academy/
├── docs/            本蓝图 + API 契约 + 运营 SOP
├── web/             Next.js 15（获客+学习+admin）
├── server/          FastAPI（业务 API）
│   ├── app/routers/  auth, courses, orders, admin, analytics
│   ├── app/services/ 订单状态机、权限、进度
│   └── tests/
├── pipeline/        内容分发流水线
└── docker-compose.yml
```
