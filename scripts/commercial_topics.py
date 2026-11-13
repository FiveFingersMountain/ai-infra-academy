"""Build disclosed, standalone topic workshops from authored mechanism modules."""
import json
from pathlib import Path
from commercial_fixtures_extended import inherited,planning
import commercial_fixtures as base

ROOT=Path(__file__).resolve().parents[1];AUTHOR=ROOT/'courses/commercial'

def main():
    rows=json.loads((AUTHOR/'topic-reuse.json').read_text(encoding='utf-8'))['topics'];manifest=json.loads((AUTHOR/'manifest.json').read_text(encoding='utf-8'));titles={r['uid']:r['title'] for r in manifest['chapters']}
    for uid,sources,scenario,challenge,acceptance in rows:
        parts=['## 专题独立任务：'+titles[uid],scenario,'### 本专题的交付目标',acceptance,
        '### 机制与完整实验说明','本专题与主线课程复用同一机制实验，下面嵌入完整说明供独立学习，不把重复机制计为新增原创实验。专题图、场景、迁移追问与验收目的另行设计。']
        for source in sources:
            parts+=['### 复用机制：'+titles[source],(AUTHOR/'chapters'/(source+'.md')).read_text(encoding='utf-8').replace('## 独立交付实训：','### 机制：',1)]
        parts+=['### 本专题迁移题',challenge,'先独立预测，再运行本专题课包的baseline、fault与transfer。复用机制的参考答案只覆盖教学输入；新场景须提交自己的证据和决定。','### 专题验收',acceptance+' 以原始结果为依据，补齐环境、命令、失败、反证、结论和局限；没有执行的设备项继续待验。']
        (AUTHOR/'chapters'/(uid+'.md')).write_text('\n\n'.join(parts)+'\n',encoding='utf-8');inherited(uid,sources[0])
    c=base.case
    planning('profiling',[{'id':'data','hours':2},{'id':'compute','hours':6,'depends':['data']},{'id':'communicate','hours':2,'depends':['compute']},{'id':'result','hours':1,'depends':['communicate']}],15)
    tools={'allowed':['retrieve','calculate'],'budget':2,'calls':[{'tool':'retrieve','cost':1},{'tool':'calculate','cost':1}]}
    base.register('agent-boundary','tools',[c('baseline',tools,{'spent':2,'external_calls_made':False,'calls.1.status':'allowed-not-executed'}),c('fault',{**tools,'calls':[{'tool':'delete','cost':1,'side_effect':True}]},{'spent':0,'calls.0.reason':'tool-not-allowed'}),c('transfer',{**tools,'budget':1},{'spent':1,'calls.1.reason':'budget-exhausted'})])
    graph={'tenant':'a','start':'company-a','max_hops':2,'nodes':[{'id':'company-a','tenant':'public'},{'id':'company-b','tenant':'a'},{'id':'product-x','tenant':'a'}],'edges':[{'from':'company-a','to':'company-b','source':'ownership:v1:p2'},{'from':'company-b','to':'product-x','source':'catalog:v2:p4'}]}
    media={'assets':[{'id':'figure','kind':'image','document':'catalog','version':'v2','page':4,'region':[0,0,100,100]}]}
    good={'graph':graph,'tools':tools,'media':media};bad=json.loads(json.dumps(good));bad['graph']['edges'][1].pop('source');bad['tools']['calls']=[{'tool':'delete','cost':1}];bad['media']['assets'][0].pop('page')
    transfer=json.loads(json.dumps(good));transfer['graph']['tenant']='b';transfer['tools']['budget']=1;transfer['media']={'assets':[{'id':'clip','kind':'video','document':'demo','version':'v1','start_s':5,'end_s':3}]}
    base.register('rag-11','advanced_rag',[c('baseline',good,{'graph.reachable':['company-a','company-b','product-x'],'tools.spent':2,'media.unlocalizable':0,'models_executed':False}),c('fault',bad,{'graph.reachable':['company-a','company-b'],'tools.calls.0.reason':'tool-not-allowed','media.unlocalizable':1}),c('transfer',transfer,{'graph.reachable':['company-a'],'tools.calls.1.reason':'budget-exhausted','media.unlocalizable':1})])
    inherited('rag-12','revised-rag-step-08')
    planning('rag-13',[{'id':'question','hours':1},{'id':'read-source','hours':2,'depends':['question']},{'id':'baseline','hours':2,'depends':['read-source']},{'id':'controlled-change','hours':3,'depends':['baseline']},{'id':'review','hours':1,'depends':['controlled-change']}],12,'missing')
    expected={r['uid'] for r in manifest['chapters'] if r['role']=='topic'};actual={r[0] for r in rows}|{'profiling','agent-boundary','rag-11','rag-12','rag-13'};assert expected==actual,(expected-actual,actual-expected)
    print('Standalone topics:',len(actual))

if __name__=='__main__':main()
