"""Import reviewed text lessons without deleting courses, lessons or learner progress.

Default is a read-only summary. --apply updates course metadata and upserts lessons
by their stable chapter/lesson titles. Existing videos and attachments are retained.
Run from server/ after backing up the database. No table/schema changes are needed.
"""
import argparse
import json
from pathlib import Path

from app.database import Base, SessionLocal, engine
from app.models import Chapter, Course, Lesson

CONTENT = Path(__file__).resolve().parent / "content"


def import_pack(db, pack):
    count = 0
    for spec in pack["courses"]:
        # Enterprise quotes must not become a self-serve zero-price product.
        if spec["sku"] == "b1":
            continue
        course = db.query(Course).filter_by(slug=spec["slug"]).one_or_none()
        if course is None:
            course = Course(slug=spec["slug"], title=spec["title"], price_cents=spec["priceCents"], published=True)
            db.add(course)
            db.flush()
        # Existing price and published state remain operator-controlled.
        course.title = spec["title"]
        course.subtitle = spec["subtitle"]
        course.description = "\n".join([spec["project"], "先修："+spec["prerequisite"], "内容："+spec["delivery"], "访问："+spec["access"]])
        course.tags = ",".join([spec["level"], spec["weeks"], "项目驱动"])
        course.difficulty = {"入门": "beginner", "进阶": "intermediate", "高级": "advanced"}[spec["level"]]
        existing_lessons = db.query(Lesson).join(Chapter,Lesson.chapter_id==Chapter.id).filter(Chapter.course_id==course.id).all()
        by_title = {}
        for item in existing_lessons:
            by_title.setdefault(item.title, []).append(item)
        managed_chapters = set()
        for mi, mod in enumerate(spec["modules"], start=1):
            chapter = db.query(Chapter).filter_by(course_id=course.id, title=mod["title"]).one_or_none()
            if chapter is None:
                chapter = Chapter(course_id=course.id, title=mod["title"], sort=mi)
                db.add(chapter)
                db.flush()
            chapter.sort = mi
            managed_chapters.add(chapter.id)
            for li, uid in enumerate(mod["units"], start=1):
                meta = pack["units"][uid]
                lesson = db.query(Lesson).filter_by(chapter_id=chapter.id, title=meta["title"]).one_or_none()
                if lesson is None:
                    # Reorganization moves existing lessons rather than creating duplicates.
                    # IDs, videos, attachments, entitlements and progress stay intact.
                    matches=by_title.get(meta["title"],[])
                    if len(matches)==1:
                        lesson=matches[0]
                        lesson.chapter_id=chapter.id
                    else:
                        lesson = Lesson(chapter_id=chapter.id, title=meta["title"])
                        db.add(lesson)
                lesson.content_md = (CONTENT / "lessons" / f"{uid}.md").read_text(encoding="utf-8")
                lesson.is_free_preview = meta["free"]
                lesson.sort = li
                # Text reading estimates are separate from actual video durations.
                count += 1
        for old in db.query(Chapter).filter_by(course_id=course.id):
            if old.id not in managed_chapters:
                old.sort=1000+old.id
    return count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    pack = json.loads((CONTENT / "academy.json").read_text(encoding="utf-8"))
    lessons = sum(len(m["units"]) for c in pack["courses"] if c["sku"] != "b1" for m in c["modules"])
    print(f"{len(pack['courses'])} program definitions; {len(pack['units'])} unique units; {lessons} lesson placements")
    if not args.apply:
        print("Preview only. Pass --apply to import into the configured database.")
        return
    Base.metadata.create_all(engine)
    with SessionLocal.begin() as db:
        print(f"Imported {import_pack(db, pack)} lesson placements. Existing IDs, videos, prices and progress retained.")


if __name__ == "__main__":
    main()
