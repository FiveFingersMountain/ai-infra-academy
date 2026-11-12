"""Keep author-preview URLs working while moving reading into the real course outline.

No URL or source Markdown is removed. Existing HTML is copied to the private
authoring folder before replacing its public copy with a navigable redirect.
"""
from pathlib import Path
import hashlib
import html
import json
import shutil

ROOT=Path(__file__).resolve().parents[1]
PUBLIC=ROOT/'web/public'
PRIVATE=ROOT/'_internal/authoring-previews'


def main():
    catalog=json.loads((ROOT/'server/content/academy.json').read_text(encoding='utf-8'))
    by_sku={p['sku']:p for p in catalog['courses']}
    manifest={}
    files=sorted(set(PUBLIC.glob('*-5.2-*.html'))|set(PUBLIC.glob('lesson-pattern*.html'))|set(PUBLIC.glob('rag-production.html')))
    PRIVATE.mkdir(parents=True,exist_ok=True)
    for path in files:
        key=path.stem.split('-5.2-')[0]
        if key=='rag-production': key='rag'
        course=by_sku.get(key)
        target=f'/courses/{course["slug"]}#syllabus' if course else '/methodology'
        title=course['title'] if course else '课程教学设计'
        backup=PRIVATE/path.name
        if 'academy-canonical-course-redirect' not in path.read_text(encoding='utf-8-sig'):
            assert not backup.exists(), f'Backup already exists; review before replacing: {backup}'
            shutil.copy2(path,backup)
        assert backup.is_file(), f'Missing private copy for {path.name}'
        url=html.escape(target,quote=True)
        path.write_text(f'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="academy-canonical-course-redirect" content="1"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url={url}"><link rel="canonical" href="{url}"><title>{html.escape(title)} · 正式课程入口</title></head><body><h1>{html.escape(title)}</h1><p>章节已整合到正式课程目录，原链接继续有效。</p><a href="{url}">进入正式课程目录与章节</a></body></html>\n',encoding='utf-8')
        manifest[path.name]={'target':target,'private_sha256':hashlib.sha256(backup.read_bytes()).hexdigest()}
    (PRIVATE/'compatibility-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f'{len(files)} existing URLs retained as compatible course-entry redirects; original HTML preserved privately.')


if __name__=='__main__':main()
