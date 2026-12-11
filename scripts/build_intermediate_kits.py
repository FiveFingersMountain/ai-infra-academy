"""Compile the five applied courses, chapter guides and downloadable kits."""

import argparse
import csv
import io
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "courses" / "workbuddy" / "lessons" / "intermediate"
WEB = ROOT / "web"
TRACKS = {
    "analytics": ("#146966", "#e9f5f1"),
    "automation": ("#245c83", "#ecf3f9"),
    "ppt": ("#9a502a", "#fbf0e7"),
    "writing": ("#54498b", "#f1eff9"),
    "agents": ("#416a42", "#edf5ea"),
}
TIME_BLOCKS = [(10, 15, 10, 5), (10, 15, 20, 5)] + [(10, 15, 15, 5)] * 6 + [
    (10, 10, 15, 5), (10, 10, 45, 15),
]
DIMENSIONS = ["定义任务", "应用方法", "质量核验", "成果可用", "风险与移交"]
DOCS_ROOT = "https://www.workbuddy.cn/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description"
REFERENCES = {
    "au-schedule": ("WorkBuddy 定时任务", f"{DOCS_ROOT}/Automation-Guide"),
    "au-connectors": ("WorkBuddy Enterprise 连接器说明", "https://cloud.tencent.com/document/product/1831/134525"),
    "au-skill": ("WorkBuddy 技能说明", f"{DOCS_ROOT}/Skills-Market"),
    "ag-concept": ("WorkBuddy Enterprise 企业智能体", "https://cloud.tencent.com/document/product/1831/140409"),
    "ag-knowledge": ("WorkBuddy 资料库说明", f"{DOCS_ROOT}/Library"),
    "ag-wechat": ("WorkBuddy 企微助理接入指南", "https://www.workbuddy.cn/docs/workbuddy/Wecom-Guide"),
}
KIT_FILES = [
    ("README.md", "课程地图、环境与开始方式"),
    ("learner-workbook.md", "10 章讲义、练习单与参考解析"),
    ("facilitator-run-sheet.md", "逐日讲师安排与课堂检查点"),
    ("assessment-rubric.md", "毕业项目评分、质量门槛与复核记录"),
    ("templates/", "逐章提示词、练习记录与项目提交单"),
    ("samples/", "虚构业务材料与留出测试"),
    ("visual-guides/", "10 张章节一页导学图"),
]
FONT_REGULAR = os.getenv("ACADEMY_GUIDE_FONT", "C:/Windows/Fonts/msyh.ttc")
FONT_BOLD = os.getenv("ACADEMY_GUIDE_FONT_BOLD", "C:/Windows/Fonts/msyhbd.ttc")


def markdown_list(items):
    return "\n".join(f"- {item}" for item in items)


def prompt(course, lesson):
    steps = "\n".join(f"{i}. {step['detail']}" for i, step in enumerate(lesson["steps"], 1))
    return (
        f"你在协助完成「{course['project']}」的练习。\n"
        f"本次目标：{lesson['objective']}\n"
        "输入：以下贴入的是虚构样例或获准使用的材料。\n"
        "{{本章样例、关联项目材料与前序产物}}\n\n"
        f"按下列顺序协助处理：\n{steps}\n\n"
        f"输出：{lesson['deliverable']}。\n"
        f"验收要求：{lesson['check']}\n"
        "逐项列出来源、待确认事项和检查方式。遇到缺项先标记，保留原始材料。"
        "只生成可编辑草稿和核对记录，所有发送、权限变化和实际发布交人工处理。"
    )


def lesson_markdown(course, lesson):
    number = lesson["number"]
    steps = "\n\n".join(f"### {i}. {step['title']}\n\n{step['detail']}"
                        for i, step in enumerate(lesson["steps"], 1))
    refs = lesson.get("referenceLink")
    reference = f"\n\n[参考：{refs['label']}]({refs['href']})" if refs else ""
    return f"""# 第 {number:02d} 章｜{lesson['title']}

第 {lesson['day']} 天 · {lesson['minutes']} 分钟 ｜ {course['project']}

{lesson['objective']}

**主样例** `samples/{lesson['sample']}`。同时使用同一项目的前序产物；参见课程地图。

## 三步实践

{steps}

{reference.strip()}

## 可复制指令

```text
{lesson['prompt']}
```

## 独立挑战（{lesson['blocks'][2]} 分钟）

{lesson['challenge']}

## 交付与核验

- 交付：{lesson['deliverable']}
- 通过条件：{lesson['check']}
- 退回示例：{lesson['fail']}

## 练习记录

- 输入版本与来源：________
- 实际产物与位置：________
- 核验步骤、证据和差异：________
- 修订与交接：________

## 自查参考

先保存自己的结果，再查阅参考：{lesson['reference']}
"""


