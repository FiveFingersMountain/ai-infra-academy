"""Standard-library teaching experiments. Each result declares its evidence type.

No function below runs an NPU, Kubernetes, Embedding model or cloud provider.
"""
from __future__ import annotations
from collections import Counter, defaultdict, deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import hashlib
import heapq
import json
import math
import random
import re
import statistics
import threading
import urllib.error
import urllib.request


def sha(value):
    return hashlib.sha256(json.dumps(value,ensure_ascii=False,sort_keys=True).encode()).hexdigest()


def terms(text):
    return re.findall(r'[a-z0-9]+|[\u4e00-\u9fff]',text.lower())


def chunks(text,size=40,overlap=8):
    if size<1 or not 0<=overlap<size:raise ValueError('Require 0 <= overlap < size')
    result=[]
    for start in range(0,len(text),size-overlap):
        result.append({'id':f'chunk-{start}','start':start,'end':min(len(text),start+size),'text':text[start:start+size]})
        if start+size>=len(text):break
    return result


def retrieve(docs,query,tenant,k=3):
    """ACL and active-version filtering BEFORE scoring or top-k."""
    visible=[d for d in docs if d['tenant'] in {tenant,'public'} and d.get('active',True)]
    counts=[Counter(terms(d['text'])) for d in visible]
    average=sum(sum(c.values()) for c in counts)/len(counts) if counts else 1
    result=[]
    for d,tf in zip(visible,counts):
        score=0
        for term in set(terms(query)):
            freq=tf[term];df=sum(term in c for c in counts)
            idf=math.log(1+(len(counts)-df+.5)/(df+.5))
            score+=idf*freq*2.2/(freq+1.2*(.25+.75*sum(tf.values())/average))
        if score>0:result.append({'id':d['id'],'score':score,'tenant':d['tenant']})
    return sorted(result,key=lambda r:(-r['score'],r['id']))[:k]


def rrf(rankings,constant=60):
    if constant<1:raise ValueError('Positive rank constant required')
    scores=defaultdict(float)
    for ranking in rankings:
        seen=set()
        for rank,item in enumerate(ranking,1):
            if item not in seen:scores[item]+=1/(constant+rank);seen.add(item)
    return sorted(({'id':k,'score':v} for k,v in scores.items()),key=lambda r:(-r['score'],r['id']))


def vector_retrieve(docs,query,tenant,k=3):
    """Actual TF-IDF cosine arithmetic, NOT learned semantic embeddings or ANN."""
    visible=[d for d in docs if d['tenant'] in {tenant,'public'} and d.get('active',True)]
    counts=[Counter(terms(d['text'])) for d in visible]
    vocabulary=sorted({t for row in counts for t in row})
    idf={t:math.log((1+len(counts))/(1+sum(t in row for row in counts)))+1 for t in vocabulary}
    def vector(tokens):
        row=Counter(tokens);values=[row[t]*idf[t] for t in vocabulary];norm=math.sqrt(sum(v*v for v in values))
        return [v/norm for v in values] if norm else values
    q=vector(terms(query));rows=[]
    for doc in visible:
        score=sum(a*b for a,b in zip(q,vector(terms(doc['text']))))
        if score>0:rows.append({'id':doc['id'],'tenant':doc['tenant'],'cosine':score})
    return sorted(rows,key=lambda r:(-r['cosine'],r['id']))[:k]


def update_index(docs,updates=(),deleted=()):
    """Atomic in-memory teaching snapshot keyed by tenant/document, not a DB transaction."""
    index={(d['tenant'],d['id']):json.loads(json.dumps(d)) for d in docs}
    for d in updates:index[(d['tenant'],d['id'])]=json.loads(json.dumps(d))
    for tenant,doc_id in deleted:index.pop((tenant,doc_id),None)
    return list(index.values())


