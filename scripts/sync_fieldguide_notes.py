"""Add the refreshed reading lessons to the private PDF package; preserve every original PDF."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import hashlib
import json
import os
import shutil

ROOT=Path(__file__).resolve().parents[1]
CONTENT=ROOT/'server/content'


def main():
    artifact=ROOT/'server/storage/products/ai-infra-fieldguide.zip'
    if not artifact.is_file():
        print('Private PDF product is not installed; online lessons are available independently.')
        return
    pack=json.loads((CONTENT/'academy.json').read_text(encoding='utf-8'))
    course=next(p for p in pack['courses'] if p['sku']=='fieldguide')
    files={f'curriculum-2026-11/{uid}.md':(CONTENT/'lessons'/f'{uid}.md').read_bytes() for m in course['modules'] for uid in m['units']}
    index={'title':course['title'],'modules':course['modules'],'files':{name:hashlib.sha256(body).hexdigest() for name,body in files.items()}}
    expected=json.dumps(index,ensure_ascii=False,indent=2).encode('utf-8')
    key='curriculum-2026-11/index.json'
    with ZipFile(artifact) as original:
        if key in original.namelist() and original.read(key)==expected:
            print('Private PDF archive already contains the current learning notes.');return
        assert not any(n.startswith('curriculum-2026-11/') for n in original.namelist()), 'Existing note edition requires an explicit rebuild.'
        pdfs={i.filename:(i.CRC,i.file_size) for i in original.infolist() if i.filename.endswith('.pdf')}
    backup=ROOT/'_internal/backups/fieldguide-before-curriculum-notes.zip'
    backup.parent.mkdir(parents=True,exist_ok=True)
    if not backup.exists():shutil.copy2(artifact,backup)
    temporary=artifact.with_name('ai-infra-fieldguide.refresh.zip')
    shutil.copy2(artifact,temporary)
    with ZipFile(temporary,'a',ZIP_DEFLATED) as updated:
        for name,body in files.items():updated.writestr(name,body)
        updated.writestr(key,expected)
        assert {i.filename:(i.CRC,i.file_size) for i in updated.infolist() if i.filename.endswith('.pdf')}==pdfs
    os.replace(temporary,artifact)
    for path in [CONTENT/'fieldguide.json',ROOT/'web/content/fieldguide.json']:
        value=json.loads(path.read_text(encoding='utf-8'));value['archiveBytes']=artifact.stat().st_size
        path.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f'Added {len(files)} reading lessons and an index to the private PDF package; all {len(pdfs)} original PDFs preserved.')


if __name__=='__main__':main()