def wrap_text(draw, value, font, max_width):
    lines, line = [], ""
    for char in value:
        candidate = line + char
        if draw.textlength(candidate, font=font) > max_width:
            lines.append(line.rstrip())
            line = char.lstrip()
        else:
            line = candidate
    return lines + [line]


def draw_guide(course, lesson, target, colors):
    ink, muted, border = "#182f3c", "#405764", "#d6e3e6"
    accent, pale = colors
    image = Image.new("RGB", (1440, 810), "#f7f8f5")
    draw = ImageDraw.Draw(image)

    def text(position, value, size, *, width, height, fill=ink, bold=False):
        font = ImageFont.truetype(FONT_BOLD if bold else FONT_REGULAR, size)
        lines = wrap_text(draw, value, font, width)
        advance = round(size * 1.42)
        if len(lines) * advance > height:
            raise ValueError(f"Guide text does not fit: {lesson['id']} / {value}")
        x, y = position
        for line in lines:
            draw.text((x, y), line, font=font, fill=fill, anchor="lt")
            y += advance

    draw.rectangle((0, 0, 1440, 12), fill=accent)
    text((60, 47), f"{course['title']}　·　第 {lesson['number']:02d} 章", 25, width=1100,
         height=38, fill=accent, bold=True)
    text((60, 99), lesson["title"], 52, width=1320, height=75, bold=True)
    text((62, 186), lesson["objective"], 28, width=1300, height=42, fill=muted)
    draw.rounded_rectangle((60, 261, 495, 687), radius=24, fill=pale)
    text((91, 292), "本章交付", 24, width=370, height=40, fill=accent, bold=True)
    text((91, 337), lesson["deliverable"], 33, width=370, height=100, bold=True)
    draw.line((91, 454, 463, 454), fill=border, width=2)
    text((91, 478), "通过条件", 24, width=370, height=38, fill=accent, bold=True)
    text((91, 525), lesson["check"], 25, width=370, height=150, fill=muted)
    for number, step in enumerate(lesson["steps"], 1):
        top = 261 + (number - 1) * 147
        draw.rounded_rectangle((521, top, 1380, top + 132), radius=22, fill="#ffffff", outline=border, width=2)
        draw.rounded_rectangle((546, top + 20, 606, top + 79), radius=15, fill=accent)
        text((559, top + 35), f"{number:02d}", 25, width=42, height=42, fill="#ffffff", bold=True)
        text((633, top + 18), step["title"], 29, width=710, height=44, bold=True)
        text((633, top + 64), step["detail"], 23, width=708, height=67, fill=muted)
    draw.line((60, 730, 1380, 730), fill=border, width=2)
    text((62, 752), f"贯穿项目  /  {course['project']}", 22, width=1050, height=38, fill=muted)
    text((1185, 752), f"{lesson['minutes']} 分钟训练", 22, width=195, height=38, fill=accent, bold=True)
    image.save(target, quality=89, method=6)


def validate_source(source):
    lessons = source["lessons"]
    if len(lessons) != 10 or len({lesson["id"] for lesson in lessons}) != 10 or len(source["days"]) != 5:
        raise ValueError("Each course must have 10 unique lessons over five days.")
    if len(source["rubric"]) != len(DIMENSIONS):
        raise ValueError("Each course must specify all five assessment dimensions.")
    for lesson in lessons:
        if len(lesson["steps"]) != 3 or lesson["sample"] not in source["samples"] or not lesson["challenge"].strip():
            raise ValueError(f"Missing practice steps or sample in {lesson['id']}")
    for name, sample in source["samples"].items():
        if Path(name).name != name or not sample.strip():
            raise ValueError(f"Invalid sample: {name}")
        if name.endswith(".csv"):
            rows = list(csv.reader(io.StringIO(sample)))
            if len(rows) < 2 or any(len(row) != len(rows[0]) for row in rows):
                raise ValueError(f"Inconsistent CSV columns: {name}")


