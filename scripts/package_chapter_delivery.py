"""Build private, self-contained chapter deliveries from verified starter kits.

No paid prose enters web/public. The HTML reader has no runtime dependencies;
answers and quizzes use native details elements, and diagrams travel in the ZIP.
"""
import argparse
import hashlib
import html
import json
import re
from pathlib import Path, PurePosixPath
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
AUTHOR = ROOT / "courses/commercial"
PRODUCTS = ROOT / "server/storage/products/chapters"


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inline(text):
    """Escape authored text first; only render an explicit safe link vocabulary."""
    tokens = re.split(r"(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))", text)
    out = []
    for token in tokens:
        link = re.fullmatch(r"\[([^\]]+)\]\(([^)]+)\)", token)
        if token.startswith("`") and token.endswith("`"):
            out.append("<code>" + html.escape(token[1:-1]) + "</code>")
        elif token.startswith("**") and token.endswith("**"):
            out.append("<strong>" + html.escape(token[2:-2]) + "</strong>")
        elif link:
            label, url = link.groups()
            if re.match(r"^https?://", url):
                out.append(f'<a href="{html.escape(url, quote=True)}" rel="noreferrer">{html.escape(label)}</a>')
            else:
                # Site-relative destinations are optional reading, not offline dependencies.
                out.append(html.escape(label) + "（站内延伸阅读）")
        else:
            out.append(html.escape(token))
    return "".join(out)


