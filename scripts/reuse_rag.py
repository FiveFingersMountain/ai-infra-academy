"""Vendor the owner's existing RAG teaching materials, preserving original files."""
import argparse
import importlib.util
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "server/content"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    # Read the existing mapping without importing application/database settings.
    script = (ROOT / "server/seed_rag_course.py").read_text(encoding="utf-8")
    import ast
    tree = ast.parse(script)
    entries = next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign)
                   and any(isinstance(t, ast.Name) and t.id == "CHAPTERS" for t in n.targets))
    pack = json.loads((CONTENT / "academy.json").read_text(encoding="utf-8"))
    pack["courses"] = [c for c in pack["courses"] if c["slug"] != "rag-production"]
    modules = []
    for i, (doc, code, free, ch, title) in enumerate(entries, start=1):
        uid = f"rag-{i:02}"
        body = (args.source / doc).read_text(encoding="utf-8")
        # Relative author-repo document links cannot resolve inside a lesson URL.
        body = re.sub(r"\[([^\]]+)\]\((?!https?://|#)([^)]+\.md(?:#[^)]*)?)\)", r"\1（见课程目录对应课节）", body)
        body = f"> 复用已有 RAG 教材 · 建议先复现代码，再记录检索、引用和拒答的失败样本。\n\n{body}"
        (CONTENT / "lessons" / f"{uid}.md").write_text(body, encoding="utf-8")
        pack["units"][uid] = dict(id=uid, title=title, minutes=max(15, len(body)//120), free=free,
                                 objective="复现本节检索链路，解释关键取舍并完成配套练习。")
        if not modules or modules[-1]["title"] != ch:
            modules.append(dict(title=ch, outcome="可复现代码与章节练习", units=[]))
        modules[-1]["units"].append(uid)
    pack["courses"].insert(0, dict(sku="rag", slug="rag-production", title="RAG 从入门到生产",
        kicker="APPLICATION / 从原型到产品", subtitle="复用已有完整教材，从最小检索原型到混合检索、引用、拒答与评测。",
        audience="会 Python 的开发者 / 大学生", weeks="4 周建议路径", hours="13 节图文 + 5 份配套代码",
        priceCents=69000, priceHigh=690, level="进阶", prerequisite="基础 Python、文件操作与 HTTP 概念",
        outcomes=["运行最小 RAG 与向量检索", "比较混合检索、重排和分块策略", "完成引用、拒答与逐题评测"],
        project="企业知识库问答原型，配检索质量评测与失败案例分析。", modules=modules, color="mint", featured=False,
        delivery="13 节图文讲义 · 5 份配套代码 · 练习与参考分析",
        access="图文内容访问期以订单约定为准", consultationOnly=False))
    # Include an aggregate code archive as an existing lesson attachment, protected
    # by the same API entitlement gate. No external author-folder dependency.
    asset_dir = CONTENT / "materials/rag"
    asset_dir.mkdir(parents=True, exist_ok=True)
    for f in (args.source / "code").glob("*.py"):
        shutil.copy2(f, asset_dir / f.name)
    shutil.copytree(args.source/"code/data",asset_dir/"data",dirs_exist_ok=True)
    shutil.copy2(args.source/"requirements.txt",asset_dir/"requirements.txt")
    (CONTENT / "academy.json").write_text(json.dumps(pack, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    print(f"Reused {len(entries)} existing RAG lessons and local Python samples.")


if __name__ == "__main__":
    main()
