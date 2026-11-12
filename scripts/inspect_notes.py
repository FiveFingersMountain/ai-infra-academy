"""Read-only PDF inventory. Writes only a bounded extraction to private QA."""
import json
from pathlib import Path
import fitz

source=Path("D:/tool")
target=Path(__file__).resolve().parents[1]/"_internal/qa/notes"
target.mkdir(parents=True,exist_ok=True)
for index,path in enumerate(sorted(source.glob("*.pdf"))):
    with fitz.open(path) as doc:
        stats=[]
        for i,page in enumerate(doc):
            text=page.get_text()
            stats.append({"page":i+1,"characters":len(text),"excerpt":text[:700]})
        (target/f"pdf-{index}-text.json").write_text(json.dumps(stats,ensure_ascii=False,indent=2),encoding="utf-8")
        print(json.dumps({"index":index,"file":path.name,"pages":len(doc),"text_pages":sum(bool(s['characters']) for s in stats),"first_pages":stats[:5]},ensure_ascii=False))
        for page_no in sorted(set([0,min(2,len(doc)-1),min(7,len(doc)-1)])):
            doc[page_no].get_pixmap(matrix=fitz.Matrix(.8,.8)).save(target/f"pdf-{index}-page-{page_no+1}.png")
