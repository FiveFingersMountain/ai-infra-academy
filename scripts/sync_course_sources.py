"""Connect refreshed authoring documents to private learner lessons, idempotently.

Keeps existing units and stable titles. Only zero-price courses expose their
complete handbook as a free preview. Run before sync_coursepack.py and import.
"""
import argparse
import hashlib
import json
import math
import re
from pathlib import Path
from course_structure import organize
from sync_trustworthy_lesson import integrate
from standardize_courses import apply_standard
from commercial_curriculum import enhance_lesson,integrate_topics,export_metadata

ROOT=Path(__file__).resolve().parents[1]
CONTENT=ROOT/'server/content'
PACE={'g1':'g1-learning-pace.md','u1':'u1-learning-pace.md','b1':'b1-delivery-pace.md'}

def source_hash(path):
    return hashlib.sha256(path.read_text(encoding='utf-8-sig').encode('utf-8')).hexdigest()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    catalog=json.loads((CONTENT/'academy.json').read_text(encoding='utf-8'))
    courses=catalog['courses']
    mapping={c['slug']+'.md':c['slug'] for c in courses}
    for c in courses:
        mapping[PACE.get(c['sku'],c['sku']+'-weekly-map.md')]=c['slug']
    records=[]
    for course in courses:
        source=ROOT/'courses'/f"{course['slug']}.md"
        if not source.is_file():continue
        uid=f"source-{course['sku']}-handbook"
        pace=ROOT/'courses'/PACE.get(course['sku'],course['sku']+'-weekly-map.md')
        sources=[source]+([pace] if pace.is_file() else [])
        parts=[f"# 完整讲义与学习安排 · {course['title']}",
               '> 本页收录刷新后的课程讲义和学习安排。图文阅读、代码运行与实际 GPU / 多卡实验分别进行；讲义中的班型、算力和人工服务安排以购买订单实际约定为准。',
               f"[打开本课配套代码与下载](/courses/{course['slug']}/code)",
               source.read_text(encoding='utf-8-sig').strip()]
        if pace.is_file():parts.extend(['---','## 学习安排与任务卡',pace.read_text(encoding='utf-8-sig').strip()])
        body='\n\n'.join(parts)+'\n'
        # Resolve authoring-document links to actual learner destinations.
        def link(match):
            label,url=match.groups()
            if re.match(r'^(https?://|/|#)',url):return match.group(0)
            basename=Path(url.split('#')[0]).name
            if basename in mapping:return f"[{label}](/courses/{mapping[basename]}#syllabus)"
            if basename=='CURRICULUM.md':return f'[{label}](/methodology)'
            public=url.replace('\\','/')
            if 'web/public/' in public:return f"[{label}](/{public.split('web/public/',1)[1]})"
            if (ROOT/'web/public/code'/course['slug']/'scripts'/basename).is_file():return f"[{label}](/code/{course['slug']}/scripts/{basename})"
            return label
        # Code examples are copied verbatim, including strings and comments.
        body='```'.join(part if i%2 else re.sub(r'(?<!!)\[([^\]]+)\]\(([^)\s]+)\)',link,part) for i,part in enumerate(body.split('```')))
        body='\n'.join(line.rstrip() for line in body.splitlines())+'\n'
        body=enhance_lesson(uid,body)
        meta={'id':uid,'title':f"完整讲义与学习安排｜{course['title']}",'minutes':max(5,math.ceil(len(body)/500)),'free':course['priceCents']==0,'objective':'按完整讲义理解机制，结合任务卡、配套代码和验收标准完成学习。'}
        module={'title':'完整讲义与学习安排','outcome':'刷新后的完整教学讲义、配套代码入口与学习任务卡','units':[uid]}
        if args.check:
            assert catalog['units'].get(uid)==meta,uid+' metadata is stale'
            assert (CONTENT/'lessons'/f'{uid}.md').read_text(encoding='utf-8')==body,uid+' body is stale'
        else:
            catalog['units'][uid]=meta
            course['modules']=[module]+[m for m in course['modules'] if m['title']!=module['title']]
            (CONTENT/'lessons'/f'{uid}.md').write_text(body,encoding='utf-8')
        records.append({'slug':course['slug'],'unit':uid,'sources':[{'path':p.relative_to(ROOT).as_posix(),'sha256':source_hash(p)} for p in sources]})
    integrate_topics(catalog,check=args.check)
    organize(catalog,check=args.check)
    lesson_sources=integrate(catalog,check=args.check)
    standard_sources=apply_standard(catalog,check=args.check)
    commercial_sources=export_metadata(catalog,check=args.check)
    for course in courses:
        path=ROOT/'courses'/f"{'rag-production' if course['sku']=='rag' else course['sku']}-5.2-full.md"
        record=next((r for r in records if r['slug']==course['slug']),None)
        if record is None:
            record={'slug':course['slug'],'unit':f"revised-{course['sku']}-overview",'sources':[]};records.append(record)
        record['sources'].append({'path':path.relative_to(ROOT).as_posix(),'sha256':source_hash(path)})
        record['sources'].extend(standard_sources)
        record['sources'].extend(commercial_sources)
    next(r for r in records if r['slug']=='p1-inference-specialty')['sources'].extend(lesson_sources)
    manifest={'courses':records}
    expected=json.dumps(manifest,ensure_ascii=False,indent=2)+'\n'
    if args.check:assert (CONTENT/'source-index.json').read_text(encoding='utf-8')==expected,'Source index is stale'
    else:
        (CONTENT/'academy.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        (CONTENT/'source-index.json').write_text(expected,encoding='utf-8')
    print(f"Connected {len(records)} course source manifests; existing course units retained.")

if __name__=='__main__':main()