def make_course(key):
    folder = SOURCE / key
    source = json.loads((folder / "course.json").read_text(encoding="utf-8"))
    validate_source(source)
    samples = source.pop("samples")
    lessons = source.pop("lessons")
    themes = source.pop("days")
    course = {
        **source,
        "key": key,
        "slug": f"workbuddy-{key}",
        "archive": f"/downloads/wb-{key}-kit.zip",
        "files": [{"name": name, "description": description} for name, description in KIT_FILES],
    }
    for i, (lesson, blocks) in enumerate(zip(lessons, TIME_BLOCKS, strict=True), 1):
        lesson.update(number=i, day=(i + 1) // 2, minutes=sum(blocks), blocks=blocks,
                      image=f"/images/intermediate-chapters/{key}/{lesson['id']}.webp",
                      route=f"/{course['slug']}/lessons/{lesson['id']}")
        lesson["prompt"] = prompt(course, lesson)
        if lesson["id"] in REFERENCES:
            label, href = REFERENCES[lesson["id"]]
            lesson["referenceLink"] = {"label": label, "href": href}
    course["lessons"] = lessons
    course["days"] = [
        {"number": i, "theme": theme, "deliverable": deliverable,
         "minutes": sum(lesson["minutes"] for lesson in lessons if lesson["day"] == i)}
        for i, (theme, deliverable) in enumerate(themes, 1)
    ]
    course["minutes"] = sum(day["minutes"] for day in course["days"])
    course["assessment"] = [{"dimension": dimension, "criterion": criterion}
                            for dimension, criterion in zip(DIMENSIONS, source["rubric"], strict=True)]
    del course["rubric"]
    course["samples"] = samples
    return course


def run_sheet(course):
    sections = []
    for day in course["days"]:
        lessons = [lesson for lesson in course["lessons"] if lesson["day"] == day["number"]]
        sections.append(f"## 第 {day['number']} 天｜{day['theme']}（{day['minutes']} 分钟）\n\n"
                        f"当天收齐：{day['deliverable']}。\n\n"
                        "| 章节 | 讲解 | 示范跟练 | 独立练习 | 核验复盘 | 课堂验收 |\n"
                        "| --- | ---: | ---: | ---: | ---: | --- |")
        for lesson in lessons:
            timings = " | ".join(str(n) for n in lesson["blocks"])
            sections[-1] += f"\n| {lesson['title']} | {timings} | {lesson['check']} |"
    plan = "\n\n".join(sections)
    return f"""# 讲师运行手册｜{course['title']}

{course['starter']}

训练共 {course['minutes']} 分钟。表中单位为分钟，休息时间另计。开始前发放样例包，用第一章任务卡快速前测。每章先按三步法演示，随后让学员独立提交表中产物并核对；参考解析在学员交付后用于复盘。

{plan}

## 最终验收

以第 10 章作为独立项目，讲师保留自测与项目两套记录。按 assessment-rubric.md 评分，同伴抽查至少一条关键证据。新开班先确认环境、权限、班期安排及拟使用的真实资料。
"""


def assessment(course):
    rows = "\n".join(f"| {item['dimension']} | {item['criterion']} | ___ / 4 |"
                     for item in course["assessment"])
    return f"""# 项目验收｜{course['project']}

提交物：{course['outcome']}。

| 维度 | 4 分要求 | 得分 |
| --- | --- | ---: |
{rows}

每项 0–4 分。0 缺失，1 有初稿且主要要求缺失，2 基本满足且提供可查证据，3 满足主要要求且仅有小项需要修改，4 满足整项要求并可独立复验。

**通过线** 16/20，且质量核验、风险与移交各至少 2/4。关键数字错误、事实与审批状态错误、越权或未授权发布需要修正并重新核验。

- 学员、评审人、版本与日期：________
- 核验的源材料与证据位置：________
- 待修改项及责任人：________
- 复测结果：□ 通过　□ 修改后复评
"""