def rag(data):
    docs=data['documents'];rows=[]
    for q in data['questions']:
        found=retrieve(docs,q['query'],q['tenant'])
        support=next((d for hit in found for d in docs if d['id']==hit['id'] and q['field'] in d.get('facts',{})),None)
        answer=str(support['facts'][q['field']]) if support else 'UNKNOWN'
        expected=q.get('relevant',[])
        rank=next((i for i,h in enumerate(found,1) if h['id'] in expected),None)
        rows.append({'question_id':q['id'],'tenant':q['tenant'],'query':q['query'],'retrieved':found,
                     'answer':answer,'citation':support['id'] if support else None,'answer_kind':'extractive-fixture-not-LLM',
                     'quality_pass':answer==q['expected'] and (not support or support['id'] in expected),
                     'reciprocal_rank':1/rank if rank else 0,'has_relevant':bool(expected)})
    positives=[r for r in rows if r['has_relevant']]
    illegal=[h for r in rows for h in r['retrieved'] if h['tenant'] not in {r['tenant'],'public'}]
    sample=docs[0]['text'];cut=chunks(sample,20,4)
    current=next(d for d in docs if d['id']=='a-current')
    updated={**current,'text':'教学租户A修订材料：年假为12天。','facts':{'leave_days':'12'}}
    snapshot=update_index(docs,[updated],[('a','a-expense')])
    return {'contract':{'question_ids':[r['question_id'] for r in rows],'scope':'controlled synthetic materials; no model generation'},
            'chunk':{'chunks':cut,'covered_characters':len({i for c in cut for i in range(c['start'],c['end'])}),'original_characters':len(sample)},
            'vector':{'algorithm':'actual TF-IDF L2-normalized cosine; not learned Embedding or ANN','vocabulary_scope':'visible documents only','queries':[{'query':q,'bm25':retrieve(docs,q,'a'),'cosine':vector_retrieve(docs,q,'a')} for q in ['年假几天','休假','固件版本']]},
            'acl':{'unauthorized_results':len(illegal),'policy':'filter tenant and active version before scoring'},
            'incremental':{'source':'actual in-memory snapshot update; not production database','before_hash':sha(docs),'after_hash':sha(snapshot),'before_current':current,'after_current':next(d for d in snapshot if d['id']=='a-current'),'deleted_id':'a-expense','expense_query_after':retrieve(snapshot,'报销上限','a'),'input_unchanged':docs[0]==current,'note':'No concurrent writes or model re-embedding; rebuild production chunks/vectors/ACL atomically and retain rollback version'},
            'fusion':{'rankings':[['a-current','public-ops'],['public-ops','a-current']],'rrf':rrf([['a-current','public-ops'],['public-ops','a-current']])},
            'answer':{'requests':rows,'not_model_output':True},
            'evaluate':{'all_attempts':len(rows),'relevant_question_denominator':len(positives),
                        'recall_at_3':sum(r['reciprocal_rank']>0 for r in positives)/len(positives) if positives else None,
                        'mrr_at_3':statistics.mean(r['reciprocal_rank'] for r in positives) if positives else None,
                        'quality_passed':sum(r['quality_pass'] for r in rows),'unauthorized_results':len(illegal),'requests':rows}}


def scheduling(work,budget=8,max_inflight=3):
    if budget<1 or max_inflight<1:raise ValueError('Positive limits required')
    pending=deque({'id':i,'remaining':n,'arrival':0,'first':None} for i,n in enumerate(work));active=[];trace=[];done=[];tick=0
    while pending or active:
        while pending and len(active)<max_inflight:active.append(pending.popleft())
        available=budget
        for item in list(active):
            take=min(available,item['remaining'])
            if take and item['first'] is None:item['first']=tick
            item['remaining']-=take;available-=take
            trace.append({'tick':tick,'request_id':item['id'],'work_units':take,'waiting':len(pending)})
            if item['remaining']==0:done.append({**item,'finished':tick+1});active.remove(item)
        tick+=1
    return {'source':'discrete-teaching-model-not-engine','budget':budget,'max_inflight':max_inflight,'ticks':tick,'completed':done,'trace':trace}


