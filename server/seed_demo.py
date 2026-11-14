"""Create a local demo catalog without modifying existing course records."""

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.models import Chapter, Course, Lesson


def seed_demo() -> None:
    if settings.environment != "dev":
        raise SystemExit("Demo seeding is available only in dev")
    Base.metadata.create_all(engine)
    with SessionLocal.begin() as db:
        if db.query(Course).filter(Course.slug == "agent-rag-101").first():
            print("Demo course already exists; existing records preserved.")
            return
        course = Course(
            slug="agent-rag-101", title="Agent & RAG 实战", subtitle="从模型调用到可验证的检索与工具链",
            price_cents=99000, difficulty="intermediate", tags="Agent,RAG,Infra", published=False,
            description="用于验证课程浏览、匿名试听、沙箱购买和学习权限的演示课程。视频素材尚未上传。",
        )
        db.add(course)
        db.flush()
        chapter = Chapter(course_id=course.id, title="第一章：从基础到实践", sort=1)
        db.add(chapter)
        db.flush()
        db.add_all([
            Lesson(chapter_id=chapter.id, title="课程导览（免费试听）", is_free_preview=True,
                   duration_s=300, video_file_id="vod-001", sort=1),
            Lesson(chapter_id=chapter.id, title="模型调用与 Agent 工具链",
                   duration_s=1200, video_file_id="vod-002", sort=2),
            Lesson(chapter_id=chapter.id, title="检索与回答质量评估",
                   duration_s=1500, video_file_id="vod-003", sort=3),
        ])
    print("Demo course seeded (unpublished): sample only, not visible in the public catalog.")


if __name__ == "__main__":
    seed_demo()
