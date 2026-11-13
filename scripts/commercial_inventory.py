"""Create the exhaustive chapter ledger. A file count never implies editorial acceptance."""
import hashlib
import json
import re
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
AUTHOR=ROOT/'courses/commercial'

def load(p):return json.loads(p.read_text(encoding='utf-8'))
def save(p,value):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def inventory():
    pack=load(ROOT/'server/content/academy.json');standard=load(ROOT/'web/content/course-standard.json')['courses']
    existing=load(AUTHOR/'manifest.json') if (AUTHOR/'manifest.json').exists() else {'chapters':[]}
    previous={r['uid']:r for r in existing['chapters']};rows=[];prompts=[]
    for uid,unit in pack['units'].items():
        owners=[c for c in pack['courses'] if any(uid in m['units'] for m in c['modules'])]
        role='accepted-sample' if uid.startswith('p1-lab-') else 'handbook' if uid.startswith('source-') else 'project' if uid.startswith('standard-') else 'overview' if uid.endswith('-overview') else 'review' if uid.endswith('-review') else 'main' if uid.startswith('revised-') else 'topic'
        row=previous.get(uid,{'uid':uid,'content_status':'pending','lab_status':'pending','figure_status':'pending','browser_status':'pending','editorial_status':'pending'})
        row.update(title=unit['title'],courses=[c['sku'] for c in owners],role=role)
        source=ROOT/'server/content/lessons'/(uid+'.md');body=source.read_text(encoding='utf-8')
        row.setdefault('baseline_sha256',hashlib.sha256(body.encode()).hexdigest())
        if role=='accepted-sample':
            row.update(content_status='accepted-baseline',lab_status='accepted-baseline',figure_status='accepted-baseline',browser_status='accepted-baseline',editorial_status='accepted-baseline');rows.append(row);continue
        if role=='overview':
            s=next(s for s in standard if s['sku']==owners[0]['sku']);row['figure']=s['image'];row['figure_status']='existing-course-overview'
        else:row['figure']='/images/chapters/'+uid+'-v1.png'
        rows.append(row)
        if role=='overview':continue
        plain=re.sub(r'```(?:course-standard|course-diagnostic|course-quiz)[\s\S]*?```','',body)
        plain=re.sub(r'<[^>]+>','',plain)
        # Both ends retain the practical task and acceptance conditions of long chapters.
        context=plain if len(plain)<14000 else plain[:10500]+'\n……\n'+plain[-3500:]
        title=unit['title'].replace('步骤','').replace('墙','问题')
        prompt=f'''Use case: scientific-educational / infographic-diagram.
用途：付费中文AI工程课程的章节核心技术架构图，必须有信息量、可用于教学。横向16:9，高分辨率。白底、深蓝标题、蓝色主流程、青绿虚线支撑；精致但克制的3D设备/软件部件图标，清楚的部件边界、中文短标签与编号箭头。参考专业医疗多模型架构信息图的密度与可读性；禁止装饰宇宙、科幻塔、无含义线路和只堆名词。
独立章节：{uid}。标题：{title}。所属课程：{' / '.join(c['title'] for c in owners)}。
严格根据下方本章原文设计，先识别业务输入、4–7个实际技术部件或决策步骤、数据/控制流、产物和验收。用清晰实线表示本章主链，虚线表示观测/配置/证据支持；失败或拒绝是分支而非成功链的一环。每个部件只写1–2条具体作用，保留真实技术名称、文件或参数。至少呈现一个本章关键机制或小算例，以及一个失败检查点；算例标“教学算例”。对于规划或评审章，画真实决策步骤、输入证据、责任与反馈，不画无关GPU。
参考汇编章：用课程工作流+各模块产物+查阅/运行/验收关系组织；复盘章：将关键机制、常见误判与验收证据连成一张复盘地图；项目章：画交付文件、执行链、质量门禁和复现路线；技术章：画具体部件与业务/数据流。不要把文档标题排成没有关系的目录。
严禁编造硬件型号、厂商资源键、框架版本、性能数字、客户事实、认证或“实测通过”。CUDA/NCCL与Ascend NPU/HCCL如果出现，必须分开标注适用路径，不能混成同一设备栈。时延区分客户端与服务端，事件块不是token。图只解释本章机制，未知环境不填通过。底部小字：“教学架构与方法；实际环境及结果按证据验收”。中文字体清晰，少量英文保留，避免微小密集段落。
本章原文（内容依据，不要全量照抄）：
{context}'''
        prompts.append({'uid':uid,'output':row['figure'],'prompt':prompt,'status':'pending'})
    save(AUTHOR/'manifest.json',{'schema':'academy.commercial.chapters.v1','baseline_commit':'43a9231','previous_structure_commit':'52caf5e','completion_rule':'Every non-baseline chapter individually authored, illustrated, runnable or evidence-driven, verified and reviewed. Pending means pending.','chapters':rows})
    old={r['uid']:r for r in load(AUTHOR/'image-prompts.json')['images']} if (AUTHOR/'image-prompts.json').exists() else {}
    save(AUTHOR/'image-prompts.json',{'tool':'built-in image_gen','images':[old.get(r['uid'],r) for r in prompts]})
    print(json.dumps({'units':len(rows),'accepted_sample':sum(r['role']=='accepted-sample' for r in rows),'new_chapter_images':len(prompts)},ensure_ascii=False))

if __name__=='__main__':inventory()