def render(source, chapters, files, diagrams):
    lines = source.replace("\r\n", "\n").splitlines()
    blocks = []
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if not line or line.startswith("<!--"):
            i += 1
            continue
        if line.startswith("```"):
            language = line[3:].strip()
            i += 1
            buf = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                buf.append(lines[i])
                i += 1
            i += 1
            text = "\n".join(buf)
            if language == "answer":
                blocks.append('<details class="answer"><summary>先完成练习，再展开参考解析</summary>' + render(text, chapters, files, diagrams) + "</details>")
            elif language == "chapter-delivery":
                chapter = chapters[json.loads(text)["uid"]]
                image = ROOT / "web/public" / chapter["image"].lstrip("/")
                name = "assets/" + image.name
                files[name] = image.read_bytes()
                blocks.append(f'<figure><a href="{name}"><img src="{name}" alt="{html.escape(chapter["title"], quote=True)}"></a><figcaption>{html.escape(chapter["caption"])}</figcaption></figure>')
            elif language == "lesson-figure":
                sample = load(ROOT / "web/content/p1-trustworthy.json")
                item = next(c for c in sample["chapters"] if c["id"] == json.loads(text)["chapter"])
                image = ROOT / "web/public/images/lessons/p1-trustworthy" / item["image"]
                name = "assets/" + image.name
                files[name] = image.read_bytes()
                blocks.append(f'<figure><a href="{name}"><img src="{name}" alt="{html.escape(item["figureTitle"], quote=True)}"></a><figcaption>' + inline(item["figureTitle"] + " · " + " → ".join(item["flow"]) + "。" + item["support"]) + "</figcaption></figure>")
            elif language == "ascend-lab":
                lab = load(ROOT / "web/content/p1-ascend-lab.json")
                if json.loads(text)["mode"] == "diagnostic":
                    blocks.append("<p>" + inline(lab["diagnostic"]["note"]) + "</p>")
                    for case in lab["diagnostic"]["cases"]:
                        evidence = "".join("<li>" + inline(e["label"] + "：" + e["detail"]) + "</li>" for e in case["evidence"])
                        choices = "".join("<li>" + inline(c["text"]) + "</li>" for c in case["choices"])
                        blocks.append('<section class="quiz"><h3>' + inline(case["title"]) + "</h3><p>" + inline(case["symptom"]) + "</p><ul>" + evidence + "</ul><ol>" + choices + '</ol><details><summary>展开参考推理与反证</summary><p>' + inline(case["answer"]) + "</p><p>" + inline(case["counterfactual"]) + "</p></details></section>")
                else:
                    blocks.append('<p class="note">环境工作台的档案、命令与验收说明随 reference-p1/ 交付。先按其中手册检查配置；实际设备结果仍待验收。</p>')
            elif language == "lab-playground":
                blocks.append('<p class="note">交互沙盒的计量与决策练习可在本包 reference-p1/ 中运行 run_lab.py，并核对正文的公式与参考解析。使用新输出目录保存修改后的输入。</p>')
            elif language == "course-quiz":
                for q in json.loads(text):
                    options = "".join("<li>" + inline(o["id"] + " · " + o["text"]) + "</li>" for o in q["options"])
                    answers = "、".join(o["id"] + " · " + o["text"] for o in q["options"] if o["id"] in q["answers"])
                    explanation = q["correct"]
                    blocks.append('<section class="quiz"><p>' + inline(q["prompt"]) + "</p><ol>" + options + '</ol><details><summary>核对答案与解释</summary><p>' + inline(answers) + "</p><p>" + inline(explanation) + "</p></details></section>")
            elif language == "mermaid":
                name = f"diagrams/{len(diagrams)+1:03}.mmd"
                diagrams.append(name)
                files[name] = (text + "\n").encode()
                blocks.append('<details><summary>查看可维护的流程图源码（系统图见本章配图）</summary><pre><code>' + html.escape(text) + "</code></pre></details>")
            elif language == "course-standard":
                blocks.append('<p class="note">本节属于课程贯穿项目。请完成本包的三组案例，再根据正文要求提交自己的解释与迁移证据。</p>')
            elif language == "course-diagnostic":
                sku = json.loads(text)["sku"]
                catalog = load(ROOT / "web/content/course-standard.json")["courses"]
                course = next(c for c in catalog if c["sku"] == sku)
                for case in course.get("diagnostics", []):
                    options = "".join("<li>" + inline(o["text"]) + "</li>" for o in case["choices"])
                    best = next(o["text"] for o in case["choices"] if o["id"] == case["best"])
                    blocks.append('<section class="quiz"><h3>' + inline(case["title"]) + "</h3><p>" + inline(case["observation"]) + "</p><ol>" + options + '</ol><details><summary>展开参考推理与反证</summary><p>' + inline(best) + "</p><p>" + inline(case["answer"]) + "</p><p>反证与下一步：" + inline(case["counterfactual"]) + "</p></details></section>")
            else:
                blocks.append("<pre><code>" + html.escape(text) + "</code></pre>")
            continue
        heading = re.match(r"^(#{1,6})\s+(.*)", line)
        if heading:
            level = len(heading[1])
            blocks.append(f"<h{level}>" + inline(heading[2]) + f"</h{level}>")
        elif line == "---":
            blocks.append("<hr>")
        elif "|" in line and i + 1 < len(lines) and re.fullmatch(r"\s*\|?[\s:|-]+\|[\s:|-]*", lines[i + 1]):
            cells = lambda row: [inline(c.strip()) for c in row.strip().strip("|").split("|")]
            blocks.append('<div class="table"><table><thead><tr>' + "".join("<th>" + c + "</th>" for c in cells(line)) + "</tr></thead><tbody>")
            i += 2
            while i < len(lines) and "|" in lines[i] and lines[i].strip():
                blocks.append("<tr>" + "".join("<td>" + c + "</td>" for c in cells(lines[i])) + "</tr>")
                i += 1
            blocks.append("</tbody></table></div>")
            continue
        elif re.match(r"^(?:[-*]|\d+\.)\s+", line):
            ordered = bool(re.match(r"^\d+\.", line))
            pattern = r"^\s*\d+\.\s+" if ordered else r"^\s*[-*]\s+"
            tag = "ol" if ordered else "ul"
            blocks.append("<" + tag + ">")
            while i < len(lines) and re.match(pattern, lines[i]):
                blocks.append("<li>" + inline(re.sub(pattern, "", lines[i])) + "</li>")
                i += 1
            blocks.append("</" + tag + ">")
            continue
        elif line.startswith(">"):
            blocks.append("<blockquote>" + inline(line.lstrip("> ")) + "</blockquote>")
        else:
            blocks.append("<p>" + inline(line) + "</p>")
        i += 1
    return "\n".join(blocks)


