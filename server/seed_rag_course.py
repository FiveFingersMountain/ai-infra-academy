"""Seed the JINBEI AI Infra Academy demo + RAG course from the author's
rag-course directory (docs/*.md chapters -> text lessons with markdown
bodies, code/*.py -> downloadable attachments).

Idempotent: re-running updates chapter/lesson content in place rather
than duplicating. Run from server/ with the venv python:

    .venv/Scripts/python.exe seed_rag_course.py [C:/Users/wanghongxin/rag-course]
"""

import sys
from pathlib import Path

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.models import Chapter, Course, Lesson

DEFAULT_SOURCE = Path(r"C:/Users/wanghongxin/rag-course")

COURSE_SLUG = "rag-production"

# (doc file, code file, is_free_preview, chapter title, lesson title)
CHAPTERS = [
    ("docs/SETUP.md", "", True, "开始之前", "环境准备：20 分钟跑通全部代码"),
    ("docs/SYLLABUS.md", "", True, "开始之前", "学习路线：4 周从入门到作品集"),
    ("docs/01-背景介绍.md", "code/01_minimal_rag.py", True, "第一章 · 概念与骨架", "01 背景介绍：为什么 2026 年的工程师绕不开 RAG"),
    ("docs/02-架构介绍.md", "", True, "第一章 · 概念与骨架", "02 架构介绍：离线索引 + 在线问答两大阶段"),
    ("docs/03-关键技术地图.md", "", True, "第一章 · 概念与骨架", "03 关键技术地图：全景图与选型速查"),
    ("docs/04-深度解读-文档分块.md", "", True, "第二章 · 检索质量三件套", "04 深度解读：文档分块（Contextual Retrieval / Late Chunking）"),
    ("docs/05-深度解读-Embedding与向量检索.md", "code/02_embedding_rag.py", False, "第二章 · 检索质量三件套", "05 深度解读：Embedding 与向量检索"),
    ("docs/06-深度解读-混合检索与重排.md", "code/03_hybrid_rerank.py", False, "第二章 · 检索质量三件套", "06 深度解读：混合检索与重排"),
    ("docs/07-深度解读-Prompt生成与引用.md", "code/04_langchain_rag.py", False, "第三章 · 生成收口与评估体系", "07 深度解读：Prompt 生成与引用"),
    ("docs/08-深度解读-评估与优化.md", "code/05_eval_rag.py", False, "第三章 · 生成收口与评估体系", "08 深度解读：评估与优化（Bad Case 分类树）"),
    ("docs/09-进阶专题.md", "", False, "第四章 · 进阶与结业", "09 进阶专题：GraphRAG / Agentic RAG / 多模态"),
    ("docs/10-练习题与答案.md", "", False, "第四章 · 进阶与结业", "10 练习题与答案（每章 3 题）"),
    ("docs/11-延伸学习地图.md", "", False, "第四章 · 进阶与结业", "11 延伸学习地图：课程 / 频道 / 论文"),
]


def seed_rag_course(source: Path) -> None:
    if settings.environment != "dev":
        raise SystemExit("Seeding is available only in dev")
    # point MATERIALS_ROOT at the source dir so /learning/materials can serve
    # the code samples; persist to server/.env if not already set
    if not settings.materials_root:
        env_path = Path(__file__).parent / ".env"
        lines = env_path.read_text(encoding="utf-8").splitlines() if env_path.exists() else []
        if not any(line.startswith("MATERIALS_ROOT=") for line in lines):
            lines.append(f"MATERIALS_ROOT={source.as_posix()}")
            env_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
            print(f"wrote MATERIALS_ROOT={source.as_posix()} to {env_path.name}")
        settings.materials_root = source.as_posix()
    Base.metadata.create_all(engine)

    with SessionLocal.begin() as db:
        course = db.query(Course).filter(Course.slug == COURSE_SLUG).one_or_none()
        if course is None:
            course = Course(
                slug=COURSE_SLUG,
                title="RAG 从入门到生产",
                subtitle="自己动手搭建企业级知识库问答系统，4 周做出可写进简历的项目",
                description=(
                    "不讲纸上谈兵：10 分钟跑通第一个 RAG，4 周做出带评估报告的企业知识库问答系统。"
                    "11 章图文 + 5 个可运行实战项目（离线原型 → 向量检索 → 混合检索+重排 → LangChain → 评估），"
                    "中文文档、中文模型开箱即用；零成本路线（第 1~3 章 + 评估）纯本地运行无需 API Key。"
                    "内容校准自 Anthropic Contextual Retrieval、Stanford CS329Z、Jina Late Chunking 等一线资料。"
                ),
                price_cents=69000,
                difficulty="intermediate",
                tags="RAG,LLM,检索,LangChain,评估",
                published=True,
            )
            db.add(course)
            db.flush()
            print(f"created course: {course.slug}")
        else:
            # keep marketing copy in sync on re-seed
            course.title = "RAG 从入门到生产"
            course.subtitle = "自己动手搭建企业级知识库问答系统，4 周做出可写进简历的项目"
            course.description = (
                "不讲纸上谈兵：10 分钟跑通第一个 RAG，4 周做出带评估报告的企业知识库问答系统。"
                "11 章图文 + 5 个可运行实战项目（离线原型 → 向量检索 → 混合检索+重排 → LangChain → 评估），"
                "中文文档、中文模型开箱即用；零成本路线（第 1~3 章 + 评估）纯本地运行无需 API Key。"
                "内容校准自 Anthropic Contextual Retrieval、Stanford CS329Z、Jina Late Chunking 等一线资料。"
            )
            course.price_cents = 69000

        chapters_by_title: dict[str, Chapter] = {}
        for ch in db.query(Chapter).filter(Chapter.course_id == course.id).order_by(Chapter.sort):
            chapters_by_title[ch.title] = ch

        for idx, (doc, code, preview, ch_title, lesson_title) in enumerate(CHAPTERS, start=1):
            chapter = chapters_by_title.get(ch_title)
            if chapter is None:
                chapter = Chapter(
                    course_id=course.id,
                    title=ch_title,
                    sort=len(chapters_by_title) + 1,
                )
                db.add(chapter)
                db.flush()
                chapters_by_title[ch_title] = chapter

            md_path = source / doc
            body = md_path.read_text(encoding="utf-8") if md_path.exists() else (
                f"# {lesson_title}\n\n（素材缺失：{doc} 不存在，请检查 seed 脚本 SOURCE 路径。）"
            )
            # course markdown uses relative links to sibling docs; in-site they
            # would 404. strip the "配套视频/阅读时间" callouts pointing outward
            # is NOT done — content is rendered as-is to stay faithful.

            lesson = (
                db.query(Lesson)
                .filter(Lesson.chapter_id == chapter.id, Lesson.title == lesson_title)
                .one_or_none()
            )
            if lesson is None:
                lesson = Lesson(
                    chapter_id=chapter.id,
                    title=lesson_title,
                    content_md=body,
                    sort=idx,
                    is_free_preview=preview,
                    duration_s=0,
                    doc_url=code,
                )
                db.add(lesson)
            else:
                lesson.content_md = body
                lesson.doc_url = code
                lesson.is_free_preview = preview

    print(f"RAG course seeded from {source}: {len(CHAPTERS)} lessons")


if __name__ == "__main__":
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE
    if not src.is_dir():
        raise SystemExit(f"source dir not found: {src}")
    seed_rag_course(src)
