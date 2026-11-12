"""Seed the 11-SKU course catalog from CURRICULUM.md (the single source
of truth) into the database so they appear on the website like any other
course: /courses listing, detail page, outline, free intro lesson.

Rules encoded here:
- slug matches the assessment recommendations (g2-prep-camp etc.) so the
  quiz report cards link straight to course detail pages;
- price_cents stores the LOWER bound of the price band (site shows "起");
  the full band is stated in the course description;
- b1 (enterprise, quote-based) is seeded unpublished — must never be
  self-serve purchasable;
- the internal courses/*.md files are instructor-facing and NOT exposed;
  each course gets one free-preview intro lesson derived from CURRICULUM.md
  facts, ending with the required compliance statement.

Idempotent: re-running refreshes copy in place. Run from server/:
    .venv/Scripts/python.exe seed_catalog.py
"""

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.models import Chapter, Course, Lesson

# slug, title, subtitle, audience, weeks_label, hours, band_low_cents,
# band_high_label, prereq, outcomes, tags, difficulty, published, sku
CATALOG = [
    dict(sku="g1", slug="g1-major-map", title="AI Infra 专业地图",
         subtitle="高考生 / 家长 · 3h 直播 · 选方向不踩坑",
         audience="高考生 / 家长", weeks="3h 直播", hours="3h",
         band_low=9900, band_high="¥299", prereq="无",
         outcomes="四年学习路线图 + 方向选择建议 + 入门资源包",
         tags="高考,规划,地图", difficulty="beginner", published=True,
         line="g 线（高考）", positioning="给高考家庭一张 AI Infra 方向的四年学习路线图：选什么专业、先学什么、哪些坑不必踩。只讲方向认知与浅水区体验，不教 CUDA / Megatron。"),
    dict(sku="g2", slug="g2-prep-camp", title="大学先修营",
         subtitle="准大学生 / 大一 · 4 周小班 · 开学不虚",
         audience="准大学生 / 大一", weeks="4 周小班", hours="32h",
         band_low=198000, band_high="¥2,980", prereq="无（零编程可）",
         outcomes="Python/Linux/云基础 + 一个 RAG 小作品",
         tags="零基础,Python,大学先修", difficulty="beginner", published=True,
         line="g 线（高考）", positioning="开学前把 L0 底座打牢：Python、Linux、Git、云基础，并做出一个带引用的 RAG 小作品。开学后直接接 u2。"),
    dict(sku="u1", slug="u1-job-map", title="岗位地图 + 技能测评",
         subtitle="大学生 / 转行 · 10 分钟 · 免费",
         audience="大学生 / 转行初筛", weeks="在线测评", hours="0.7h",
         band_low=0, band_high="免费", prereq="无",
         outcomes="能力雷达图 + 个性化补课顺序表",
         tags="免费,测评,岗位地图", difficulty="beginner", published=True,
         line="u 线（大学生）", positioning="用 10 分钟、12 道题告诉你现在站在能力树的哪一层、缺的三件事是什么、下一步该上哪门课。免费、无需注册。"),
    dict(sku="u2", slug="u2-foundation-camp", title="AI Infra 就业底座营",
         subtitle="大二~大四 / 初级转行 · 8 周小班",
         audience="大二~大四 / 初级转行", weeks="8 周小班", hours="64~80h",
         band_low=198000, band_high="¥2,980", prereq="u1 测评 / g2 结业",
         outcomes="Docker+K8s 部署 + 监控 + RAG 应用",
         tags="大学生,就业,Docker,K8s", difficulty="beginner", published=True,
         line="u 线（大学生）", positioning="补齐入门岗稳定底座：Docker、K8s、云、CI/CD、监控，加上一个 RAG 应用。目标是大三前具备实习所需的基础工程能力。"),
    dict(sku="u3", slug="u3-employment-camp", title="Infra 实战就业营",
         subtitle="大三 / 大四 / 研一 · 12 周小班 · 作品集导向",
         audience="大三 / 大四 / 研一", weeks="12 周小班", hours="120~144h",
         band_low=498000, band_high="¥6,980", prereq="u2 或等价（L0+L1 联考 60 分）",
         outcomes="推理部署 + 压测报告 + 故障演练 + 面试表达",
         tags="就业,作品集,推理部署", difficulty="intermediate", published=True,
         line="u 线（大学生）", positioning="做出一个能放进简历的 Infra 作品集：推理服务部署、带前后对比的压测报告、故障演练记录、面试讲解训练。提供内推机会，不承诺就业结果。"),
    dict(sku="u4", slug="u4-advanced-track", title="高阶方向课",
         subtitle="大四 / 研究生 · 8 周 · 限 20 人 · 方向级 capstone",
         audience="大四 / 研究生", weeks="8 周 · 限 20 人", hours="72h",
         band_low=698000, band_high="¥9,980", prereq="u3 / p1 / p3 结业 + 方向志愿",
         outcomes="方向级 capstone（推理优化 或 平台）",
         tags="进阶,capstone,方向课", difficulty="advanced", published=True,
         line="u 线（大学生）", positioning="在推理优化或算力平台方向完成一个工程级 capstone：有基线、有数据、有取舍、能答辩。限 20 人小班。"),
    dict(sku="p1", slug="p1-inference-specialty", title="vLLM / SGLang 推理优化专题",
         subtitle="在职后端 / 算法 / 转岗 · 4 周专题",
         audience="在职后端 / 算法 / 转岗", weeks="4 周专题", hours="28h",
         band_low=298000, band_high="¥3,980", prereq="Python + Linux + 单卡经验",
         outcomes="吞吐/延迟/成本三维优化报告",
         tags="推理优化,vLLM,SGLang,在职", difficulty="intermediate", published=True,
         line="p 线（在职）", positioning="四周把单卡推理服务的吞吐、延迟、成本三维优化做一遍：KV Cache、量化、批处理、压测与容量核算，产出可量化的优化报告。"),
    dict(sku="p2", slug="p2-inference-system", title="推理优化系统班",
         subtitle="1~3 年经验 · 10 周系统班 · 生产级多卡",
         audience="1~3 年经验", weeks="10 周系统班", hours="80h",
         band_low=698000, band_high="¥8,980", prereq="p1 或 6 个月部署经验",
         outcomes="生产级多卡推理服务 + 容量规划",
         tags="推理优化,多卡,生产级", difficulty="advanced", published=True,
         line="p 线（在职）", positioning="从单卡专题走向生产级：多卡并行策略、服务化、容量规划与故障演练，交付一套可上线的推理服务。"),
    dict(sku="p3", slug="p3-platform-system", title="算力平台与调度系统班",
         subtitle="运维 / 平台 / SRE · 10 周系统班",
         audience="运维 / 平台 / SRE", weeks="10 周系统班", hours="80h",
         band_low=698000, band_high="¥8,980", prereq="Linux + Docker + K8s 基础",
         outcomes="K8s GPU 多租户平台 + 监控告警",
         tags="K8s,算力平台,SRE,调度", difficulty="advanced", published=True,
         line="p 线（在职）", positioning="面向平台与 SRE：GPU Operator、配额与抢占、多租户隔离、RDMA/IB、存储、DCGM 监控告警，交付一套多租户算力平台。"),
    dict(sku="p4", slug="p4-training-rl-infra", title="训练 / RL Infra 训练营",
         subtitle="资深工程 / 研究生 · 12 周 · 限 15 人 · 需技术面试",
         audience="资深工程 / 研究生", weeks="12 周 · 限 15 人", hours="144h",
         band_low=1280000, band_high="¥19,800", prereq="PyTorch 训练 + 多卡概念 + 技术面试",
         outcomes="多卡训练 / RL 编排 capstone",
         tags="训练,RL,分布式,高端", difficulty="advanced", published=True,
         line="p 线（在职）", positioning="高端训练营：Megatron/DeepSpeed/FSDP、3D 并行、NCCL 排障、RL Infra 编排。需通过技术面试，不唯学历；不接受跳级直上。"),
    dict(sku="b1", slug="b1-enterprise", title="企业内训 / 顾问",
         subtitle="团队 / 企业 · 定制 2~6 周 · 按需求调研报价",
         audience="团队 / 企业", weeks="定制 2~6 周", hours="按需",
         band_low=0, band_high="¥3~10 万/期（定制报价）", prereq="需求调研",
         outcomes="定制课程 + 落地方案评审",
         tags="企业内训,定制", difficulty="advanced", published=False,
         line="b 线（企业）", positioning="按集群与业务定制的交付：调研、定制课程、落地方案评审。按人天与交付物报价，不含差旅与算力。"),
]