def package_course(course, work):
    key = course["key"]
    archive = work / f"wb-{key}-kit.zip"
    contents = []
    samples = course["samples"]
    worksheet = (
        "# 项目提交与交接\n\n"
        f"- 项目：{course['project']}\n- 最终交付：{course['outcome']}\n"
        "- 任务、范围、使用对象：________\n- 产物版本与打开方式：________\n"
        "- 来源、复算或评测证据：________\n- 负责人、需审批事项与接手步骤：________\n"
        "- 未决问题、回归或更新安排：________\n"
    )
    map_lessons = [{field: lesson[field] for field in ("id", "number", "title", "day", "minutes", "route", "sample", "deliverable")}
                   for lesson in course["lessons"]]
    map_data = {**{field: course[field] for field in ("title", "project", "days", "minutes")}, "lessons": map_lessons}
    day_map = markdown_list(f"第 {day['number']} 天｜{day['theme']}（{day['minutes']} 分钟）· {day['deliverable']}"
                            for day in course["days"])
    file_list = markdown_list(f"`{item['name']}` · {item['description']}" for item in course["files"] if item["name"] != "README.md")
    offline_lab = ("\n离线模拟：在解压目录运行 `python samples/simulate.py`。脚本只打印决策，"
                   "可按 S01–S04 对照练习，不调用外部服务。\n" if key == "automation" else "")
    readme = f"""# {course['title']}｜五天实战工具包

**贯穿项目** {course['project']}。{course['goal']}

**先修** {course['prerequisite']}

**环境** {course['starter']}

{course['boundary']}
{offline_lab}
## 五天路线

{day_map}

## 练习前准备

先阅读项目简报或首章指定材料。按手册依次完成 10 章，将前序交付用作后续输入。保留原始样例，另存练习副本。提交后再打开参考解析，与另一人交叉核验。CSV 使用 UTF-8 BOM，导入表格时按 UTF-8 读取。

## 文件

{file_list}
- `course-map.json` · 对应章节、时长与页面路由。

所有案例、人员角色和数值均为虚构，仅供演练。
"""
    with ZipFile(archive, "w", compression=ZIP_DEFLATED) as zipped:
        zipped.writestr("README.md", readme)
        zipped.writestr("course-map.json", json.dumps(map_data, ensure_ascii=False, indent=2) + "\n")
        zipped.writestr("assessment-rubric.md", assessment(course))
        zipped.writestr("facilitator-run-sheet.md", run_sheet(course))
        zipped.writestr("templates/project-submission.md", worksheet)
        for name, sample in samples.items():
            zipped.writestr(f"samples/{name}", sample.encode("utf-8-sig" if name.endswith(".csv") else "utf-8"))
        if key == "automation":
            zipped.write(SOURCE / key / "simulate.py", "samples/simulate.py")
        for lesson in course["lessons"]:
            guide = work / Path(lesson["image"]).name
            draw_guide(course, lesson, guide, TRACKS[key])
            zipped.write(guide, f"visual-guides/{guide.name}")
            lesson_text = lesson_markdown(course, lesson)
            contents.append(lesson_text)
            template = lesson_text.split("## 自查参考", 1)[0]
            zipped.writestr(f"templates/{lesson['id']}.md", template)
        zipped.writestr("learner-workbook.md", "\n\n---\n\n".join(contents))
    return archive, contents


def replace_file(path, data):
    if not path.exists() or path.read_bytes() != data:
        path.parent.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=path.parent) as scratch:
            staged = Path(scratch) / path.name
            staged.write_bytes(data)
            staged.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("course", nargs="?", choices=TRACKS, help="Build one course instead of all five.")
    args = parser.parse_args()
    keys = [args.course] if args.course else TRACKS
    with TemporaryDirectory(dir=WEB) as scratch:
        work = Path(scratch)
        courses = [make_course(key) for key in keys]
        packages = [package_course(course, work) for course in courses]
        for course, (archive, contents) in zip(courses, packages, strict=True):
            key = course["key"]
            for lesson, body in zip(course["lessons"], contents, strict=True):
                target = WEB / "public" / lesson["image"].lstrip("/")
                replace_file(target, (work / target.name).read_bytes())
                # Keep the existing source-reading paths usable alongside the canonical course data.
                generated = "<!-- 由 course.json 生成，请编辑 course.json 后重建。 -->\n\n"
                replace_file(SOURCE / key / f"{lesson['id']}.md", (generated + body).encode("utf-8"))
            replace_file(WEB / "public" / course["archive"].lstrip("/"), archive.read_bytes())
            data = json.dumps(course, ensure_ascii=False, indent=2) + "\n"
            replace_file(WEB / "content" / f"wb-{key}.json", data.encode("utf-8"))
            print(f"{course['slug']}: {len(course['lessons'])} lessons, {course['minutes']} minutes, {archive.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
