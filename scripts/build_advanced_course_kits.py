"""Build engineering diagrams and offline learning packs for higher-level courses."""

import html
import json
import re
import unicodedata
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
TRACKS = ("p2", "p3", "p4", "u4", "b1", "rag", "p1", "u3")
COLORS = {
    "p2": "#C00000",
    "p3": "#176B87",
    "p4": "#68479A",
    "u4": "#3D6577",
    "b1": "#A44C29",
    "rag": "#287A68",
    "p1": "#C00000",
    "u3": "#176B87",
}


def source_data():
    programs = json.loads((WEB / "content/academy.json").read_text(encoding="utf-8-sig"))
    catalog = json.loads((ROOT / "courses/standard/catalog.json").read_text(encoding="utf-8-sig"))
    steps = json.loads((ROOT / "courses/standard/steps.json").read_text(encoding="utf-8-sig"))
    units = json.loads((WEB / "content/academy.json").read_text(encoding="utf-8-sig"))["units"]
    result = []
    for sku in TRACKS:
        program = next(item for item in programs["courses"] if item["sku"] == sku)
        spec = next(item for item in catalog["courses"] if item["sku"] == sku)
        authored = steps[sku]
        for index, step in enumerate(authored, 1):
            unit = units.get(f"revised-{sku}-step-{index:02d}")
            step["title"] = unit["title"] if unit else step["task"]
        result.append((program, spec, authored))
    return result


def diagram_svg(course, step, index, accent):
    flow = step["flow"]
    width = 1500
    top = 238
    gap = 21
    box_width = (width - 140 - (len(flow) - 1) * gap) // len(flow)
    x0 = 70
    flow_end = x0 + len(flow) * box_width + (len(flow) - 1) * gap

    def escaped(text):
        return html.escape(str(text), quote=True)

    boxes = []
    edges = []
    for idx, label in enumerate(flow):
        x = x0 + idx * (box_width + gap)
        boxes.append(
            f'<rect x="{x}" y="{top}" width="{box_width}" height="116" rx="8" fill="#FFFFFF" stroke="#AAB8CA" stroke-width="2"/>'
            f'<text x="{x + 18}" y="{top + 34}" class="small" fill="{accent}">{idx + 1:02d}</text>'
        )
        if idx < len(flow) - 1:
            edges.append(
                f'<path d="M {x + box_width} {top + 58} H {x + box_width + gap - 6}" stroke="#56636D" stroke-width="2" marker-end="url(#arrow)"/>'
            )
    side_x = max(flow_end + 34, 1120)
    side_x = min(side_x, 1120)
    evidence = escaped(step["evidence"])
    title_width_units = sum(
        1.0 if unicodedata.east_asian_width(char) in {"F", "W"}
        else 0.62 if char.isalnum()
        else 0.42 if char.isspace()
        else 0.55
        for char in step["title"]
    )
    title_font_size = min(39, 1350 / max(title_width_units, 1))

    def wrapped_lines(value, max_chars, x, y, css_class):
        chunks = [value[index:index + max_chars] for index in range(0, len(value), max_chars)]
        return "".join(
            f'<tspan x="{x}" dy="{0 if index == 0 else 34}">{escaped(chunk)}</tspan>'
            for index, chunk in enumerate(chunks)
        )

    node_labels = []
    for idx, label in enumerate(flow):
        x = x0 + idx * (box_width + gap)
        node_labels.append(f'<text x="{x + box_width // 2}" y="{top + 83}" text-anchor="middle" class="node">{wrapped_lines(label, 10, x + box_width // 2, 0, "node")}</text>')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="844" viewBox="0 0 {width} 844" role="img" aria-labelledby="title desc">