COMPLIANCE = (
    "\n\n---\n\n> ⚠️ 本课程为**非学历教育**，非职业资格证书课程；效果因人而异；"
    "提供作品集训练、面试讲解与内推机会，**不承诺就业或薪资结果**。"
    "价格为价格带下限，完整价格带与开班计划以报名页为准。"
)


def intro_markdown(c: dict) -> str:
    lines = [
        f"# {c['title']}（{c['sku'].upper()} · {c['line']}）",
        "",
        f"**{c['positioning']}**",
        "",
        "| 项目 | 说明 |",
        "|---|---|",
        f"| 适合人群 | {c['audience']} |",
        f"| 形式 / 周期 | {c['weeks']} |",
        f"| 总学时 | {c['hours']}（不含自由练习） |",
        f"| 价格带 | ¥{c['band_low'] // 100:,} ~ {c['band_high']} |" if c["band_low"] else
        f"| 价格带 | {c['band_high']} |",
        f"| 先修要求 | {c['prereq']} |",
        f"| 核心产出 | {c['outcomes']} |",
        "",
        "## 你将能做什么（可验证）",
        "",
        f"- 结业产出：{c['outcomes']}。",
        "- 作品按「可复现 / 有基线 / 有数据 / 有取舍 / 有表达」五项 rubric 评审。",
        "- 未通过结业者可在下一期免费重读一次（6 个月内使用）。",
        "",
        "## 报名前须知",
        "",
        "- 报名前完成免费[技能测评](/assessment)，避免被分进不合适的班。",
        "- 缺勤不超过总直播次数的 1/3，且需提交结业项目并通过评审。",
        "- 未开课全额退款；开课 7 日内且进度 ≤ 20% 按未消耗课时比例退款（详见购买协议）。",
    ]
    return "\n".join(lines) + COMPLIANCE


