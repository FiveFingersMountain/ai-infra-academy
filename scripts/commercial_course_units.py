"""Author course-specific synthesis units, with explicit executable stage gates."""
import copy,json
from pathlib import Path
import commercial_fixtures as base
from commercial_fixtures_extended import planning

ROOT=Path(__file__).resolve().parents[1];AUTHOR=ROOT/'courses/commercial'

def main():
    pack=json.loads((ROOT/'server/content/academy.json').read_text(encoding='utf-8'));steps=json.loads((ROOT/'courses/standard/steps.json').read_text(encoding='utf-8'));briefs=json.loads((AUTHOR/'course-decisions.json').read_text(encoding='utf-8'));extra=json.loads((AUTHOR/'review-checks.json').read_text(encoding='utf-8'));replacements=json.loads((AUTHOR/'replacements.json').read_text(encoding='utf-8'));quizzes={}
    for course in pack['courses']:
        sku=course['sku'];b=briefs[sku];ids=[f'revised-{sku}-step-{i+1:02}' for i in range(len(steps[sku]))];title=course['title']
        table='\n'.join(f'| {i+1:02} | {pack["units"][uid]["title"]} | {step["evidence"]} |' for i,(uid,step) in enumerate(zip(ids,steps[sku])))
        table='| 顺序 | 工作环节 | 最小证据 |\n| --- | --- | --- |\n'+table
        path=' → '.join(s['task'] for s in steps[sku]);answers='\n\n'.join('### '+q+'\n\n'+a for q,a in b['questions'])
        common='\n\n'.join(['### 本课贯穿任务',b['case'],'### 一个必须能解释的例子',b['example'],'### 最终决定',b['decision'],'### 不可用其他分数抵消的边界',b['redline']])
        overview='\n\n'.join(['## 从全局目标到章节与交付',common,'### 为什么按这个顺序学习',path,'前面的产物成为后面的输入：先固定合同与材料，再运行机制实验，最后用统一证据作决定。已能独立完成先修任务者可以通过诊断缩短入门；仅看完视频不能跳过验收。',table,'### 三轮学习方式','第一轮看图并跟做，预测后运行；第二轮只读任务，在故障中定位；第三轮用未见输入迁移。学习方法服务于具体任务，不按章节数认定熟练或专家。','### 总览也有独立作业','下载本页课包，运行baseline、fault、transfer，检查学习任务依赖和声明工时。故障缺少前置节点，迁移缩紧预算，分别解释schedulable与fits_budget。图能排出顺序不保证教学效果或按时完成。','### 学完后提交什么','输入与环境、原始输出、失败、参考答案核对、独立迁移和一页决定。硬件、专家审查和真实学员效果分别记录；本机方法验证不能替代昇腾验收。',answers])
        project='\n\n'.join(['## 本课项目交付合同与逐阶段门禁',common,'### 项目链与阶段证据',table,'### 独立课包如何执行','```bash\npython run_chapter.py --case baseline --out evidence-baseline\npython run_chapter.py --case fault --out evidence-fault\npython run_chapter.py --case transfer --out evidence-transfer\n```','本页课包将本课各章基线按依赖组合执行，并沿用人工指定的字段规则；故障改动第一个阶段的输入，规则仍保持基线约定，应暴露不匹配；迁移移除一个必要阶段，应报告缺项。method_gate_passed只是教学方法门禁，不是学员、业务或硬件验收。','### 提交清单与复核顺序','先检查问题与边界，再核对环境和输入；逐条复算关键结果，保留异常、拒绝与超时；最后让另一人从新目录复现。提交README、环境清单、命令、raw目录、结果、决定、局限、SHA256清单和复核记录。','### 评分建议','机制与计量30、复现与对照25、诊断与反证25、迁移与表达20。建议80分且关键边界无违规；该量表为课程设计，不是第三方认证。硬件未提供时设备部分保持待验，不用CPU得分补齐。',answers,'### 环境更新怎么做','新增profile并保留旧版；替换服务地址、资源键、设备版本和采集器，先协议、质量与失败探针，再负载。不同环境不要混作单变量收益。'])
        review='\n\n'.join(['## 从机制回到一个有依据的决定',common,'### 闭卷重画本课主线',path,'不用框架名堆砌：每个部件写输入、处理、输出、失败与证据。再打开上文图示，标出你遗漏的因果关系。',table,'### 两个开放追问与参考解析',answers,'### 复盘课包','运行baseline检查完整机制链；fault仍用原门槛检查改变的输入；transfer缺少必要阶段。解释failed_rules与missing_stages，并指出规则检查尚未覆盖的真实风险。','### 五题之外的独立验收','自测检查概念，不替代实验。换一个未见输入，先预测、再运行、保留失败并给采用/拒绝/补测决定。请同伴只按记录复现并追问一个反例，人工意见不预填通过。'])
        for role,text in [('overview',overview),('review',review),('project',project)]:
            uid=f'standard-{sku}-project' if role=='project' else f'revised-{sku}-{role}';(AUTHOR/'chapters'/(uid+'.md')).write_text(text+'\n',encoding='utf-8')
            if role!='project':replacements[uid]={'mode':'replace-theory','reason':'Course-specific synthesis replaces disconnected legacy story/summary; original author sources retained in courses/.'}
        nodes=[{'id':uid,'hours':2,'depends':[ids[i-1]] if i else []} for i,uid in enumerate(ids)];planning(f'revised-{sku}-overview',nodes,2*len(ids)+2,'missing')
        stages=[]
        for uid in ids:
            spec=json.loads((AUTHOR/'labs'/(uid+'.json')).read_text(encoding='utf-8'));case=next(c for c in spec['cases'] if c['id']=='baseline')
            stages.append({'id':uid,'operation':case.get('operation',spec['operation']),'input':case['input'],'rules':case['checks']})
        good={'required':ids,'stages':stages};fault=copy.deepcopy(good);first=json.loads((AUTHOR/'labs'/(ids[0]+'.json')).read_text(encoding='utf-8'));bad=next(c for c in first['cases'] if c['id']=='fault');fault['stages'][0]['input']=bad['input'];fault['stages'][0]['operation']=bad.get('operation',first['operation']);transfer=copy.deepcopy(good);transfer['stages'].pop()
        for uid in [f'standard-{sku}-project',f'revised-{sku}-review']:
            base.register(uid,'journey',[base.case('baseline',good,{'method_gate_passed':True,'missing_stages':[],'hardware_acceptance':False}),base.case('fault',fault,{'method_gate_passed':False,'missing_stages':[]}),base.case('transfer',transfer,{'method_gate_passed':False,'missing_stages':[ids[-1]]})])
        # Two authored decision questions plus three technical checks; rotate answer positions.
        questions=[]
        for i,(q,a) in enumerate(b['questions']):
            choices=[a,'直接按演示成功宣布通过，无需新的证据。','先忽略当前限制，给所有情况作相同保证。'];rotation=i%3;choices=choices[rotation:]+choices[:rotation];answer=chr(65+choices.index(a))
            questions.append({'prompt':q,'options':[{'id':chr(65+j),'text':v} for j,v in enumerate(choices)],'answers':[answer],'correct':a,'wrong':{chr(65+j):'回到本课的证据、范围与独立验证，不能从演示跨越到保证。' for j,v in enumerate(choices) if v!=a}})
        for i,(q,a,w1,w2,explanation) in enumerate(extra[sku]):
            choices=[a,w1,w2];rotation=(i+1)%3;choices=choices[rotation:]+choices[:rotation];answer=chr(65+choices.index(a));questions.append({'prompt':q,'options':[{'id':chr(65+j),'text':v} for j,v in enumerate(choices)],'answers':[answer],'correct':explanation,'wrong':{chr(65+j):explanation for j,v in enumerate(choices) if v!=a}})
        if sku=='b1':
            questions[1]={'prompt':'企业试点总体验收前，哪些条件必须分别有证据？（多选）','options':[{'id':'A','text':'业务题集达到事先约定的质量与拒答门槛'},{'id':'B','text':'数据授权和租户隔离有可复核记录'},{'id':'C','text':'运行、告警、回滚及责任人完成交接'},{'id':'D','text':'演示HTTP 200且性能高，即可抵消其他缺项'}],'answers':['A','B','C'],'correct':'业务质量、授权隔离与运维交接分别验收；性能不能抵消关键缺项。','wrong':{'D':'HTTP成功与性能不能证明授权、答案质量或运维交接通过。'}}
        assert len(questions)==5;quizzes[f'revised-{sku}-review']=questions
    (AUTHOR/'replacements.json').write_text(json.dumps(replacements,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');(AUTHOR/'review-questions.json').write_text(json.dumps(quizzes,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Course syntheses:',len(briefs)*3,'; corrected quizzes:',sum(map(len,quizzes.values())))

if __name__=='__main__':main()
