"""Connect the eight-chapter reference lesson to p1 without changing existing IDs."""
import hashlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'courses/p1-trustworthy'
CONTENT=ROOT/'server/content'


def integrate(pack,check=False):
    manifest=json.loads((SOURCE/'manifest.json').read_text(encoding='utf-8'))
    course=next(p for p in pack['courses'] if p['sku']=='p1')
    ids=[]
    for chapter in manifest['chapters']:
        uid='p1-lab-'+chapter['id'];ids.append(uid)
        meta=dict(id=uid,title='可信实训 '+chapter['id']+' · '+chapter['title'],minutes=chapter['minutes'],free=chapter['free'],objective=chapter['objective'])
        body=(SOURCE/chapter['file']).read_text(encoding='utf-8')
        target=CONTENT/'lessons'/f'{uid}.md'
        if check:
            assert pack['units'].get(uid)==meta,uid+' metadata is stale'
            assert target.read_text(encoding='utf-8')==body,uid+' body is stale'
        else:pack['units'][uid]=meta;target.write_text(body,encoding='utf-8')
    practice=next(m for m in course['modules'] if m['kind']=='practice')
    expected=ids+[uid for uid in practice['units'] if not uid.startswith('p1-lab-')]
    if check:assert practice['units']==expected,'Reference lesson missing from practice module'
    else:practice['units']=expected
    exported={**manifest,'courseSlug':course['slug'],'sourceKind':'CPU protocol verified; Ascend environment templates and live collection workflow require NPU validation'}
    target=ROOT/'web/content/p1-trustworthy.json'
    text=json.dumps(exported,ensure_ascii=False,indent=2)+'\n'
    if check:assert target.read_text(encoding='utf-8')==text,'Reference lesson metadata is stale'
    else:target.write_text(text,encoding='utf-8')
    paths=[SOURCE/'manifest.json']+[SOURCE/c['file'] for c in manifest['chapters']]
    return [{'path':p.relative_to(ROOT).as_posix(),'sha256':hashlib.sha256(p.read_text(encoding='utf-8-sig').encode('utf-8')).hexdigest()} for p in paths]