def prefill_competition(budget):
    """Explicit single-engine cost model: decode first, nonpreemptive prefill chunk.

    64 prompt work units, a three-step short decode arriving at 0.10s,
    0.02s/round overhead and 0.01s/work unit. Not a hardware simulation.
    """
    if budget<1:raise ValueError('Positive prefill budget required')
    remaining=64;decoded=0;clock=0.;trace=[];text_times=[]
    while remaining or decoded<3:
        if not remaining and clock<.1:clock=.1
        start=clock;clock+=.02
        if start>=.1 and decoded<3:
            clock+=.01;decoded+=1;text_times.append(clock)
        chunk=min(budget,remaining);remaining-=chunk;clock+=chunk*.01
        trace.append({'round_start_s':start,'round_end_s':clock,'prefill_units':chunk,'short_decode_steps':decoded})
    return {'source':'declared-service-cost-model-not-NPU','budget':budget,'work_units':67,'window_s':clock,
            'work_units_s':67/clock,'short_arrival_s':.1,'short_first_text_s':text_times[0],
            'short_wait_to_first_text_s':text_times[0]-.1,'trace':trace}


def inference(data):
    p=data['model'];kv=2*p['layers']*p['kv_heads']*p['head_dim']*p['element_bytes']*p['sequence_tokens']*p['inflight']
    weight=p['parameters']*p['weight_bytes'];capacity=p['capacity_gib']*2**30
    work=[20,3,3,12,2]
    schedules=[prefill_competition(b) for b in [4,16]]
    parallel={'world_size':4,'gradient_bytes':28_000_000_000,'ring_ideal_bytes_per_rank':2*3/4*28_000_000_000,
              'assumed_effective_bytes_s':25_000_000_000,'ideal_seconds':2*3/4*28_000_000_000/25_000_000_000,
              'scope':'lower-bound arithmetic, not measured HCCL/NCCL'}
    prefixes=[{'tenant':'a','prefix':'固定材料','model':'rev1'},{'tenant':'a','prefix':'固定材料','model':'rev1'},{'tenant':'b','prefix':'固定材料','model':'rev1'},{'tenant':'a','prefix':'固定材料。','model':'rev1'}]
    seen=set();hits=[]
    for pfx in prefixes:
        key=sha(pfx);hits.append({'key':key,'hit':key in seen,**pfx});seen.add(key)
    spec=[]
    for accept in [.2,.8]:
        emitted=sum(accept**i for i in range(5));cost=4*.15+1.5
        spec.append({'assumed_independent_acceptance':accept,'expected_emitted':emitted,'assumed_iteration_cost':cost,'expected_speedup':emitted/cost})
    memory={'raw_weight_bytes':weight,'raw_kv_bytes':kv,'known_total_gib':(weight+kv)/2**30,'capacity_gib':capacity/2**30,'unaccounted':'activations, alignment, allocation, runtime buffers; fit is not certified'}
    return {'memory':memory,'pages':{'lengths':[1,17,33],'page_size':16,'allocated_tokens':sum(math.ceil(n/16)*16 for n in [1,17,33]),'tail_waste_tokens':sum(math.ceil(n/16)*16-n for n in [1,17,33])},
            'schedule':{'variants':schedules},'prefix':{'events':hits,'actual_dictionary_hits':sum(h['hit'] for h in hits)},
            'quant':{'parameter_count':p['parameters'],'theoretical_weight_bytes':{str(bits):p['parameters']*bits/8 for bits in [16,8,4]},'quality':'not-evaluated','format_support':'not-validated','excludes':'scales, zero-points, packing and runtime overhead'},
            'speculate':{'source':'expectation-model-not-benchmark','variants':spec,'quality':'must be verified separately'},
            'engine':{'requested':['streaming usage','model revision','quantization support'],'validated':[],'status':'requires selected-engine evidence'},
            'parallel':parallel,'report':{'required':['raw requests','environment','quality','latency','failures','cost scope'],'hardware_results':None}}


