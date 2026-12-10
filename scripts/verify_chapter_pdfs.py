"""Verify current main-path PDFs against their authoring and export receipts."""
import hashlib
import json
import re
from pathlib import Path
import pymupdf

ROOT = Path(__file__).resolve().parents[1]


def main():
    records = json.loads((ROOT / "_internal/qa/standard-pdf-export.json").read_text(encoding="utf-8"))
    results = []
    for record in records:
        if not record.get("pdf_sha256"):
            continue
        path = ROOT / "server/storage/products" / (record["slug"] + "-standard.pdf")
        assert hashlib.sha256(path.read_bytes()).hexdigest() == record["pdf_sha256"], record["sku"]
        for uid, digest in record["sources"].items():
            source = ROOT / "server/content/lessons" / (uid + ".md")
            assert hashlib.sha256(source.read_bytes()).hexdigest() == digest, uid
        with pymupdf.open(path) as document:
            text = "\n".join(page.get_text() for page in document)
            assert "commercial-depth:" not in text, record["sku"]
            assert "参考答案" in text and "参考解析" in text, record["sku"]
            assert len(re.findall(r"参考答案：[A-Z](?:、[A-Z])*(?=\s|$)", text)) == 5, record["sku"]
            results.append({"sku": record["sku"], "pages": len(document), "sha256": record["pdf_sha256"], "source_files": len(record["sources"]), "answers": 5})
        public = ROOT / "web/public/labs/standard" / (record["slug"] + "-workbook.pdf")
        if record["public"]:
            assert public.read_bytes() == path.read_bytes()
        else:
            assert not public.exists(), record["sku"]
    (ROOT / "_internal/qa/commercial/pdf-validation.json").write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"validated_courses": len(results), "pages": sum(r["pages"] for r in results), "answers": sum(r["answers"] for r in results)}))


if __name__ == "__main__":
    main()
