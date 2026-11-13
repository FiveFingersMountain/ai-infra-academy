"""Release invariants: preserve sample, bind all tasks and protect paid exports."""
import hashlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]

def read(name):
    return json.loads((ROOT/name).read_text(encoding='utf-8'))

def test_approved_sample_has_not_changed():
    lock=read('courses/standard/baseline-lock.json')
    assert len(lock['files'])>=30
    for name,digest in lock['files'].items():
        assert hashlib.sha256((ROOT/name).read_text(encoding='utf-8').encode()).hexdigest()==digest,name

def test_every_course_has_distinct_task_bindings_and_verified_kit():
    catalog=read('web/content/course-standard.json')['courses']
    pack=read('server/content/academy.json')
    assert len(catalog)==13
    assert sum(len(c['steps']) for c in catalog)==80
    for c in catalog:
        actual=next(p for p in pack['courses'] if p['sku']==c['sku'])
        ids=[uid for m in actual['modules'] for uid in m['units']]
        assert c['projectUnit'] in ids
        assert len(c['diagnostics'])==3
        assert c['observed']['offline']=='verified-extracted-kit'
        assert c['observed']['live']=='not-validated'
        assert (ROOT/'web/public'/c['image'].lstrip('/')).is_file()
        assert (ROOT/'web/public'/c['kit'].lstrip('/')).is_file()
        assert len({s['task'] for s in c['steps']})==len(c['steps'])
        for s in c['steps']:
            body=(ROOT/'server/content/lessons'/(s['uid']+'.md')).read_text(encoding='utf-8')
            assert s['uid'] in ids and '```mermaid' in body
            assert 'python run_course.py --task '+s['task'] in body
            assert '```answer' in body and s['evidence'] in body
        public=ROOT/'web/public/labs/standard'/(c['slug']+'-workbook.pdf')
        if not c['workbookPublic']:assert not public.exists()

def test_validation_receipt_matches_distributed_zips():
    receipt=read('server/content/standard-validation.json')
    assert len(receipt['courses'])==13
    for item in receipt['courses']:
        course=next(c for c in read('web/content/course-standard.json')['courses'] if c['sku']==item['sku'])
        artifact=ROOT/'web/public'/course['kit'].lstrip('/')
        assert hashlib.sha256(artifact.read_bytes()).hexdigest()==item['kit_sha256']