def foundation(data):
    state={'ready':False,'version':'baseline'};logs=[]
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_GET(self):
            code=200 if self.path=='/healthz' or (self.path=='/readyz' and state['ready']) else 503 if self.path=='/readyz' else 404
            body=json.dumps({'version':state['version'],'path':self.path,'ready':state['ready']}).encode()
            request_id=self.headers.get('X-Request-ID','unspecified');logs.append({'request_id':request_id,'status':code,'version':state['version'],'path':self.path})
            self.send_response(code);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();responses=[]
    try:
        for i,(ready,path,version) in enumerate([(False,'/healthz','baseline'),(False,'/readyz','baseline'),(True,'/readyz','baseline'),(False,'/readyz','candidate'),(True,'/readyz','baseline'),(True,'/missing','baseline')]):
            state.update(ready=ready,version=version)
            req=urllib.request.Request(f'http://127.0.0.1:{server.server_port}'+path,headers={'X-Request-ID':f'test-{i}'})
            try:
                with urllib.request.urlopen(req,timeout=3) as response:responses.append({'status':response.status,'body':json.load(response)})
            except urllib.error.HTTPError as response:responses.append({'status':response.code,'body':json.load(response)})
    finally:server.shutdown();server.server_close();thread.join()
    return {'versions':{'baseline_sha256':sha({'version':'baseline','ready':True}),'candidate_sha256':sha({'version':'candidate','ready':False})},
            'linux':{'source':'actual local HTTP, not Linux process inspection','responses':responses},
            'image':{'source':'deployment-definition review only','built_image':False,'required':['immutable image digest','startup log','readiness response']},
            'probes':{'source':'actual-loopback-http','responses':responses[:3]},'rollback':{'source':'actual-loopback-http-config-exercise','candidate':responses[3],'rolled_back':responses[4]},
            'observe':{'source':'actual-loopback-http','logs':logs,'failed':sum(r['status']>=400 for r in logs)},
            'reliability':{'source':'declared-retry-budget-model','business_requests':3,'max_attempts_per_request':2,'maximum_total_attempts':6,'unlimited_retries_are_not_a_policy':True}}


def queue_trace(arrivals,service_s=.25,max_inflight=2):
    finishes=[];last=0;rows=[]
    for i,arrival in enumerate(arrivals):
        while finishes and finishes[0]<=arrival:heapq.heappop(finishes)
        if len(finishes)>=max_inflight:rows.append({'id':i,'arrived':arrival,'status':'rejected'});continue
        start=max(arrival,last);last=start+service_s;heapq.heappush(finishes,last)
        rows.append({'id':i,'arrived':arrival,'status':'ok','started':start,'finished':last,'queue_wait_s':start-arrival})
    return rows


def system(data):
    infer=inference(data);rows=queue_trace([i/10 for i in range(12)])
    gateway=[];used=defaultdict(int)
    for request in data['gateway_requests']:
        attempts=0;elapsed=0;status='failed';reason=None
        if used[request['tenant']]>=data['gateway_quotas'][request['tenant']]:status='rejected';reason='tenant budget'
        else:
            used[request['tenant']]+=1
            for backend in request['backends'][:2]:
                if elapsed+backend['cost_ms']>request['deadline_ms']:reason='total deadline';break
                attempts+=1;elapsed+=backend['cost_ms']
                if backend['available']:status='ok' if attempts==1 else 'degraded';break
                reason='backend unavailable'
        gateway.append({'request_id':request['id'],'tenant':request['tenant'],'route':request['route'],'attempts':attempts,'status':status,'reason':reason,'elapsed_model_ms':elapsed})
    return {'slo':{'rules':{'short_ttft_s':1,'long_ttft_s':3},'scope':'teaching requirements, not hardware guarantees'},
            'queue':{'source':'single-server-arrival-simulation','all_attempts':len(rows),'rejected':sum(r['status']=='rejected' for r in rows),'requests':rows},
            'memory':infer['memory'],'parallel':infer['parallel'],'engine':infer['engine'],
            'gateway':{'source':'deterministic routing/failure exercise','requests':gateway,'total_attempts':sum(r['attempts'] for r in gateway)},
            'scale':{'queue_threshold':3,'declared_cold_start_s':30,'observation':'scaling action cannot remove the declared 30s cold-start delay','source':'control-policy reasoning; no cluster action'}}