def seed_catalog() -> None:
    if settings.environment != "dev":
        raise SystemExit("Seeding is available only in dev")
    Base.metadata.create_all(engine)

    with SessionLocal.begin() as db:
        for c in CATALOG:
            course = db.query(Course).filter(Course.slug == c["slug"]).one_or_none()
            if course is None:
                course = Course(slug=c["slug"], title=c["title"])
                db.add(course)
                db.flush()
                print(f"created: {c['slug']}")
            course.title = c["title"]
            course.subtitle = c["subtitle"]
            course.description = (
                f"【{c['line']} · {c['sku'].upper()}】{c['positioning']}\n\n"
                f"适合人群：{c['audience']}｜周期：{c['weeks']}｜总学时：{c['hours']}h\n"
                f"价格带：¥{c['band_low'] // 100:,} ~ {c['band_high']}\n" if c["band_low"] else
                f"价格带：{c['band_high']}\n"
                f"先修：{c['prereq']}\n"
                f"核心产出：{c['outcomes']}"
            )
            course.price_cents = c["band_low"]
            course.difficulty = c["difficulty"]
            course.tags = c["tags"]
            course.published = c["published"]

            chapter = (
                db.query(Chapter)
                .filter(Chapter.course_id == course.id, Chapter.title == "课程导学")
                .one_or_none()
            )
            if chapter is None:
                chapter = Chapter(course_id=course.id, title="课程导学", sort=1)
                db.add(chapter)
                db.flush()

            lesson_title = "课程介绍与报名须知（免费）"
            lesson = (
                db.query(Lesson)
                .filter(Lesson.chapter_id == chapter.id, Lesson.title == lesson_title)
                .one_or_none()
            )
            body = intro_markdown(c)
            if lesson is None:
                db.add(Lesson(
                    chapter_id=chapter.id, title=lesson_title,
                    content_md=body, is_free_preview=True, sort=1,
                ))
            else:
                lesson.content_md = body
                lesson.is_free_preview = True

    n = db.query(Course).count()
    print(f"catalog seeded: {n} courses total")


if __name__ == "__main__":
    seed_catalog()
