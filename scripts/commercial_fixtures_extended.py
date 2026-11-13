"""Individually specified beginner, portfolio, planning and transport cases."""
import copy,json
import commercial_fixtures as base

def inherited(uid,source):
    spec=json.loads((base.LABS/(source+'.json')).read_text(encoding='utf-8'));spec['uid']=uid
    spec['reuse']={'source':source,'reason':'Same mechanism deliberately revisited with course-specific interpretation; not claimed as a new engine implementation.'}
    (base.LABS/(uid+'.json')).write_text(json.dumps(spec,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def planning(uid,nodes,budget=20,kind='cycle'):
    c=base.case;good={'nodes':nodes,'budget_hours':budget};bad=copy.deepcopy(good)
    if kind=='missing':bad['nodes'][-1].setdefault('depends',[]).append('undefined-safety-test');expected={'schedulable':False,'missing_dependencies':['undefined-safety-test']}
    else:bad['nodes'][0]['depends']=[nodes[-1]['id']];expected={'schedulable':False}
    total=sum(n['hours'] for n in nodes)
    base.register(uid,'plan',[c('baseline',good,{'schedulable':True,'serial_hours':total,'fits_budget':True}),c('fault',bad,expected),c('transfer',{**good,'budget_hours':total-1},{'schedulable':True,'fits_budget':False})])

def bundle(uid,files,required,removed):
    c=base.case;p={'files':files,'required':required}
    base.register(uid,'evidence',[c('baseline',p,{'integrity_ok':True,'authenticity_proven':False}),c('fault',{**p,'remove':removed},{'integrity_ok':False,'missing':[removed]}),c('transfer',{**p,'tamper':removed},{'integrity_ok':False,'mismatched':[removed]})])

def main():
    for fn in [base.u2,base.rag,base.p1,base.p2,base.p3,base.p4]:fn()
    for n,source in {1:'revised-p2-step-01',2:'revised-p2-step-03',3:'revised-p1-step-03',4:'revised-p1-step-05',5:'revised-p1-step-06',6:'revised-p2-step-04',7:'revised-p3-step-07'}.items():inherited(f'revised-u3-step-{n:02}',source)
    c=base.case
    time={'start':0,'end':.6,'completion_tokens':4,'events':[{'time':.1,'role':'assistant'},{'time':.2,'text':'A'},{'time':.5,'text':'BCD'}]}
    base.register('revised-fieldguide-step-01','timeline',[c('baseline',time,{'ttft_s':.2,'end_to_end_s':.6,'text_events':2,'per_token_itl_observed':False}),c('fault',{**time,'events':[{'time':.1,'role':'assistant'}]},{'ttft_s':None,'empty_output':True}),c('transfer',{**time,'events':[{'time':.1,'role':'assistant'},{'time':.3,'text':'A'},{'time':.5,'text':'BCD'}]},{'ttft_s':.3,'server_prefill_time_proven':False})])
    for n,source in {2:'revised-p2-step-02',3:'revised-p1-step-03',6:'revised-p1-step-01',7:'revised-u2-step-06',8:'revised-p2-step-02',9:'revised-p2-step-05',10:'revised-p1-step-08'}.items():inherited(f'revised-fieldguide-step-{n:02}',source)
    role={'choices':[{'delta':{'role':'assistant'}}]};a={'choices':[{'delta':{'content':'one'}}]};b={'choices':[{'delta':{'content':'two'}}]};usage={'choices':[],'usage':{'completion_tokens':6}}
    base.register('revised-fieldguide-step-04','stream',[c('baseline',{'frames':[role,a,b,usage]},{'text_events':2,'completion_tokens':6,'done_received':True,'empty_output':False,'model_executed':False}),c('fault',{'frames':[role,usage]},{'text_events':0,'ttft_s':None,'empty_output':True}),c('transfer',{'frames':[usage,role,a,b]},{'text_events':2,'completion_tokens':6,'done_received':True})])
    base.register('revised-fieldguide-step-05','stream',[c('baseline',{'frames':[role,a,b,usage]},{'text_events':2,'completion_tokens':6,'per_token_itl_observed':False}),c('fault',{'frames':[role,a,usage]},{'text_events':1,'estimated_mean_tpot_s':None}),c('transfer',{'frames':[role,a,b]},{'text_events':2,'completion_tokens':None,'estimated_mean_tpot_s':None})])
    base.register('revised-g2-step-01','terminal',[c('baseline',{}, {'exit_code':0,'stdout':'course-input','missing_file':False}),c('fault',{'other_cwd':True},{'missing_file':True}),c('transfer',{'other_cwd':True,'absolute':True},{'exit_code':0,'stdout':'course-input','absolute_argument':True})])
    base.register('revised-g2-step-02','git',[c('baseline',{}, {'staged_matches_worktree':True,'committed_matches_stage':True,'dirty':False}),c('fault',{'edit_after_stage':True},{'staged_matches_worktree':False,'committed_matches_stage':True,'dirty':True}),c('transfer',{'second_file':True},{'tracked_files':['answer.txt','notes.txt'],'global_config_modified':False,'remote_contacted':False})])
    docs=[{'id':'policy-a','tenant':'a','text':'makeup exam policy','facts':{'policy':'Submit the public application form'}},{'id':'private-b','tenant':'b','text':'makeup exam policy makeup exam','facts':{'policy':'PRIVATE-TENANT-B'}}]
    p={'tenant':'a','query':'makeup exam','documents':docs,'tokenizer':'words','k':3,'field':'policy'}
    base.register('revised-g2-step-03','qa_pipeline',[c('baseline',{**p,'documents':docs[:1]},{'decision':'cited-answer','citation':'policy-a','model_executed':False}),c('fault',{**p,'query':'rocket fuel'},{'decision':'refuse-no-evidence','citation':None}),c('transfer',p,{'citation':'policy-a','retrieval.visible_ids':['policy-a'],'authorization_before_ranking':True})])
    bundle('revised-g2-step-04',{'README.md':'commands and declared scope','input.json':'fixed question','output.json':'cited response','explanation.md':'success failure and limits'},['README.md','input.json','output.json','explanation.md'],'input.json')
    for sku in ['g1','u1']:
        nodes=[{'id':'terminal','hours':2},{'id':'files','hours':3,'depends':['terminal']},{'id':'question-answer','hours':4,'depends':['files']},{'id':'review','hours':1,'depends':['question-answer']}]
        if sku=='g1':planning('revised-g1-step-01',nodes,12,'missing')
        else:
            fields=['task','input','output','quality','time','owner'];contract={'task':'fixed-workload comparison','input':'frozen question set','output':'raw records and decision','quality':'no unauthorized evidence','time':'12 hours','owner':'learner'}
            base.register('revised-u1-step-01','contract',[c('baseline',{'required':fields,'contract':contract},{'missing':[],'production_approved':False}),c('fault',{'required':fields,'contract':{k:v for k,v in contract.items() if k not in ['quality','time']}},{'missing':['quality','time']}),c('transfer',{'required':fields,'contract':{k:v for k,v in contract.items() if k!='output'}},{'missing':['output']})])
        names={'g1':{'syllabus.md':'dated course requirements','task.md':'actual trial record','resources.md':'time and prerequisites'},'u1':{'portfolio.md':'reproducible task','incident.md':'failure with trace','migration.md':'new input contract'}}[sku]
        removed='task.md' if sku=='g1' else 'incident.md';bundle(f'revised-{sku}-step-02',names,list(names),removed)
        route_b=[{'id':'foundation','hours':4},{'id':'implementation','hours':4,'depends':['foundation']},{'id':'experiment','hours':4,'depends':['implementation']},{'id':'review','hours':2,'depends':['experiment']}]
        base.register(f'revised-{sku}-step-03','plan',[c('baseline',{'nodes':nodes,'budget_hours':12},{'serial_hours':10,'fits_budget':True}),c('fault',{'nodes':route_b,'budget_hours':12},{'serial_hours':14,'fits_budget':False}),c('transfer',{'nodes':route_b,'budget_hours':16},{'serial_hours':14,'fits_budget':True})])
        planning(f'revised-{sku}-step-04',nodes,12)
    planning('revised-u4-step-01',[{'id':'sources','hours':2},{'id':'baseline','hours':4,'depends':['sources']},{'id':'controlled-change','hours':4,'depends':['baseline']},{'id':'review','hours':2,'depends':['controlled-change']}],16,'missing')
    paired={'baseline':[2,4,6,8],'candidate':[3,5,7,9],'tuning_ids':['a','b'],'holdout_ids':['c','d'],'seed':42}
    base.register('revised-u4-step-02','research',[c('baseline',paired,{'paired_count':4,'mean_difference':1,'interval_95_percentile':[1,1],'leakage_detected':False}),c('fault',{**paired,'holdout_ids':['b','c']},{'leakage_detected':True,'tuning_holdout_overlap':['b']}),c('transfer',{**paired,'candidate':[0,6,4,10]},{'mean_difference':0,'causality_proven':False})])
    planning('revised-u4-step-03',[{'id':'environment','hours':3},{'id':'baseline','hours':4,'depends':['environment']},{'id':'quality','hours':3,'depends':['baseline']},{'id':'report','hours':2,'depends':['quality']}],16)
    bundle('revised-u4-step-04',{'README.md':'reproduction','raw.json':'all paired rows','environment.json':'declared scope','review.md':'counterexamples and limits'},['README.md','raw.json','environment.json','review.md'],'raw.json')
    fields=['input','output','quality','deadline','owner','authorization'];contract={'input':'authorized policy documents','output':'bounded pilot','quality':'frozen question and access checks','deadline':'agreed pilot window','owner':'named acceptance lead','authorization':'public teaching inputs only'}
    base.register('revised-b1-step-01','contract',[c('baseline',{'required':fields,'contract':contract},{'missing':[],'production_approved':False}),c('fault',{'required':fields,'contract':{k:v for k,v in contract.items() if k not in ['quality','owner']}},{'missing':['quality','owner']}),c('transfer',{'required':fields,'contract':{k:v for k,v in contract.items() if k!='authorization'}},{'missing':['authorization']})])
    planning('revised-b1-step-02',[{'id':'environment','hours':3},{'id':'baseline','hours':5,'depends':['environment']},{'id':'pilot','hours':6,'depends':['baseline']},{'id':'rollback','hours':3,'depends':['pilot']},{'id':'handover','hours':3,'depends':['rollback']}],24,'missing')
    bundle('revised-b1-step-03',{'raw.json':'all attempts','quality.json':'answer refusal isolation','rollback.md':'verified recovery steps','environment.json':'pending Ascend measurements'},['raw.json','quality.json','rollback.md','environment.json'],'rollback.md')
    print('Authored fixtures:',len(list(base.LABS.glob('*.json'))))

if __name__=='__main__':main()