def allocate(jobs,capacity,quotas):
    available=capacity;usage=defaultdict(int);events=[]
    for job in jobs:
        tenant=job['tenant'];need=job['devices']
        if need<1:raise ValueError('Positive device request required')
        if usage[tenant]+need>quotas.get(tenant,0):status='quota-rejected'
        elif need>available:status='pending'
        else:status='allocated';available-=need;usage[tenant]+=need
        events.append({**job,'status':status,'available_after':available})
    return events


def platform(data):
    jobs=data['jobs'];events=allocate(jobs,2,{'a':1,'b':2})
    seconds=sum(j['devices']*j['duration_s'] for j in events if j['status']=='allocated')
    windows=data['observe_windows'];duration=sum(w['duration_s'] for w in windows)
    if duration<=0 or any(w['duration_s']<=0 or not 0<=w['utilization_percent']<=100 for w in windows):raise ValueError('Known positive durations and utilization percentages required')
    observed={'source':'actual-calculation-over-declared-known-contiguous-windows','weighted_percent':sum(w['duration_s']*w['utilization_percent'] for w in windows)/duration,'sample_mean_percent':sum(w['utilization_percent'] for w in windows)/len(windows),'duration_s':duration,'device_measured':False,'sparse_samples_prove_coverage':False,'bottleneck_proven':False}
    return {'device':{'source':'input manifest, not actual node discovery','declared_capacity':2,'device_family':'Ascend reference; verify actual SKU','resource_key':'replace with actual node allocatable key'},
            'resources':{'source':'integer-resource-rule-execution','events':events},
            'observe':observed,
            'network':{'source':'lower-bound arithmetic','transfer_bytes':8*2**30,'assumed_effective_bytes_s':2*2**30,'ideal_seconds':4,'topology_verified':False},
            'storage':{'source':'lower-bound arithmetic','weight_bytes':8*2**30,'assumed_bytes_s':2**30,'ideal_read_seconds':8,'actual_cold_start_measured':False},
            'quota':{'events':events,'usage':dict(Counter({t:sum(j['devices'] for j in events if j['status']=='allocated' and j['tenant']==t) for t in ['a','b']})),'security_isolation_tested':False},
            'cost':{'source':'integrated declared teaching event durations','allocated_device_seconds':seconds,'resource_hours':seconds/3600,'price':None,'unit_cost':None,'note':'not a cloud bill or production device utilization'}}


def train_linear(data,steps,state=None,lr=.01):
    state=dict(state or {'w':0.,'b':0.,'step':0,'data_sha256':sha(data),'lr':lr,'sampling':'fixed full batch; no RNG'})
    if state['data_sha256']!=sha(data) or state['lr']!=lr:raise ValueError('Checkpoint contract mismatch')
    for _ in range(steps):
        residual=[state['w']*x+state['b']-y for x,y in data]
        state['w']-=lr*sum(2*r*x for r,(x,y) in zip(residual,data))/len(data)
        state['b']-=lr*sum(2*r for r in residual)/len(data);state['step']+=1
    return state


def stable_softmax(values):
    peak=max(values);weights=[math.exp(x-peak) for x in values];return [w/sum(weights) for w in weights]


