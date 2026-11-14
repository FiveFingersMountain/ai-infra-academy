"""Assemble the WorkBuddy free course: inject lesson bodies into
web/content/workbuddy.json, keep provenance copies under courses/workbuddy/,
and build the downloadable kit zip under web/public/downloads/.

Run from the repository root with server venv python.
"""
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STAGING = Path(r"C:\Users\wanghongxin\AppData\Local\Temp\opencode")
Q = STAGING / "wb-qwen"
D = STAGING / "wb-doubao"
X = STAGING / "wb-extra"

JSON = ROOT / "web" / "content" / "workbuddy.json"
LESSONS = ROOT / "courses" / "workbuddy" / "lessons"
ZIP = ROOT / "web" / "public" / "downloads" / "workbuddy-3day-kit.zip"

BODIES = {
    "wb-overview": Q / "01-overview.md",
    "wb-day1-up": Q / "02-day1-up.md",
    "wb-day1-first": Q / "02-day1-first.md",
    "wb-day2-docs": Q / "02-day2-docs.md",
    "wb-day2-sheets": Q / "02-day2-sheets.md",
    "wb-day3-flow": Q / "02-day3-flow.md",
    "wb-day3-quality": Q / "02-day3-quality.md",
    "wb-review": Q / "04-review.md",
    "wb-quickref": X / "quickref.md",
}

MERGE_BODIES = {
    "wb-scenarios": [Q / "03-scenarios-index.md", D / "scenarios.md"],
    "wb-templates": [D / "templates-docs.md", D / "templates-sheets.md", D / "templates-deck.md"],
    "wb-playbook": [D / "playbook.md"],
}


def read(path: Path) -> str:
    if not path.is_file():
        raise SystemExit(f"missing staged content: {path}")
    return path.read_text(encoding="utf-8")


def main() -> None:
    pack = json.loads(JSON.read_text(encoding="utf-8"))
    units = pack["units"]

    for uid, path in BODIES.items():
        units[uid]["body"] = read(path)

    for uid, paths in MERGE_BODIES.items():
        parts = [read(p) for p in paths]
        units[uid]["body"] = "\n\n---\n\n".join(parts)

    # Provenance copies in the repo (single file per lesson).
    LESSONS.mkdir(parents=True, exist_ok=True)
    for uid, u in units.items():
        (LESSONS / f"{uid}.md").write_text(u["body"], encoding="utf-8")

    # Downloadable kit zip.
    readme = (
        f"# {pack['title']} · 免费讲义包\n\n"
        f"> {pack['subtitle']}\n\n"
        + "## 三天路线\n\n"
        + "\n".join(
            f"- **Day {d['day']} · {d['theme']}**：{d['goal']}（当天带走：{d['deliverable']}）"
            for d in pack["days"]
        )
        + "\n\n## 文件说明\n\n"
        + "| 文件 | 内容 |\n|---|---|\n"
        + "| day1-day3.md | 12 节完整讲义（合并版） |\n"
        + "| scenarios.md | 12 个办公场景实战卡 |\n"
        + "| templates.md | 文档 / 表格 / PPT / 话术模板 |\n"
        + "| playbook.md | 指令话术与修正对照 |\n"
        + "| checklist.md | 三件套验收清单 |\n\n"
        + f"{pack['disclaimer']}\n"
    )
    full_lessons = "\n\n---\n\n".join(units[uid]["body"] for uid in units)

    ZIP.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED) as z:
        for name, text in [
            ("README.md", readme),
            ("day1-day3.md", full_lessons),
            ("scenarios.md", units["wb-scenarios"]["body"]),
            ("templates.md", units["wb-templates"]["body"]),
            ("playbook.md", units["wb-playbook"]["body"]),
            ("checklist.md", read(X / "checklist.md")),
        ]:
            z.writestr(name, text)

    size_bytes = ZIP.stat().st_size
    if size_bytes < 1024 * 1024:
        size_label = f"约 {max(1, round(size_bytes / 1024))} KB"
    else:
        size_label = f"约 {round(size_bytes / 1024 / 1024, 1)} MB"
    pack["download"]["sizeMB"] = size_label
    pack["download"]["zip"] = "/downloads/workbuddy-3day-kit.zip"

    JSON.write_text(json.dumps(pack, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"Injected {len(units)} lesson bodies.")
    print(f"Provenance: {LESSONS}")
    print(f"Kit zip: {ZIP} ({size_label})")
    print("Units:", ", ".join(units))


if __name__ == "__main__":
    main()
