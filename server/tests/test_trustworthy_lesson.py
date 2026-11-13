"""Release contracts for the complete reference lesson and its download kit."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

ROOT=Path(__file__).resolve().parents[2]
CONTENT=ROOT/'server/content'


def _norm(b: bytes) -> bytes:
    """归一化行尾，消除 Windows 打包与 Linux checkout 的平台差异噪音。"""
    return b.replace(b'\r\n', b'\n').replace(b'\r', b'\n')


def test_eight_chapters_have_figures_and_access_boundaries():
    manifest=json.loads((ROOT/'courses/p1-trustworthy/manifest.json').read_text(encoding='utf-8'))
    pack=json.loads((CONTENT/'academy.json').read_text(encoding='utf-8'))
    previews=json.loads((ROOT/'web/content/previews.json').read_text(encoding='utf-8'))
    course=next(c for c in pack['courses'] if c['sku']=='p1')
    assert len(manifest['chapters'])==8
    practice=next(m for m in course['modules'] if m['kind']=='practice')
    assert practice['units'][:8]==['p1-lab-'+c['id'] for c in manifest['chapters']]
    for chapter in manifest['chapters']:
        uid='p1-lab-'+chapter['id'];body=(CONTENT/'lessons'/f'{uid}.md').read_text(encoding='utf-8')
        assert body==(ROOT/'courses/p1-trustworthy'/chapter['file']).read_text(encoding='utf-8')
        assert '```lesson-figure' in body and '"chapter":"'+chapter['id']+'"' in body
        assert (uid in previews)==chapter['free']
        assert '<script' not in body
    assert [c['id'] for c in manifest['chapters'] if c['free']]==['01','02']


def test_student_archive_contains_code_and_fixtures_not_paid_lectures():
    root=CONTENT/'materials/p1-trustworthy'
    with ZipFile(ROOT/'web/public/labs/p1-trustworthy-starter.zip') as z:
        manifest=json.loads(z.read('p1-trustworthy/SHA256SUMS.json'))
        for name,digest in manifest.items():
            body=z.read('p1-trustworthy/'+name)
            assert hashlib.sha256(body).hexdigest()==digest
            assert _norm(body)==_norm((root/name).read_bytes())
        assert {'lab.py','mock_server.py','test_lab.py','run_lab.py','report-template.md'}<=set(manifest)
        assert not any('p1-lab-' in name or name.endswith('.pdf') for name in z.namelist())


def test_every_teaching_record_is_labeled_and_has_failure_evidence():
    for name in ['baseline','candidate','balanced']:
        records=[json.loads(line) for line in (CONTENT/f'materials/p1-trustworthy/data/{name}.jsonl').read_text(encoding='utf-8').splitlines()]
        assert len(records)==100
        assert {r['source'] for r in records}=={'synthetic-teaching'}
        assert sum(r['status']!='ok' for r in records)==1
        assert len({r['request_id'] for r in records})==100
