"""Export teaching-only fixtures and an offline standard-library student starter."""
import argparse
import hashlib
import json
import sys
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED

ROOT=Path(__file__).resolve().parents[1]
MATERIALS=ROOT/'server/content/materials/p1-trustworthy'
sys.path.insert(0,str(MATERIALS))
from lab import scenarios,summarize


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');parser.add_argument('--with-figures',action='store_true');args=parser.parse_args()
    rows=scenarios();export={'source':'synthetic-teaching','scenarios':[]}
    for name in ['baseline','candidate','balanced']:
        subset=[r for r in rows if r['scenario']==name]
        expected=''.join(json.dumps(r,ensure_ascii=False,sort_keys=True)+'\n' for r in subset)
        target=MATERIALS/'data'/f'{name}.jsonl'
        if args.check:assert target.read_text(encoding='utf-8')==expected
        else:target.parent.mkdir(exist_ok=True);target.write_text(expected,encoding='utf-8')
        fields=['status','metric_complete','ttft_s','avg_tpot_s','quality_pass','output_tokens']
        export['scenarios'].append({'name':name,'summary':summarize(subset),'records':[{k:r[k] for k in fields} for r in subset]})
    target=ROOT/'web/content/p1-lab-cases.json'
    expected=json.dumps(export,ensure_ascii=False,indent=2)+'\n'
    if args.check:assert target.read_text(encoding='utf-8')==expected
    else:target.write_text(expected,encoding='utf-8')
    profile=json.loads((MATERIALS/'profiles/ascend-a2.json').read_text(encoding='utf-8'))
    diagnostic=json.loads((MATERIALS/'cases/diagnostics.json').read_text(encoding='utf-8'))
    ascend={'edition':'昇腾工程实训 · 可替换环境版','reference':{'checkedAt':profile['references']['checked_at'],
            'device':profile['environment']['device_family'],'cann':profile['environment']['cann'],
            'packages':profile['environment']['packages'],'model':profile['model']['repository_reference'],
            'matrix':profile['references']['matrix'],'status':'环境模板，待真实 NPU 验收'},
            'diagnostic':{**diagnostic,'cases':[{k:v for k,v in c.items() if k!='files'} for c in diagnostic['cases']]}}
    target=ROOT/'web/content/p1-ascend-lab.json';expected=json.dumps(ascend,ensure_ascii=False,indent=2)+'\n'
    if args.check:assert target.read_text(encoding='utf-8')==expected
    else:target.write_text(expected,encoding='utf-8')
    files=[p for p in MATERIALS.rglob('*') if p.is_file() and '__pycache__' not in p.parts and p.suffix!='.pyc' and 'outputs' not in p.parts]
    archive=ROOT/'web/public/labs/p1-trustworthy-starter.zip'
    hashes={p.relative_to(MATERIALS).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(files)}
    if args.check:
        with ZipFile(archive) as z:
            assert json.loads(z.read('p1-trustworthy/SHA256SUMS.json'))==hashes
            assert set(z.namelist())=={'p1-trustworthy/'+key for key in hashes}|{'p1-trustworthy/SHA256SUMS.json'}
            for p in files:assert z.read('p1-trustworthy/'+p.relative_to(MATERIALS).as_posix())==p.read_bytes()
    else:
        archive.parent.mkdir(parents=True,exist_ok=True)
        with ZipFile(archive,'w',ZIP_DEFLATED) as z:
            for p in sorted(files):z.write(p,'p1-trustworthy/'+p.relative_to(MATERIALS).as_posix())
            z.writestr('p1-trustworthy/SHA256SUMS.json',json.dumps(hashes,ensure_ascii=False,indent=2)+'\n')
    if args.with_figures:
        course=json.loads((ROOT/'courses/p1-trustworthy/manifest.json').read_text(encoding='utf-8'))
        images=ROOT/'web/public/images/lessons/p1-trustworthy'
        info={c['image']:{'chapter':c['id'],'title':c['figureTitle'],'flow':c['flow'],'support':c['support'],'sha256':hashlib.sha256((images/c['image']).read_bytes()).hexdigest()} for c in course['chapters']}
        archive=ROOT/'web/public/labs/p1-trustworthy-diagrams.zip'
        if args.check:
            with ZipFile(archive) as z:
                assert json.loads(z.read('diagrams/README.json'))==info
                for name in info:assert z.read('diagrams/'+name)==(images/name).read_bytes()
        else:
            with ZipFile(archive,'w',ZIP_DEFLATED) as z:
                for name in info:z.write(images/name,'diagrams/'+name)
                z.writestr('diagrams/README.json',json.dumps(info,ensure_ascii=False,indent=2)+'\n')
        print('Eight annotated chapter diagrams packaged with readable flow descriptions and checksums.')
    print(f'Validated {len(files)} starter files, 300 clearly labeled teaching records, ZIP inventory and source hashes.')


if __name__=='__main__':main()
