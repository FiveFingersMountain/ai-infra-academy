"""Idempotently attach individually authored chapters, not a shared prose template."""
import hashlib
import json
import re
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
AUTHOR=ROOT/'courses/commercial'
START='<!-- commercial-depth:start -->'
END='<!-- commercial-depth:end -->'

def enrich_metadata(rows):
    def read_optional(name):
        p=AUTHOR/name
        return json.loads(p.read_text(encoding='utf-8')) if p.is_file() else {}
    verified={r['uid']:r for r in read_optional('lab-verification.json').get('chapters',[])}
    complete={r['uid']:r for r in read_optional('private-kit-index.json').get('chapters',[])}
    for row in rows:
        uid=row['uid'];author=AUTHOR/'chapters'/(uid+'.md');spec=AUTHOR/'labs'/(uid+'.json')
        prose=[line.strip() for line in author.read_text(encoding='utf-8').splitlines() if line.strip() and not line.lstrip().startswith(('#','```','|','>'))]
        row['summary']=(prose[0] if prose else row['title'])[:190]
        record=verified.get(uid,{});kit=ROOT/'web/public'/row['kit'].lstrip('/') if row['kit'] else None
        row['starterVerified']=bool(kit and record.get('status')=='verified-extracted' and record.get('kit_sha256')==hashlib.sha256(kit.read_bytes()).hexdigest() and record.get('author_sha256')==hashlib.sha256(author.read_bytes()).hexdigest() and record.get('fixture_sha256')==hashlib.sha256(spec.read_bytes()).hexdigest())
        full=ROOT/'server/storage/products/chapters'/(uid+'-full.zip');source=ROOT/'server/content/lessons'/(uid+'.md');proof=complete.get(uid,{})
        images=proof.get('images',{})
        image_files={p.name:p for p in (ROOT/'web/public/images').rglob('*.png')} if images else {}
        images_match=bool(images) and all(name.split('/')[-1] in image_files and hashlib.sha256(image_files[name.split('/')[-1]].read_bytes()).hexdigest()==sha for name,sha in images.items())
        row['fullKit']=bool(row['starterVerified'] and full.is_file() and images_match and proof.get('source_sha256')==hashlib.sha256(source.read_bytes()).hexdigest() and proof.get('starter_sha256')==record.get('kit_sha256') and proof.get('image')==row['image'] and proof.get('zip_sha256')==hashlib.sha256(full.read_bytes()).hexdigest())
    return rows

def enhance_lesson(uid,body):
    author=AUTHOR/'chapters'/(uid+'.md')
    if not author.is_file() or uid.startswith('p1-lab-'):return body
    body=re.sub(r'\n?'+re.escape(START)+r'[\s\S]*?'+re.escape(END)+r'\n?', '\n',body).rstrip()+'\n'
    # Diagram and independent-kit entry appear before the technical lecture.
    figure='```chapter-delivery\n'+json.dumps({'uid':uid},ensure_ascii=False)+'\n```\n\n'
    first,rest=body.split('\n',1)
    replacements=AUTHOR/'replacements.json'
    if replacements.is_file() and uid in json.loads(replacements.read_text(encoding='utf-8')):
        quiz_path=AUTHOR/'review-questions.json';quizzes=json.loads(quiz_path.read_text(encoding='utf-8')) if quiz_path.is_file() else {}
        quiz='\n\n```course-quiz\n'+json.dumps(quizzes[uid],ensure_ascii=False)+'\n```\n' if uid in quizzes else ''
        context=''
        if re.fullmatch(r'revised-[a-z0-9]+-step-\d+',uid):
            standards=json.loads((ROOT/'web/content/course-standard.json').read_text(encoding='utf-8'))['courses']
            for course in standards:
                step=next((s for s in course['steps'] if s['uid']==uid),None)
                if step:
                    graph=['flowchart LR']+[f' S{i}[{json.dumps(label,ensure_ascii=False)}]' for i,label in enumerate(step['flow'])]+[f' S{i} --> S{i+1}' for i in range(len(step['flow'])-1)]
                    context='\n\n### 接回整门课项目\n\n```course-standard\n'+json.dumps({'sku':course['sku'],'task':step['task']})+'\n```\n\n```mermaid\n'+'\n'.join(graph)+'\n```\n\n'+step['assignment']+'\n\n要留证据：'+step['evidence']+'\n\n在本课实训包中运行：\n\n```bash\npython run_course.py --task '+step['task']+'\n```\n\n本章独立包使用上文 run_chapter.py，两者对应同一机制的不同粒度。\n'
                    break
        return first+'\n\n'+START+'\n'+figure+author.read_text(encoding='utf-8').strip()+context+quiz+'\n'+END+'\n'
    opening=START+'\n'+figure+END+'\n'
    closing=START+'\n'+author.read_text(encoding='utf-8').strip()+'\n'+END+'\n'
    return first+'\n\n'+opening+'\n'+rest.lstrip()+'\n'+closing

def integrate_topics(pack,check=False):
    manifest=json.loads((AUTHOR/'manifest.json').read_text(encoding='utf-8'))
    for row in manifest['chapters']:
        if row['role']!='topic':continue
        p=ROOT/'server/content/lessons'/(row['uid']+'.md')
        old=p.read_text(encoding='utf-8');new=enhance_lesson(row['uid'],old)
        if check:assert old==new,row['uid']+' commercial text is stale'
        elif old!=new:p.write_text(new,encoding='utf-8')

def export_metadata(pack,check=False):
    manifest=json.loads((AUTHOR/'manifest.json').read_text(encoding='utf-8'));rows=[]
    for row in manifest['chapters']:
        uid=row['uid']
        if row['role']=='accepted-sample':continue
        author=AUTHOR/'chapters'/(uid+'.md');spec=AUTHOR/'labs'/(uid+'.json')
        if not author.is_file() or not spec.is_file():continue
        asset=AUTHOR/'assets'/(uid+'.json');image=row.get('figure')
        if asset.is_file():image=json.loads(asset.read_text(encoding='utf-8'))['output']
        if image and not (ROOT/'web/public'/image.lstrip('/')).is_file():image=None
        kit='/labs/chapters/'+uid+'.zip'
        if not (ROOT/'web/public'/kit.lstrip('/')).is_file():kit=None
        owners=[{'sku':c['sku'],'slug':c['slug'],'title':c['title']} for c in pack['courses'] if c['sku'] in row['courses']]
        rows.append({'uid':uid,'title':row['title'],'role':row['role'],'courses':owners,'image':image,'kit':kit,'fullKit':(ROOT/'server/storage/products/chapters'/(uid+'-full.zip')).is_file(),'caption':'本章部件、主流程与失败分支。图中算例为教学设定；以独立实验输入、实际输出及所选环境为准。'})
    rows=enrich_metadata(rows)
    path=ROOT/'web/content/chapter-delivery.json';text=json.dumps({'schema':'academy.independent-delivery.v1','chapters':rows},ensure_ascii=False,indent=2)+'\n'
    if check:assert path.read_text(encoding='utf-8')==text,'Chapter delivery metadata stale'
    else:path.write_text(text,encoding='utf-8')
    return [{'path':p.relative_to(ROOT).as_posix(),'sha256':hashlib.sha256(p.read_text(encoding='utf-8').encode()).hexdigest()} for p in sorted((AUTHOR/'chapters').glob('*.md'))]