STYLE = """
*{box-sizing:border-box}body{margin:0;background:#f5f8fb;color:#182c40;font:16px/1.95 system-ui,'Microsoft YaHei',sans-serif}main{max-width:1040px;margin:auto;background:white;padding:42px 48px}h1{font-size:30px;line-height:1.5}h2,h3{margin-top:2em;color:#134a74}a{color:#096a9b;overflow-wrap:anywhere}p,li{overflow-wrap:anywhere}pre{overflow:auto;background:#edf3f8;padding:18px;font:13px/1.8 Consolas,monospace}code{font-family:Consolas,monospace}figure{margin:28px 0}img{width:100%;height:auto}figcaption,.note{font-size:13px;color:#4c6578}details{border:1px solid #bacfdd;padding:14px;margin:20px 0;border-radius:6px}summary{cursor:pointer;font-weight:600}blockquote{border-left:3px solid #569ac4;padding:10px 18px;color:#42637a;background:#f3f8fc}.table{overflow:auto}table{border-collapse:collapse;width:100%;font-size:14px}td,th{border:1px solid #bfd0dc;padding:10px;text-align:left;vertical-align:top}th{background:#edf4f9}.offline{border:1px solid #b3cfdd;padding:18px;background:#f3f9fc}hr{border:0;border-top:1px solid #d2dfe7;margin:38px 0}@media(max-width:600px){main{padding:22px 18px}h1{font-size:24px}}@media print{body{background:white}main{padding:0}details{break-inside:avoid}figure{break-inside:avoid}pre{white-space:pre-wrap}}
"""