<title id="title">{escaped(course["title"])}｜{escaped(step["title"])}</title>
<desc id="desc">{escaped(" → ".join(flow))}。本节提交：{evidence}</desc>
<defs><marker id="arrow" markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto"><path d="M0 0L9 3.5L0 7" fill="none" stroke="#56636D" stroke-width="1.2"/></marker></defs>
<rect width="1500" height="844" fill="#FFFFFF"/>
<text x="54" y="44" class="small" fill="{accent}">{escaped(course["title"])} · 课程机制图</text>
<text x="54" y="104" class="title" style="font-size:{title_font_size:.1f}px">{escaped(step["title"])}</text>
<text x="56" y="150" class="body">{wrapped_lines(step["clarification"], 58, 56, 0, "body")}</text>
<text x="58" y="216" class="label">主流程 · 按编号顺序检查输入、处理和产物</text>
{"".join(edges)}
{"".join(boxes)}
{"".join(node_labels)}
<rect x="70" y="398" width="1360" height="2" fill="#DCE3EA"/>
<text x="74" y="444" class="label">本节要解决的问题</text>
<text x="74" y="484" class="body">{wrapped_lines(step['assignment'], 54, 74, 0, "body")}</text>
<rect x="70" y="548" width="660" height="170" rx="5" fill="#F7F8FA" stroke="#DCE3EA"/>
<text x="92" y="584" class="small" fill="{accent}">判断原则</text>
<text x="92" y="628" class="body">{wrapped_lines(step['answer'], 25, 92, 0, "body")}</text>
<rect x="750" y="548" width="680" height="170" rx="5" fill="#F7F8FA" stroke="#DCE3EA"/>
<text x="772" y="584" class="small" fill="{accent}">迁移与边界</text>
<text x="772" y="628" class="body">{wrapped_lines(step['transfer'], 26, 772, 0, "body")}</text>
<rect x="70" y="746" width="1360" height="64" rx="5" fill="#F1F1F1"/>
<text x="90" y="786" class="small" fill="{accent}">提交证据</text>
<text x="225" y="787" class="body">{evidence}</text>
<style>.title{{font:700 39px 'Microsoft YaHei','Noto Sans CJK SC',sans-serif;fill:#C00000}}.body{{font:23px 'Microsoft YaHei','Noto Sans CJK SC',sans-serif;fill:#111111}}.node{{font:600 19px 'Microsoft YaHei','Noto Sans CJK SC',sans-serif;fill:#172B3A}}.small{{font:600 18px 'Microsoft YaHei','Noto Sans CJK SC',sans-serif}}.label{{font:700 20px 'Microsoft YaHei','Noto Sans CJK SC',sans-serif;fill:#111111}}</style>
</svg>
'''


def lesson_text(course, step, index):
    flow = "\n".join(f"{i}. **{node}**" for i, node in enumerate(step["flow"], 1))
    return f"""# 第 {index:02d} 章 · {step['title']}

**工程场景** {course['scenario']}

**目标** {step['assignment']}

## 机制与适用条件

{step['clarification']}

## 操作流程

{flow}

## 独立练习

先预测结果，再运行资料包里的对应任务，核对原始字段。写下一个失败现象和能够推翻当前解释的证据。

## 交付及通过条件

{step['evidence']}

参考结果：{step['answer']}

迁移要求：{step['transfer']}
"""


def pack_contents(program, spec, steps, scratch):
    course = {**program, **spec}
    base = WEB / "public/labs/standard" / f"{program['slug']}.zip"
    files = {}
    if base.exists():
        with ZipFile(base) as zipped:
            files.update({name: zipped.read(name) for name in zipped.namelist() if not name.endswith("/")})
    lessons = []
    book_steps = [
        {"task": "overview", "title": "课程总览与最终交付", "flow": spec["flow"],
         "clarification": spec["scenario"], "assignment": program["project"],
         "answer": spec["principle"], "evidence": spec["delivery"], "transfer": program["prerequisite"]}
    ] + steps + [
        {"task": "review", "title": "毕业项目与复盘验收", "flow": spec["flow"],
         "clarification": spec["truth"], "assignment": program["project"],
         "answer": spec["principle"], "evidence": spec["delivery"], "transfer": program["prerequisite"]}
    ]
    for index, step in enumerate(book_steps, 1):
        uid = f"revised-{program['sku']}-{'overview' if index == 1 else 'review' if index == len(book_steps) else f'step-{index - 1:02d}'}"
        key = uid
        step["uid"] = uid
        svg_path = scratch / f"{key}.svg"
        svg_path.write_text(diagram_svg(program, step, index, COLORS[program["sku"]]), encoding="utf-8")
        body = lesson_text(course, step, index)
        lessons.append(body)
        files[f"advanced-learning/visual-guides/{key}.svg"] = svg_path.read_bytes()
        files[f"advanced-learning/lessons/{key}.md"] = body.encode("utf-8")
        files[f"advanced-learning/templates/{uid}.md"] = (
            f"# {step['title']} · 练习模板\n\n目标与假设：________\n\n"
            f"输入、版本与环境：________\n\n流程记录：{' → '.join(step['flow'])}\n\n"
            "原始证据与失败：________\n\n反证与迁移：________\n\n"
            f"验收目标：{step['evidence']}\n"
        ).encode("utf-8")
        step["diagram"] = f"/images/advanced-courses/{program['sku']}/{uid}.svg"
    timetable = " → ".join(step["title"] for step in steps)
    workbook = "\n\n---\n\n".join(lessons)
    facilitator = f"""# 讲师运行手册 · {program['title']}

课程计划：{program['weeks']}，{program.get('hours','以班期约定为准')}。按现有课程周期逐项组织，阅读时间与设备实测时间分开安排。

1. 先核对先修：{program['prerequisite']}
2. 按主线带练：{timetable}
3. 每项先让学员预测，再运行教学验证，最后保留失败与反证。
4. GPU、集群、RL 等未在当前环境执行的项目记录为待验证，不能用 CPU 结果替代。
5. 用项目量表复核课程终稿，并按实际班期调整讲授和实验时间。
"""
    kit_readme = f"""# {program['title']} · 高级工程课程工具包

课程主线：{spec['scenario']}

先修：{program['prerequisite']}

课程最终成果：{program['project']}

工程事实边界：{spec['truth']}

## 资料

- advanced-learning/learner-workbook.md · 章节练习汇编。
- advanced-learning/facilitator-run-sheet.md · 讲师手册。
- advanced-learning/assessment-rubric.md · 毕业项目验收表。
- advanced-learning/visual-guides/ · 每个主线任务的机制图。
- advanced-learning/templates/ · 每章实验记录模板。
- 课程现有标准课包和原始代码文件均保留于本压缩包根目录。
"""
    rubric = f"""# 毕业项目验收 · {program['title']}

提交目标：{program['project']}

| 维度 | 通过条件 | 得分 |
| --- | --- | ---: |
| 系统与问题建模 | 目标、输入、先修及适用边界明确 | /20 |
| 机制与口径 | 能解释关键组件、指标定义与因果约束 | /20 |
| 实践与对照 | 输入、命令、环境、变量控制及失败记录完整 | /25 |
| 决策与反证 | 解释收益、代价、替代假设和不支持的结论 | /20 |
| 复现与表达 | 他人可复查原始证据并复现实验步骤 | /15 |

建议自检线 80/100。虚构数据来源、删除失败记录、把未知设备结果写成通过，须修改后复核。

- 学员 / 评审人 / 日期：________
- 环境、版本、命令与哈希：________
- 关键原始证据与失败记录：________
- 未验证项与重测条件：________
"""
    files["advanced-learning/README.md"] = kit_readme.encode("utf-8")
    files["advanced-learning/learner-workbook.md"] = workbook.encode("utf-8")
    files["advanced-learning/facilitator-run-sheet.md"] = facilitator.encode("utf-8")
    files["advanced-learning/assessment-rubric.md"] = rubric.encode("utf-8")
    files["advanced-learning/course-map.json"] = json.dumps(
        {"course": program["title"], "slug": program["slug"], "duration": program["weeks"],
         "project": program["project"],
         "lessons": [{"order": index, "uid": step["uid"], "task": step["task"], "title": step["title"], "diagram": step["diagram"]}
                     for index, step in enumerate(book_steps, 1)]},
        ensure_ascii=False, indent=2,
    ).encode("utf-8")
    return files


def main():
    target = WEB / "public/downloads/advanced-courses"
    visual_root = WEB / "public/images/advanced-courses"
    with TemporaryDirectory() as directory:
        scratch = Path(directory)
        chapter_data = json.loads((WEB / "content/chapter-delivery.json").read_text(encoding="utf-8-sig"))
        course_standard = json.loads((WEB / "content/course-standard.json").read_text(encoding="utf-8-sig"))
        for program, spec, steps in source_data():
            if program["sku"] not in TRACKS:
                continue
            files = pack_contents(program, spec, steps, scratch)
            folder = visual_root / program["sku"]
            folder.mkdir(parents=True, exist_ok=True)
            archive = target / f"{program['slug']}-advanced-kit.zip"
            target.mkdir(parents=True, exist_ok=True)
            with ZipFile(archive, "w", ZIP_DEFLATED) as zipped:
                for name, content in sorted(files.items()):
                    zipped.writestr(name, content)
            for name, content in files.items():
                if not name.startswith("advanced-learning/visual-guides/"):
                    continue
                target_svg = folder / Path(name).name
                target_svg.write_bytes(content)
            course_map = json.loads(files["advanced-learning/course-map.json"])
            for lesson in course_map["lessons"]:
                chapter = next((item for item in chapter_data["chapters"] if item["uid"] == lesson["uid"]), None)
                if chapter:
                    chapter["image"] = lesson["diagram"]
                    chapter["caption"] = "工程机制图，按编号检查主流程，并结合原始证据核验适用条件。"
            standard = next(item for item in course_standard["courses"] if item["sku"] == program["sku"])
            standard["image"] = course_map["lessons"][0]["diagram"]
            standard["advancedKit"] = f"/downloads/advanced-courses/{program['slug']}-advanced-kit.zip"
            print(f"{program['sku']}: {len(steps)} lesson diagrams · {archive.stat().st_size:,} bytes")
        (WEB / "content/chapter-delivery.json").write_text(
            json.dumps(chapter_data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        (WEB / "content/course-standard.json").write_text(
            json.dumps(course_standard, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )


if __name__ == "__main__":
    main()
