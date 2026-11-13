"""Independent chapter case runner; checks never certify accelerator execution."""
import argparse
from datetime import datetime,timezone
import hashlib,html,json,math,platform,re,sys,traceback
from pathlib import Path
from operations import run

def pointer(value,key):
    for part in key.split('.'):value=value[int(part)] if isinstance(value,list) else value[part]
    return value

def check(actual,expected):
    observed=pointer(actual,expected['path']);predicates=[]
    if 'equals' in expected:predicates.append(observed==expected['equals'])
    if 'min' in expected:predicates.append(observed>=expected['min'])
    if 'max' in expected:predicates.append(observed<=expected['max'])
    if 'approximately' in expected:predicates.append(math.isclose(observed,expected['approximately'],rel_tol=expected.get('rel_tol',1e-9),abs_tol=expected.get('abs_tol',1e-12)))
    if not predicates:raise ValueError('An explicit predicate is required')
    return {**expected,'actual':observed,'passed':all(predicates)}

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--spec',default='chapter.json');parser.add_argument('--case',choices=['all','baseline','fault','transfer'],default='all');parser.add_argument('--out');args=parser.parse_args()
    spec_path=Path(args.spec).resolve();spec=json.loads(spec_path.read_text(encoding='utf-8-sig'))
    identifiers=[c['id'] for c in spec['cases']]
    if len(identifiers)!=len(set(identifiers)) or any(not re.fullmatch(r'[a-z0-9-]+',i) for i in identifiers):raise ValueError('Unique safe case identifiers required')
    cases=spec['cases'] if args.case=='all' else [c for c in spec['cases'] if c['id']==args.case]
    if not cases or any(not c.get('checks') for c in cases):raise ValueError('Nonempty cases with explicit checks required')
    output=Path(args.out or ('outputs/'+datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S.%fZ')));output.mkdir(parents=True,exist_ok=False);records=[]
    for case in cases:
        operation=case.get('operation',spec['operation']);actual=None;checks=[];error=None
        try:
            actual=run(operation,case['input'])
            for expected in case['checks']:
                try:checks.append(check(actual,expected))
                except (KeyError,IndexError,TypeError,ValueError) as exc:checks.append({**expected,'passed':False,'error':str(exc)})
        except Exception as exc:error={'type':type(exc).__name__,'message':str(exc),'traceback':traceback.format_exc()}
        record={'chapter':spec['uid'],'case':case['id'],'operation':operation,'input':case['input'],'actual':actual,'checks':checks,'error':error,'student_interpretation':None,'real_accelerator_acceptance':False}
        (output/(case['id']+'.json')).write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');records.append(record)
    (output/'environment.json').write_text(json.dumps({'python':sys.version,'platform':platform.platform(),'scope':'current Python host only'},indent=2),encoding='utf-8')
    passed=all(not r['error'] and r['checks'] and all(c['passed'] for c in r['checks']) for r in records)
    report='<html lang="zh-CN"><meta charset="utf-8"><title>Chapter evidence</title><style>body{max-width:1000px;margin:40px auto;font:16px system-ui}pre{white-space:pre-wrap;background:#eef4fb;padding:20px}</style><h1>'+html.escape(spec['uid'])+'</h1><p>Teaching inputs. Hardware: not executed. Learner interpretation: pending.</p>'
    for r in records:report+='<h2>'+html.escape(r['case'])+'</h2><pre>'+html.escape(json.dumps(r,ensure_ascii=False,indent=2))+'</pre>'
    (output/'report.html').write_text(report+'</html>',encoding='utf-8')
    (output/'manifest.json').write_text(json.dumps({'chapter':spec['uid'],'spec_sha256':hashlib.sha256(spec_path.read_bytes()).hexdigest(),'files':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in output.iterdir() if p.is_file()},'cases':len(records),'checks_passed':passed,'student_decision':'not-submitted','expert_review':'pending'},indent=2),encoding='utf-8')
    print(json.dumps({'chapter':spec['uid'],'output':str(output),'cases':len(records),'checks_passed':passed}));return 0 if passed else 1
if __name__=='__main__':raise SystemExit(main())