def package(row, chapters, proof):
    uid = row["uid"]
    starter = ROOT / "web/public" / row["kit"].lstrip("/")
    source = ROOT / "server/content/lessons" / (uid + ".md")
    author = AUTHOR / "chapters" / (uid + ".md")
    fixture = AUTHOR / "labs" / (uid + ".json")
    assert proof.get("status") == "verified-extracted", uid + ": starter has not been executed"
    assert proof["kit_sha256"] == digest(starter.read_bytes()), uid + ": stale starter receipt"
    assert proof["author_sha256"] == digest(author.read_bytes()), uid + ": stale author receipt"
    assert proof["fixture_sha256"] == digest(fixture.read_bytes()), uid + ": stale fixture receipt"
    with ZipFile(starter) as archive:
        files = {n: archive.read(n) for n in archive.namelist() if n != "SHA256SUMS.json"}
    files["LAB-README.md"] = files.pop("README.md")
    files["lesson.md"] = source.read_bytes()
    if uid == "source-p1-handbook":
        sample = load(ROOT / "web/content/p1-trustworthy.json")
        with ZipFile(ROOT / "web/public" / sample["zip"].lstrip("/")) as archive:
            files.update({"reference-p1/" + n: archive.read(n) for n in archive.namelist()})
    diagrams = []
    body = render(source.read_text(encoding="utf-8"), chapters, files, diagrams)
    assert any(n.startswith("assets/") for n in files), uid + ": missing chapter diagram"
    files["lesson.html"] = ('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + html.escape(row["title"]) + '</title><style>' + STYLE + '</style><main><aside class="offline">离线完整章节 · 先阅读与预测，再运行实验，最后展开参考解析。<br>当前包验证本机方法与教学案例；真实昇腾、集群、专家与学员验收另行完成。<br><a href="LAB-README.md">实验说明</a> · <a href="report-template.md">我的交付模板</a></aside>' + body + "</main></html>").encode()
    files["README.md"] = (f"# {row['title']} · 完整独立交付包\n\n1. 完整解压，直接用浏览器打开 lesson.html，无需联网或启动网站。\n2. 正文原稿见 lesson.md；系统图随 assets/ 交付，点击可放大。参考解析与自测答案可展开。\n3. Python 3.11+：`python run_chapter.py --out my-evidence`。也可按 LAB-README.md 分别运行 baseline、fault、transfer。\n4. 整门课 run_course.py 命令在 environment/ 中执行；P1 汇编样板的 run_lab.py 命令在 reference-p1/ 中执行。\n5. 保留原始输出、环境、失败和自己的决定，使用 report-template.md。可选Git/框架/实际设备的要求见正文与环境手册。\n6. SHA256SUMS.json 核对文件一致性；一致不证明数据真实、硬件性能或学员能力。\n\n个人学习使用，不授权公开分发完整正文。真实环境由 environment/ 档案替换；未配置时应失败并说明缺项，不自动租用或创建资源。\n").encode()
    provenance = {"uid": uid, "source_sha256": digest(source.read_bytes()), "author_sha256": digest(author.read_bytes()), "fixture_sha256": digest(fixture.read_bytes()), "starter_sha256": proof["kit_sha256"], "image": row["image"], "images": {n: digest(d) for n, d in files.items() if n.startswith("assets/")}, "offline_entry": "lesson.html", "hardware": "not-executed", "expert_review": "pending"}
    files["delivery.json"] = (json.dumps(provenance, ensure_ascii=False, indent=2) + "\n").encode()
    files["SHA256SUMS.json"] = (json.dumps({n: digest(d) for n, d in sorted(files.items())}, indent=2) + "\n").encode()
    target = PRODUCTS / (uid + "-full.zip")
    with ZipFile(target, "w", ZIP_DEFLATED) as archive:
        for name, data in sorted(files.items()):
            assert not PurePosixPath(name).is_absolute() and ".." not in PurePosixPath(name).parts
            info = ZipInfo(name, date_time=(2026, 11, 14, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            archive.writestr(info, data)
    return {**provenance, "zip_sha256": digest(target.read_bytes()), "bytes": target.stat().st_size, "files": len(files), "status": "verified-offline-archive"}


def verify(row):
    path = PRODUCTS / (row["uid"] + "-full.zip")
    assert digest(path.read_bytes()) == row["zip_sha256"]
    assert digest((AUTHOR / "chapters" / (row["uid"] + ".md")).read_bytes()) == row["author_sha256"]
    assert digest((AUTHOR / "labs" / (row["uid"] + ".json")).read_bytes()) == row["fixture_sha256"]
    assert digest((ROOT / "web/public/labs/chapters" / (row["uid"] + ".zip")).read_bytes()) == row["starter_sha256"]
    with ZipFile(path) as archive:
        assert archive.testzip() is None
        sums = json.loads(archive.read("SHA256SUMS.json"))
        assert set(archive.namelist()) == set(sums) | {"SHA256SUMS.json"}
        for name, sha in sums.items():
            assert digest(archive.read(name)) == sha, (row["uid"], name)
        content = archive.read("lesson.html").decode()
        assert not re.search(r'<(?:script|link)\b|src="(?:/|https?://)', content), row["uid"]
        for name in re.findall(r'<img[^>]+src="([^"]+)"', content):
            assert name in sums, (row["uid"], name)
            candidates = list((ROOT / "web/public/images").rglob(PurePosixPath(name).name))
            assert len(candidates) == 1 and digest(candidates[0].read_bytes()) == sums[name], (row["uid"], "stale image", name)
        assert archive.read("lesson.md") == (ROOT / "server/content/lessons" / (row["uid"] + ".md")).read_bytes()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    chapters = load(ROOT / "web/content/chapter-delivery.json")["chapters"]
    records = {r["uid"]: r for r in load(AUTHOR / "lab-verification.json")["chapters"]}
    catalog = {r["uid"]: r for r in chapters}
    index = AUTHOR / "private-kit-index.json"
    if args.check:
        results = load(index)["chapters"]
        assert set(r["uid"] for r in results) == set(catalog)
    else:
        PRODUCTS.mkdir(parents=True, exist_ok=True)
        results = [package(row, catalog, records[row["uid"]]) for row in chapters]
    for row in results:
        verify(row)
    if not args.check:
        index.write_text(json.dumps({"schema": "academy.private-chapter-delivery.v1", "chapters": results}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"private_chapters": len(results), "offline_html_and_assets_verified": len(results), "total_bytes": sum(r["bytes"] for r in results)}))


if __name__ == "__main__":
    main()