def training(data):
    samples=[(1.,3.),(2.,5.),(3.,7.)];gradients=[-2*x*y for x,y in samples]
    shards=[gradients[:1],gradients[1:]];means=[statistics.mean(x) for x in shards]
    weighted=sum(sum(s) for s in shards)/sum(map(len,shards));wrong=statistics.mean(means)
    full=train_linear(samples,20);checkpoint=json.loads(json.dumps(train_linear(samples,10)));resumed=train_linear(samples,10,checkpoint)
    groups=[{'policy':'v1','rewards':[1.,1.,1.]},{'policy':'v1','rewards':[0.,1.,2.]},{'policy':'old','rewards':[0.,2.,1.]}]
    normalized=[]
    for group in groups:
        deviation=statistics.pstdev(group['rewards'])
        reason='stale-policy' if group['policy']!='v1' else 'zero-variance' if deviation==0 else None
        normalized.append({**group,'reason':reason,'accepted':reason is None,'advantages':[(x-statistics.mean(group['rewards']))/deviation for x in group['rewards']] if reason is None else None})
    params=7_000_000_000;n=4
    return {'memory':{'source':'state-budget-arithmetic','assumption':'2B weights + 2B gradients + 4B master + 8B Adam moments; excludes activations and buffers',
                      'bytes':{'ddp':params*16,'zero1':params*(4+12/n),'zero2':params*(2+14/n),'full_shard_ideal':params*16/n},'fits_certified':False},
            'gradient':{'source':'actual CPU arithmetic','shard_sizes':list(map(len,shards)),'shard_means':means,'weighted_mean':weighted,'unweighted_rank_mean':wrong,'full_batch_mean':statistics.mean(gradients)},
            'communication':{'source':'ideal ring arithmetic','world_size':n,'gradient_bytes':params*2,'ideal_bytes_per_rank':2*(n-1)/n*params*2,'actual_bandwidth_measured':False},
            'checkpoint':{'source':'actual deterministic CPU SGD and JSON restore','checkpoint':checkpoint,'continuous':full,'resumed':resumed,'exact_match':full==resumed,'gpu_determinism_proven':False},
            'hang':{'source':'constructed rank logs','events':[{'rank':0,'sequence':1,'event':'all_reduce waiting'},{'rank':1,'sequence':0,'event':'input load failed'}],'next_check':'first failure and collective order; no actual NCCL/HCCL execution'},
            'precision':{'source':'actual CPU numerical example','logits':[1000.,1001.,999.],'stable_softmax':stable_softmax([1000.,1001.,999.]),'naive_exp_would_overflow':True,'npu_precision_support_verified':False},
            'rollout':{'source':'constructed RL sample validation, not policy training','groups':normalized,'accepted_groups':sum(g['accepted'] for g in normalized)}}


def topological(tasks):
    todo={t['id']:set(t['requires']) for t in tasks};done=[]
    while todo:
        ready=sorted(k for k,v in todo.items() if not v)
        if not ready:raise ValueError('Cycle or missing prerequisite')
        for key in ready:
            done.append(key);del todo[key]
            for parents in todo.values():parents.discard(key)
    return done


def planning(data):
    order=topological(data['learning_tasks']);missing=[]
    for skill in data['skills']:
        absent=[key for key in ['command','input','result','limitations'] if not skill.get(key)]
        if absent:missing.append({'skill':skill['skill'],'missing':absent})
    by_id={t['id']:t for t in data['learning_tasks']};budget=data['weekly_hours'];weeks=[];current=[];hours=0
    for key in order:
        need=by_id[key]['hours']
        if need>budget:raise ValueError('One task exceeds the weekly timebox; split it')
        if hours+need>budget:weeks.append({'tasks':current,'hours':hours});current=[];hours=0
        current.append(key);hours+=need
    if current:weeks.append({'tasks':current,'hours':hours})
    evidence={'source':'rule check of synthetic self-reported records','missing':missing,'human_ability_certified':False}
    plan={'source':'dependency/timebox calculation, not a school curriculum','order':order,'weeks':weeks,'weekly_hours':budget}
    tradeoff={'source':'declared planning assumptions','hours_total':sum(t['hours'] for t in data['learning_tasks']),'employment_or_salary_prediction':None,'requires_actual_time_feedback':True}
    return {'target':{'target_task':data['target_task'],'prerequisites':order},'path':plan,'evidence':evidence,'tradeoff':tradeoff,'plan':plan}


