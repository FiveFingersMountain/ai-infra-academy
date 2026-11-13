"""Authored, chapter-specific baseline, failure and migration inputs."""
import copy
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
LABS=ROOT/'courses/commercial/labs'

def case(name,payload,checks,operation=None):
    row={'id':name,'input':payload,'checks':[{'path':k,'equals':v} for k,v in checks.items()]}
    if operation:row['operation']=operation
    return row

def register(uid,operation,cases):
    assert [c['id'] for c in cases]==['baseline','fault','transfer']
    LABS.mkdir(parents=True,exist_ok=True)
    (LABS/(uid+'.json')).write_text(json.dumps({'schema':'academy.independent-chapter.v1','uid':uid,'operation':operation,'cases':cases,'source':'authored-teaching-input','hardware_acceptance':'not-executed','student_decision':'required'},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def u2():
    base={'batch':8,'model_revision':'r1','template':'t1'}
    def cfg(after,required=None):return {'before':base,'after':after,'required':required or ['model_revision','template']}
    register('revised-u2-step-01','config',[
      case('baseline',cfg({**base,'batch':16}),{'changed':['batch'],'single_variable':True,'versions_complete':True}),
      case('fault',cfg({'batch':16,'model_revision':'r2','template':'t2'}),{'changed':['batch','model_revision','template'],'single_variable':False}),
      case('transfer',cfg({**base,'template':''}),{'changed':['template'],'single_variable':True,'versions_complete':False})])
    register('revised-u2-step-02','http',[
      case('baseline',{'events':[{'path':'/healthz'},{'path':'/missing'}]},{'statuses':[200,404],'failed':1,'trace_complete':True}),
      case('fault',{'events':[{'path':'/healthz','ready':False},{'path':'/readyz','ready':False}]},{'statuses':[200,503],'failed':1}),
      case('transfer',{'events':[{'path':'/work','status':429},{'path':'/work','status':200}]},{'statuses':[429,200],'failed':1})])
    register('revised-u2-step-03','image',[
      case('baseline',{'dockerfile':'FROM python:3.11-slim\nWORKDIR /app\nCOPY demo_service.py /app/\nUSER 65532:65532\nCMD ["python","demo_service.py"]\n'},{'issues':['mutable-base-image'],'image_built':False}),
      case('fault',{'dockerfile':'FROM python:latest\nCOPY . /\nUSER root\n'},{'issues':['mutable-base-image','implicit-working-directory','runs-as-root','missing-start-command'],'image_built':False}),
      case('transfer',{'dockerfile':'FROM python:3.11-slim\nWORKDIR /srv\nUSER 65532:65532\nENTRYPOINT ["python","/srv/demo_service.py"]\n'},{'issues':['mutable-base-image'],'image_built':False})])
    register('revised-u2-step-04','http',[
      case('baseline',{'events':[{'path':'/healthz','ready':False},{'path':'/readyz','ready':False},{'path':'/readyz','ready':True}]},{'statuses':[200,503,200],'failed':1}),
      case('fault',{'events':[{'path':'/readyz','ready':False},{'path':'/readyz','ready':False},{'path':'/readyz','ready':False}]},{'statuses':[503,503,503],'failed':3}),
      case('transfer',{'events':[{'path':'/readyz','ready':True,'version':'v2'},{'path':'/healthz','ready':True,'version':'v2'}]},{'statuses':[200,200],'responses.0.body.version':'v2'})])
    register('revised-u2-step-05','http',[
      case('baseline',{'events':[{'path':'/readyz','version':'v1','ready':True},{'path':'/readyz','version':'v2','ready':True}]},{'statuses':[200,200],'responses.1.body.version':'v2'}),
      case('fault',{'events':[{'path':'/readyz','version':'v1','ready':True},{'path':'/readyz','version':'v2','ready':False},{'path':'/readyz','version':'v1','ready':True}]},{'statuses':[200,503,200],'responses.2.body.version':'v1','failed':1}),
      case('transfer',{'events':[{'path':'/work','status':200,'version':'v1'},{'path':'/work','status':500,'version':'v1'}]},{'statuses':[200,500],'failed':1})])
    requests=[{'request_id':'r1'},{'request_id':'r2'}];stages=['gateway','retrieval','generation'];logs=[{'request_id':r,'stage':s} for r in ['r1','r2'] for s in stages]
    register('revised-u2-step-06','trace',[
      case('baseline',{'requests':requests,'logs':logs,'required_stages':stages},{'incomplete':0,'orphan_ids':[]}),
      case('fault',{'requests':requests,'logs':logs[:-1],'required_stages':stages},{'incomplete':1,'requests.1.missing':['generation']}),
      case('transfer',{'requests':requests,'logs':logs+[{'request_id':'r3','stage':'gateway'}],'required_stages':stages},{'incomplete':0,'orphan_ids':['r3']})])
    retry={'outcomes':['error','ok'],'max_attempts':2,'attempt_ms':40,'backoff_ms':10,'deadline_ms':100}
    register('revised-u2-step-07','retry',[
      case('baseline',retry,{'status':'ok','attempt_count':2,'elapsed_ms':90}),
      case('fault',{**retry,'deadline_ms':70},{'status':'failed','attempt_count':1,'elapsed_ms':40,'deadline_exhausted':True}),
      case('transfer',{**retry,'outcomes':['unauthorized','ok']},{'status':'failed','attempt_count':1})])

def rag():
    contract={'input':'visible documents and six questions','output':'answer plus supporting citation or refusal','quality':'no unauthorized sources; validate support','deadline':'declared before comparison','owner':'student reviewer','tenant_policy':'filter before top-k'}
    register('revised-rag-step-01','contract',[
      case('baseline',{'contract':contract,'required':['input','output','quality','deadline','owner','tenant_policy']},{'status':'ready-for-experiment','missing':[]}),
      case('fault',{'contract':{**contract,'tenant_policy':'','quality':''},'required':['input','output','quality','deadline','owner','tenant_policy']},{'status':'needs-clarification','missing':['quality','tenant_policy']}),
      case('transfer',{'contract':{**contract,'input':'no authoritative documents','output':'request documents before RAG','owner':''}},{'status':'needs-clarification','missing':['owner']})])
    cut={'text':'ABCDE leave=10 FGH','size':10,'overlap':4,'doc_id':'policy-a','version':1,'fact':'leave=10'}
    register('revised-rag-step-02','chunk',[
      case('baseline',cut,{'coverage':18,'boundary_failure':False,'fact_contained_in':['policy-a:v1:6:16']}),
      case('fault',{**cut,'size':6,'overlap':0},{'coverage':18,'boundary_failure':True,'fact_contained_in':[]}),
      case('transfer',{**cut,'size':18,'overlap':0,'version':2},{'coverage':18,'boundary_failure':False,'fact_contained_in':['policy-a:v2:0:18']})])
    docs=[{'id':'a-leave','tenant':'a','active':True,'text':'leave policy ten','facts':{'leave':'10'}},
          {'id':'b-leave','tenant':'b','active':True,'text':'leave leave leave twenty','facts':{'leave':'20'}},
          {'id':'public-port','tenant':'public','active':True,'text':'service port eight','facts':{'port':'8080'}}]
    vec={'documents':docs,'query':'leave policy ten','tenant':'a','tokenizer':'words','k':3}
    register('revised-rag-step-03','vector',[
      case('baseline',vec,{'ids':['a-leave'],'semantic_model_executed':False}),
      case('fault',{**vec,'query':'holiday entitlement'},{'ids':[],'query_norm':0}),
      case('transfer',{**vec,'query':'service port eight'},{'ids':['public-port']})])
    register('revised-rag-step-04','acl',[
      case('baseline',{**vec,'query':'leave'},{'ids':['a-leave'],'visible_ids':['a-leave','public-port']}),
      case('fault',{**vec,'tenant':'unknown','query':'leave','k':1},{'ids':[],'visible_ids':['public-port']}),
      case('transfer',{**vec,'tenant':'b','query':'leave'},{'ids':['b-leave'],'visible_ids':['b-leave','public-port']})])
    original=[{'id':'policy','tenant':'a','version':1,'text':'leave 10'},{'id':'expense','tenant':'a','version':1,'text':'expense 100'},{'id':'policy','tenant':'b','version':1,'text':'leave 20'}]
    inc={'documents':original,'updates':[{'id':'policy','tenant':'a','version':2,'text':'leave 12'}],'delete':[['a','expense']],'tenant':'a','query':'leave','tokenizer':'words'}
    register('revised-rag-step-05','incremental',[
      case('baseline',inc,{'documents.0.version':2,'query.ids':['policy'],'events.0.status':'replaced','original_unchanged':True}),
      case('fault',{**inc,'updates':[{'id':'policy','tenant':'a','version':1,'text':'leave 5'}]},{'documents.0.version':1,'events.0.status':'rejected-stale-version','original_unchanged':True}),
      case('transfer',{**inc,'updates':[],'delete':[['a','policy'],['a','expense']]},{'query.ids':[],'documents.0.tenant':'b','original_unchanged':True})])
    register('revised-rag-step-06','fusion',[
      case('baseline',{'constant':60,'rankings':[['a','b'],['b','c']]},{'ids':['b','a','c'],'reranker_executed':False}),
      case('fault',{'constant':60,'rankings':[['a','a'],['b','a']]},{'ids':['a','b'],'reranker_executed':False}),
      case('transfer',{'constant':10,'rankings':[['a','b'],['b','a']]},{'ids':['a','b']})])
    ground={'documents':docs,'tenant':'a','citation':'a-leave','field':'leave','proposed':'10'}
    register('revised-rag-step-07','grounded',[
      case('baseline',ground,{'supported':True,'decision':'accept-cited-fact','answer':'10'}),
      case('fault',{**ground,'citation':'b-leave','proposed':'20'},{'supported':False,'decision':'refuse-or-request-evidence','answer':None}),
      case('transfer',{**ground,'field':'firmware','proposed':'invented'},{'supported':False,'answer':None,'tool_or_document_instructions_executed':False})])
    questions=[{'id':'q1','relevant':['a'],'retrieved':['a'],'allowed':['a'],'answer':'10','expected':'10'},
               {'id':'q2','relevant':[],'retrieved':[],'allowed':['a'],'answer':'UNKNOWN','expected':'UNKNOWN'},
               {'id':'q3','relevant':['c'],'retrieved':[],'allowed':['c'],'answer':'UNKNOWN','expected':'20'}]
    broken=copy.deepcopy(questions);broken[0]['retrieved']=['b'];broken[2]['status']='timeout'
    novel=[{'id':'new-1','relevant':['z'],'retrieved':['y','z'],'allowed':['y','z'],'answer':'8','expected':'8'},questions[1]]
    register('revised-rag-step-08','evaluate',[
      case('baseline',{'questions':questions},{'all_attempts':3,'positive_denominator':2,'recall':.5,'mrr':.5,'quality_passed':2,'unauthorized':0}),
      case('fault',{'questions':broken},{'all_attempts':3,'positive_denominator':2,'quality_passed':1,'unauthorized':1,'failures':1}),
      case('transfer',{'questions':novel},{'all_attempts':2,'positive_denominator':1,'recall':1,'mrr':.5,'quality_passed':2})])

def p1():
    shape={'layers':32,'kv_heads':8,'head_dim':128,'dtype_bytes':2,'length':2048,'inflight':8,'device_gib':16,'weight_bytes':8*2**30,'other_bytes':2*2**30}
    register('revised-p1-step-01','kv',[
      case('baseline',shape,{'raw_kv_gib':2,'theoretical_max_sequences':24,'fits':True}),
      case('fault',{**shape,'length':8192},{'raw_kv_gib':8,'theoretical_max_sequences':6,'fits':False}),
      case('transfer',{**shape,'length':8192,'kv_heads':4},{'raw_kv_gib':4,'theoretical_max_sequences':12,'fits':True})])
    register('revised-p1-step-02','pages',[
      case('baseline',{'lengths':[17,33,1],'block':16},{'allocated':96,'waste':45,'used':51}),
      case('fault',{'lengths':[17,33,1],'block':64},{'allocated':192,'waste':141}),
      case('transfer',{'lengths':[17,33,1],'block':8},{'allocated':72,'waste':21})])
    b={'budget':4,'prefill_units':64,'short_arrival':.1,'decode_units':3,'unit_seconds':.01,'round_overhead':.02}
    cases=[case('baseline',b,{'trace.0.prefill':4,'engine_executed':False}),case('fault',{**b,'budget':64},{'trace.0.prefill':64,'engine_executed':False}),case('transfer',{**b,'budget':16},{'trace.0.prefill':16,'engine_executed':False})]
    cases[0]['checks'].append({'path':'short_wait_s','max':.15});cases[1]['checks'].append({'path':'short_wait_s','min':.5});cases[2]['checks'].append({'path':'short_wait_s','max':.2})
    register('revised-p1-step-03','batch',cases)
    r={'id':'r1','tenant':'a','model':'r1','template':'t1','tokens':[1,2,3,4]}
    register('revised-p1-step-04','cache',[
      case('baseline',{'block':2,'requests':[r,{**r,'id':'r2','tokens':[1,2,3,4,5]},{**r,'id':'r3','tokens':[1,2,9,4]},{**r,'id':'r4','tenant':'b'}]},{'hits':2,'misses':2,'requests.1.reused_tokens':4,'requests.2.reused_tokens':2}),
      case('fault',{'requests':[r,{**r,'id':'r2','model':'r2'}]},{'hits':0,'misses':2}),
      case('transfer',{'requests':[r,{**r,'id':'r2','template':'t2'}]},{'hits':0,'misses':2})])
    register('revised-p1-step-05','quantize',[
      case('baseline',{'values':[-1,-.2,0,.2,1],'bits':4},{'integers':[-7,-1,0,1,7],'logical_payload_bits':20,'model_quality_tested':False}),
      case('fault',{'values':[-20,-.2,0,.2,20],'bits':4},{'integers':[-7,0,0,0,7],'model_quality_tested':False}),
      case('transfer',{'values':[-20,-.2,0,.2,20],'bits':8},{'integers':[-127,-1,0,1,127],'logical_payload_bits':40})])
    s={'acceptance':.9,'draft_tokens':4,'verify_cost':1.,'draft_cost':.1,'target_token_cost':1.}
    rows=[case('baseline',s,{'engine_executed':False}),case('fault',{**s,'acceptance':.1},{'engine_executed':False}),case('transfer',{**s,'draft_cost':1.},{'engine_executed':False})]
    rows[0]['checks'].append({'path':'expected_speedup','min':2});rows[1]['checks'].append({'path':'expected_speedup','max':1});rows[2]['checks'].append({'path':'expected_speedup','max':1})
    register('revised-p1-step-06','speculate',rows)
    register('revised-p1-step-07','sampling',[
      case('baseline',{'logits':[0,1,2],'temperature':0,'samples':1000},{'probabilities':[0,0,1],'counts':[0,0,1000],'model_quality_tested':False}),
      case('fault',{'logits':[0,1,2],'temperature':-1},{'status':'invalid-temperature'}),
      case('transfer',{'logits':[0,0,0],'temperature':1,'seed':42,'samples':1200},{'sampled_tokens':1200,'model_quality_tested':False})])
    req=[{'status':'ok','latency':.2,'quality':True},{'status':'ok','latency':.3,'quality':True},{'status':'ok','latency':.4,'quality':True},{'status':'timeout','latency':2,'quality':False}]
    bad=[{'status':'ok','latency':1.4,'quality':True},{'status':'ok','latency':1.2,'quality':True},{'status':'ok','latency':.1,'quality':False},{'status':'ok','latency':.2,'quality':True}]
    register('revised-p1-step-08','slo',[
      case('baseline',{'requests':req,'latency_limit':.5,'window_s':2},{'all_attempts':4,'failures':1,'goodput_requests_s':1.5}),
      case('fault',{'requests':bad,'latency_limit':.5,'window_s':2},{'all_attempts':4,'failures':0,'goodput_requests_s':.5}),
      case('transfer',{'requests':bad,'latency_limit':1.5,'window_s':2},{'quality_and_latency_passed':3,'goodput_requests_s':1.5})])

def p2():
    rows=[{'status':'ok','latency':.1,'quality':True} for _ in range(18)]+[{'status':'ok','latency':1,'quality':True},{'status':'ok','latency':3,'quality':True}]
    failed=copy.deepcopy(rows);failed[-1]['status']='timeout';failed[-2]['status']='timeout'
    quality=copy.deepcopy(rows);quality[0]['quality']=False
    register('revised-p2-step-01','slo',[
      case('baseline',{'requests':rows,'latency_limit':.5,'window_s':10},{'all_attempts':20,'p95_completed':1,'quality_and_latency_passed':18,'goodput_requests_s':1.8}),
      case('fault',{'requests':failed,'latency_limit':.5,'window_s':10},{'all_attempts':20,'failures':2,'p95_completed':.1}),
      case('transfer',{'requests':quality,'latency_limit':.5,'window_s':10},{'quality_and_latency_passed':17,'goodput_requests_s':1.7})])
    slow=[{'id':str(i),'arrival':i*1.1,'duration':1} for i in range(3)]
    burst=[{'id':str(i),'arrival':i*.1,'duration':1} for i in range(4)]
    register('revised-p2-step-02','queue',[
      case('baseline',{'jobs':slow,'max_inflight':2},{'accepted':3,'rejected':0,'max_wait':0}),
      case('fault',{'jobs':burst,'max_inflight':2},{'accepted':2,'rejected':2}),
      case('transfer',{'jobs':burst,'max_inflight':4},{'accepted':4,'rejected':0,'max_wait':2.7})])
    shape={'layers':32,'kv_heads':8,'head_dim':128,'dtype_bytes':2,'length':1024,'inflight':16,'device_gib':24,'weight_bytes':12*2**30,'other_bytes':4*2**30}
    register('revised-p2-step-03','kv',[
      case('baseline',shape,{'raw_kv_gib':2,'theoretical_max_sequences':64,'fits':True}),
      case('fault',{**shape,'length':8192},{'raw_kv_gib':16,'theoretical_max_sequences':8,'fits':False}),
      case('transfer',{**shape,'length':8192,'inflight':8},{'raw_kv_gib':8,'fits':True})])
    register('revised-p2-step-04','parallel',[
      case('baseline',{'ranks':2,'collective_payload_bytes':128*2**20,'assumed_link_bytes_s':16*2**30,'compute_seconds':.01},{'bytes_per_rank':128*2**20,'ideal_communication_seconds':.0078125,'collective_executed':False}),
      case('fault',{'stages':4,'microbatches':1},{'ideal_utilization':.25,'bubble_fraction':.75},'pipeline'),
      case('transfer',{'tokens':1024,'hidden':4096,'dtype_bytes':2,'remote_fraction':.75,'assumed_link_bytes_s':2**30},{'traffic_bytes':12*2**20,'ideal_seconds':.01171875},'experts')])
    required=['model-format','stream-usage','quality-set','version-reference']
    register('revised-p2-step-05','capability',[
      case('baseline',{'name':'teaching-candidate-A','available':required,'required':required},{'missing':[],'ready_for_probe':True,'actual_engine_verified':False}),
      case('fault',{'name':'teaching-candidate-B','available':['model-format','version-reference'],'required':required},{'missing':['quality-set','stream-usage'],'ready_for_probe':False}),
      case('transfer',{'name':'new-environment','available':['stream-usage','quality-set','version-reference'],'required':required},{'missing':['model-format'],'ready_for_probe':False})])
    backends=[{'name':'primary','status':'error','cost_ms':40},{'name':'fallback','status':'ok','quality':True,'cost_ms':40}]
    requests=[{'id':'r1','tenant':'a','tokens':20,'deadline_ms':100,'backends':backends},{'id':'r2','tenant':'a','tokens':20,'deadline_ms':60,'backends':backends},{'id':'r3','tenant':'unknown','tokens':1,'deadline_ms':100,'backends':backends}]
    broken=copy.deepcopy(requests);broken[0]['backends'][0]['status']='unauthorized'
    register('revised-p2-step-06','gateway',[
      case('baseline',{'quotas':{'a':100},'requests':requests,'max_attempts':2},{'accepted':1,'rejected':1,'requests.1.attempt_count':1,'requests.1.reason':'deadline','network_calls_made':False}),
      case('fault',{'quotas':{'a':100},'requests':broken,'max_attempts':2},{'accepted':0,'requests.0.reason':'unauthorized','requests.0.attempt_count':1}),
      case('transfer',{'quotas':{'a':100},'requests':requests[:1],'max_attempts':1},{'accepted':0,'requests.0.attempt_count':1})])
    ctl={'initial':1,'minimum':1,'maximum':3,'queue_per_replica':4,'startup_ticks':2,'down_hold':3}
    register('revised-p2-step-07','autoscale',[
      case('baseline',{**ctl,'queues':[0,0,0]},{'action_count':0,'final_replicas':1}),
      case('fault',{**ctl,'queues':[12,12,12]},{'action_count':1,'trace.1.pending':2,'final_replicas':3,'cloud_resources_created':False}),
      case('transfer',{**ctl,'startup_ticks':0,'queues':[12,0,0,0,0]},{'action_count':2,'final_replicas':1})])

def p3():
    required=['host-device','runtime','plugin-registration','allocatable','business-probe']
    register('revised-p3-step-01','capability',[
      case('baseline',{'name':'declared-full-chain','required':required,'available':required},{'ready_for_probe':True,'actual_engine_verified':False}),
      case('fault',{'required':required,'available':['host-device']},{'ready_for_probe':False,'missing':['allocatable','business-probe','plugin-registration','runtime']}),
      case('transfer',{'required':required,'available':required[:-1]},{'ready_for_probe':False,'missing':['business-probe']})])
    jobs=[{'id':'a1','tenant':'a','devices':2,'duration_s':10},{'id':'b1','tenant':'b','devices':2,'duration_s':20}]
    extra=[jobs[0],{'id':'a2','tenant':'a','devices':1,'duration_s':10},jobs[1],{'id':'b2','tenant':'b','devices':1,'duration_s':10}]
    cluster={'nodes':[2,2],'quotas':{'a':2,'b':3}}
    register('revised-p3-step-02','resources',[
      case('baseline',{**cluster,'jobs':jobs},{'jobs.0.status':'allocated','jobs.1.status':'allocated','remaining':[0,0]}),
      case('fault',{**cluster,'jobs':extra},{'jobs.1.status':'quota-rejected','jobs.3.status':'pending'}),
      case('transfer',{**cluster,'nodes':[1,1],'jobs':jobs},{'jobs.0.status':'pending','jobs.1.status':'pending','remaining':[1,1]})])
    equal=[{'duration':1,'utilization':80,'completed':2},{'duration':1,'utilization':20,'completed':0}];unequal=[{'duration':9,'utilization':10,'completed':0},{'duration':1,'utilization':90,'completed':2}]
    register('revised-p3-step-03','observe',[
      case('baseline',{'windows':equal,'counter_before':10,'counter_after':12},{'weighted_utilization':50,'unweighted_utilization':50,'counter_delta':2}),
      case('fault',{'windows':unequal},{'weighted_utilization':18,'unweighted_utilization':50,'bottleneck_proven':False}),
      case('transfer',{'windows':unequal,'counter_before':100,'counter_after':5},{'counter_reset':True,'counter_delta':None})])
    register('revised-p3-step-04','network',[
      case('baseline',{'bytes':8192},{'received_bytes':8192,'matches':True,'rdma_tested':False}),
      case('fault',{'bytes':8192,'send_bytes':4096},{'received_bytes':4096,'matches':False}),
      case('transfer',{'bytes':32768},{'received_bytes':32768,'matches':True})])
    register('revised-p3-step-05','storage',[
      case('baseline',{'bytes':4096},{'written_bytes':4096,'matches':True,'os_cache_controlled':False}),
      case('fault',{'bytes':4096,'corrupt':True},{'written_bytes':4096,'matches':False}),
      case('transfer',{'bytes':8192,'atomic_swap':True},{'written_bytes':8192,'matches':True,'atomic_replace':True,'power_loss_durability_verified':False})])
    sharing={'nodes':[2],'quotas':{'a':1,'b':1}}
    requests=[{'id':'a1','tenant':'a','devices':1,'duration_s':1},{'id':'a2','tenant':'a','devices':1,'duration_s':1},{'id':'b1','tenant':'b','devices':1,'duration_s':1}]
    register('revised-p3-step-06','resources',[
      case('baseline',{**sharing,'jobs':[requests[0],requests[2]]},{'remaining':[0],'data_isolation_proven':False}),
      case('fault',{**sharing,'jobs':requests},{'jobs.1.status':'quota-rejected','jobs.2.status':'allocated','data_isolation_proven':False}),
      case('transfer',{'nodes':[2],'quotas':{'a':2,'b':2},'priority_order':True,'jobs':[{'id':'a2','tenant':'a','devices':2,'priority':1},{'id':'b1','tenant':'b','devices':1,'priority':10}]},{'jobs.0.id':'b1','jobs.0.status':'allocated','jobs.1.status':'pending'})])
    costjobs=[{'id':'a1','tenant':'a','devices':1,'duration_s':10},{'id':'b1','tenant':'b','devices':2,'duration_s':20}]
    unknown=copy.deepcopy(costjobs);unknown[1].pop('duration_s')
    register('revised-p3-step-07','resources',[
      case('baseline',{**cluster,'jobs':costjobs},{'allocated_device_seconds':50,'resource_time_complete':True,'price':None}),
      case('fault',{**cluster,'jobs':unknown},{'resource_time_complete':False,'missing_duration_ids':['b1'],'price':None}),
      case('transfer',{**cluster,'quotas':{'a':2,'b':1},'jobs':costjobs},{'allocated_device_seconds':10,'jobs.1.status':'quota-rejected','price':None})])

def p4():
    state={'parameters':10,'weight_bytes':2,'gradient_bytes':2,'master_bytes':4,'moment_bytes':8,'ranks':2}
    register('revised-p4-step-01','memory_states',[
      case('baseline',state,{'ddp_per_rank':160,'optimizer_shard_per_rank':100,'full_shard_per_rank':80,'measured_peak':None}),
      case('fault',{**state,'ranks':1},{'ddp_per_rank':160,'full_shard_per_rank':160}),
      case('transfer',{**state,'ranks':4},{'optimizer_shard_per_rank':70,'full_shard_per_rank':40})])
    register('revised-p4-step-02','gradient',[
      case('baseline',{'shards':[[1,3],[5,7]]},{'weighted_mean':4,'unweighted_is_correct':True}),
      case('fault',{'shards':[[1],[3,5]]},{'weighted_mean':3,'unweighted_rank_mean':2.5,'unweighted_is_correct':False}),
      case('transfer',{'shards':[[2,4,6],[8]]},{'weighted_mean':5,'unweighted_rank_mean':6,'ddp_loss_scales':[1.5,.5]})])
    comm={'ranks':2,'gradient_bytes':2**30,'assumed_link_bytes_s':8*2**30,'compute_seconds':.5}
    register('revised-p4-step-03','parallel',[
      case('baseline',comm,{'bytes_per_rank':2**30,'ideal_communication_seconds':.125,'collective_executed':False}),
      case('fault',{**comm,'ranks':8,'assumed_link_bytes_s':2**30},{'ideal_communication_seconds':1.75,'communication_ratio':3.5}),
      case('transfer',{**comm,'ranks':8,'assumed_link_bytes_s':16*2**30},{'ideal_communication_seconds':.109375})])
    training={'data':[[0.,1.],[.25,1.5],[.5,2.],[.75,2.5]],'lr':.01,'momentum':.9,'steps':8,'seed':42}
    register('revised-p4-step-04','checkpoint',[
      case('baseline',training,{'status':'compared','exact_match':True,'resumed.step':16,'accelerator_determinism_proven':False}),
      case('fault',{**training,'remove_state':'velocity_w'},{'status':'resume-rejected','missing':['velocity_w']}),
      case('transfer',{**training,'change_data':True},{'status':'resume-rejected','data_mismatch':True})])
    logs=[{'rank':r,'sequence':s,'operation':op} for s,op in enumerate(['all-reduce','broadcast']) for r in [0,1]];wrong=copy.deepcopy(logs);wrong[-1]['operation']='all-gather'
    register('revised-p4-step-05','collectives',[
      case('baseline',{'ranks':[0,1],'rows':logs},{'first_divergence':None,'root_cause_proven':False}),
      case('fault',{'ranks':[0,1],'rows':wrong},{'first_divergence':1,'collective_executed':False}),
      case('transfer',{'ranks':[0,1],'rows':logs[:-1]},{'first_divergence':1,'divergence.0.missing':[1]})])
    register('revised-p4-step-06','formats',[
      case('baseline',{'values':[1e-7,1e-8]},{'rows.0.half_is_zero':False,'rows.1.half_is_zero':True,'device_flush_behavior_tested':False}),
      case('fault',{'values':[70000.]},{'half_overflows':1,'rows.0.half_error':'OverflowError'}),
      case('transfer',{'values':[1.001,1.002]},{'half_pair_equal':False,'bfloat16_pair_equal':True})])
    samples=[{'group':'g1','version':'v2','reward':r} for r in [1,2]]
    register('revised-p4-step-07','rollout',[
      case('baseline',{'samples':samples,'current_version':'v2'},{'accepted_groups':1,'groups.0.advantages':[-1,1],'policy_updated':False}),
      case('fault',{'samples':[{**s,'reward':2} for s in samples],'current_version':'v2'},{'accepted_groups':0,'groups.0.reason':'zero-variance'}),
      case('transfer',{'samples':[{**samples[0],'version':'v1'},samples[1]],'current_version':'v2'},{'accepted_groups':0,'groups.0.reason':'stale-policy'})])

if __name__=='__main__':
    u2();rag();p1();p2();p3();p4()
    print('Authored fixtures:',len(list(LABS.glob('*.json'))))