def research(data):
    before=[10.,11.,10.5,10.8,11.2,10.7];after=[9.8,10.9,10.2,10.7,11.,10.6]
    delta=[b-a for a,b in zip(before,after)];rng=random.Random(42)
    boot=sorted(statistics.mean(rng.choices(delta,k=len(delta))) for _ in range(2000))
    return {'hypothesis':{'source':'teaching preregistration','metric':'paired change of the supplied observation, lower is better','falsifier':'unacceptable quality or failure regression','hardware_claim':None},
            'milestone':{'source':'synthetic paired observations, not benchmark results','before':before,'after':after,'paired_delta':delta,'mean_delta':statistics.mean(delta),'bootstrap_percentile_interval':[boot[49],boot[1949]],'seed':42,'resamples':2000,'small_sample_caution':True},
            'risk':{'source':'risk review exercise','items':[{'risk':'device unavailable','status':'open','fallback':'CPU method validation only'},{'risk':'quality unknown','status':'open','fallback':'no adoption claim'}]},
            'review':{'source':'review checklist','required':['raw observations','conditions','commands','failed attempts','limitations'],'expert_approved':False}}


def enterprise(data):
    decisions=[]
    for gate in data['acceptance']:
        missing=[k for k in ['owner','metric','threshold','evidence'] if not gate.get(k)]
        decisions.append({**gate,'missing':missing,'status':'needs-evidence' if missing else 'needs-human-review'})
    return {'scope':{'source':'fictional engineering case','confirmed':['controlled material QA prototype'],'unconfirmed':['actual NPU capacity','business labels'],'out_of_scope':['employment outcomes','legal guarantee']},
            'milestone':{'source':'teaching delivery plan','stages':['requirements and inventory','baseline and quality','controlled trial','review and handover'],'calendar_guaranteed':False},
            'acceptance':{'source':'record-completeness validation, not contract approval','gates':decisions,'approved':False}}


def experiments(sku,data):
    if sku=='rag':return rag(data)
    if sku=='u2':return foundation(data)
    if sku=='p1':return inference(data)
    if sku=='p2':return system(data)
    if sku=='p3':return platform(data)
    if sku=='p4':return training(data)
    if sku in {'u1','g1'}:return planning(data)
    if sku=='u4':return research(data)
    if sku=='b1':return enterprise(data)
    if sku=='g2':
        r=rag(data);return {'terminal':{'source':'actual JSON parsing and file-backed inputs','document_count':len(data['documents']),'first_input_sha256':sha(data['documents'])},
                            'version':{'source':'actual content digest comparison, not a Git commit','before':sha(data['documents']),'after':sha(data['documents']+[{'id':'new'}]),'git_commit':'learner must provide their own commit'},
                            'retrieve':r['answer'],'explain':{'requests':r['evaluate']['requests'],'quality_passed':r['evaluate']['quality_passed'],'requires_personal_explanation':True}}
    if sku=='fieldguide':
        r=inference(data);return {'lifecycle':{'source':'declared client timing example','started':0.,'first_text':.2,'last_text':.75,'finished':1.2,'usage_tokens':12},
          'seqs':r['schedule'],'budget':r['schedule'],'ttft':{'client_ttft_s':.2,'gpu_time_known':False},'tpot':{'average_estimate_s':(.75-.2)/(12-1),'tokens':12,'chunk_count_is_not_token_count':True},
          'kv':r['memory'],'prefill':r['engine'],'decode':r['schedule'],'ascend':r['engine'],'bottleneck':r['report']}
    if sku=='u3':
        i=inference(data);r=rag(data);p=platform(data)
        return {'baseline':r['evaluate'],**{key:i[key] for key in ['memory','schedule','quant','speculate','parallel']},
                'portfolio':{'source':'composed CPU/teaching evidence, no GPU result','rag_quality':r['evaluate'],'resource_events':p['resources'],'missing_live_evidence':['NPU measurements','actual deployment'],'human_review':'pending'}}
    raise ValueError('Unknown course: '+sku)
