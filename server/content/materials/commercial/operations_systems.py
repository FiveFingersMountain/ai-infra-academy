"""Systems teaching calculations and real local I/O, with explicit evidence scope."""
from collections import defaultdict
import copy
import hashlib
import heapq
import json
import math
import os
from pathlib import Path
import random
import socket
import statistics
import tempfile
import threading
import time

def kv(p):
    if any(not isinstance(p[k],(int,float)) or not math.isfinite(p[k]) or p[k]<=0 for k in ['layers','kv_heads','head_dim','dtype_bytes','length','inflight','device_gib']):raise ValueError('Finite positive shape, lengths and capacity required')
    if any(not math.isfinite(p[k]) or p[k]<0 for k in ['weight_bytes','other_bytes']):raise ValueError('Nonnegative finite memory components required')
    raw=2*p['layers']*p['kv_heads']*p['head_dim']*p['dtype_bytes']*p['length']*p['inflight'];available=p['device_gib']*2**30-p['weight_bytes']-p['other_bytes'];per=raw/p['inflight']
    return {'source':'declared-shape-arithmetic-not-allocation','raw_kv_bytes':raw,'raw_kv_gib':raw/2**30,'available_kv_bytes':available,'theoretical_max_sequences':max(0,math.floor(available/per)),'fits':raw<=available,'excludes':['fragmentation','activations','runtime buffers','preallocation policy']}

def pages(p):
    if not isinstance(p['block'],int) or p['block']<=0 or any(not isinstance(n,int) or n<0 for n in p['lengths']):raise ValueError('Positive integer block and nonnegative integer lengths required')
    rows=[{'length':n,'pages':math.ceil(n/p['block']),'allocated':math.ceil(n/p['block'])*p['block'],'waste':math.ceil(n/p['block'])*p['block']-n} for n in p['lengths']]
    return {'source':'page-allocation-model','requests':rows,'allocated':sum(r['allocated'] for r in rows),'waste':sum(r['waste'] for r in rows),'used':sum(p['lengths']),'engine_executed':False}

def cache(p):
    entries=[];trace=[];block=p.get('block',1)
    if not isinstance(block,int) or block<1:raise ValueError('Positive integer cache block required')
    for r in p['requests']:
        same=[e for e in entries if all(e[k]==r[k] for k in ['tenant','model','template'])];longest=0
        for e in same:
            n=0
            for a,b in zip(e['tokens'],r['tokens']):
                if a!=b:break
                n+=1
            longest=max(longest,n)
        reused=longest//block*block;trace.append({'request':r['id'],'hit':reused>0,'common_prefix_tokens':longest,'reused_tokens':reused});entries.append(copy.deepcopy(r))
    return {'source':'actual-token-prefix-matching-not-engine-KV','requests':trace,'hits':sum(r['hit'] for r in trace),'misses':sum(not r['hit'] for r in trace),'device_savings_measured':False,'radix_tree_executed':False}

def sampling(p):
    logits=p['logits'];temperature=p['temperature']
    if not logits or not all(math.isfinite(x) for x in logits) or not math.isfinite(temperature):raise ValueError('Finite nonempty logits and temperature required')
    if not isinstance(p.get('samples',1000),int) or not 1<=p.get('samples',1000)<=100000:raise ValueError('1..100000 samples required')
    if temperature<0:return {'source':'actual-finite-distribution-sampler-not-LLM','status':'invalid-temperature'}
    if temperature==0:prob=[1. if i==max(range(len(logits)),key=lambda j:logits[j]) else 0. for i in range(len(logits))]
    else:
        peak=max(logits);weights=[math.exp((x-peak)/temperature) for x in logits];prob=[w/sum(weights) for w in weights]
    rng=random.Random(p.get('seed',42));samples=rng.choices(range(len(logits)),weights=prob,k=p.get('samples',1000));counts=[samples.count(i) for i in range(len(logits))]
    return {'source':'actual-finite-distribution-sampler-not-LLM','status':'ok','probabilities':prob,'counts':counts,'sampled_tokens':len(samples),'model_quality_tested':False}

def quantize(p):
    values=p['values'];bits=p['bits']
    if not 2<=bits<=16 or not values:raise ValueError('Nonempty values; 2..16 bits')
    qmax=2**(bits-1)-1;scale=max(abs(x) for x in values)/qmax if any(values) else 1
    integers=[max(-qmax,min(qmax,round(x/scale))) for x in values];restored=[q*scale for q in integers]
    return {'source':'actual-symmetric-scalar-quantization-not-model-kernel','bits':bits,'scale':scale,'integers':integers,'restored':restored,'rmse':math.sqrt(sum((a-b)**2 for a,b in zip(values,restored))/len(values)),'logical_payload_bits':len(values)*bits,'packed_storage_measured':False,'model_quality_tested':False}

def speculate(p):
    if not 0<=p['acceptance']<=1 or not isinstance(p['draft_tokens'],int) or not 1<=p['draft_tokens']<=1000 or any(not math.isfinite(p[k]) or p[k]<=0 for k in ['verify_cost','target_token_cost']) or not math.isfinite(p['draft_cost']) or p['draft_cost']<0:raise ValueError('Valid probability, bounded draft length and costs required')
    progress=1+sum(p['acceptance']**i for i in range(1,p['draft_tokens']+1));cost=p['verify_cost']+p['draft_tokens']*p['draft_cost']
    return {'source':'independent-acceptance-cost-model','expected_progress':progress,'round_cost':cost,'expected_speedup':progress*p['target_token_cost']/cost,'quality_equivalence_proven':False,'engine_executed':False}

def batch(p):
    budget=p['budget'];remaining=p.get('prefill_units',64);t=0.;short_arrival=p.get('short_arrival',.1);decode=p.get('decode_units',3);trace=[];first=None
    if not isinstance(budget,int) or budget<1 or not isinstance(remaining,int) or not 0<=remaining<=100000 or not isinstance(decode,int) or not 1<=decode<=10000 or not math.isfinite(short_arrival) or short_arrival<0 or not math.isfinite(p['unit_seconds']) or p['unit_seconds']<=0 or not math.isfinite(p['round_overhead']) or p['round_overhead']<0:raise ValueError('Finite costs, positive budget/decode, bounded nonnegative prefill required')
    while remaining or decode:
        if not remaining and t<short_arrival:t=short_arrival
        done=0
        if t>=short_arrival and decode:
            if first is None:first=t+p['unit_seconds']
            decode-=1;done=1
        take=min(budget-done,remaining);remaining-=take;cost=p['round_overhead']+(take+done)*p['unit_seconds'];trace.append({'start':t,'prefill':take,'decode':done,'cost':cost});t+=cost
    return {'source':'explicit-nonpreemptive-chunk-cost-model','trace':trace,'duration_s':t,'work_units_s':sum(r['prefill']+r['decode'] for r in trace)/t,'short_wait_s':first-short_arrival,'engine_executed':False}

def percentile(values,q):
    if not values:return None
    ordered=sorted(values);return ordered[max(0,math.ceil(q*len(ordered))-1)]

def slo(p):
    if p['window_s']<=0 or not math.isfinite(p['window_s']) or p['latency_limit']<0 or any(r['latency']<0 or not math.isfinite(r['latency']) for r in p['requests']):raise ValueError('Positive finite window and nonnegative latencies required')
    rows=p['requests'];ok=[r for r in rows if r['status']=='ok'];passing=[r for r in ok if r['latency']<=p['latency_limit'] and r['quality']]
    return {'source':'actual-scoring-of-declared-request-records','all_attempts':len(rows),'completed':len(ok),'failures':len(rows)-len(ok),'mean_completed':statistics.mean(r['latency'] for r in ok) if ok else None,'p95_completed':percentile([r['latency'] for r in ok],.95),'goodput_requests_s':len(passing)/p['window_s'],'quality_and_latency_passed':len(passing),'latency_denominator':'successful completions; failures retained separately'}

def queue(p):
    if not isinstance(p.get('servers',1),int) or not 1<=p.get('servers',1)<=1000 or p['max_inflight']<1:raise ValueError('Positive bounded server and inflight counts required')
    arrivals=[j['arrival'] for j in p['jobs']]
    if arrivals!=sorted(arrivals) or any(not math.isfinite(j['arrival']) or j['arrival']<0 or not math.isfinite(j['duration']) or j['duration']<=0 for j in p['jobs']):raise ValueError('Ordered nonnegative arrivals and positive finite durations required')
    servers=[0.]*p.get('servers',1);outstanding=[];rows=[]
    for job in p['jobs']:
        arrival=job['arrival']
        while outstanding and outstanding[0]<=arrival:heapq.heappop(outstanding)
        if len(outstanding)>=p['max_inflight']:rows.append({'id':job['id'],'status':'rejected','arrival':arrival});continue
        i=min(range(len(servers)),key=lambda i:servers[i]);start=max(arrival,servers[i]);end=start+job['duration'];servers[i]=end;heapq.heappush(outstanding,end)
        rows.append({'id':job['id'],'status':'ok','arrival':arrival,'start':start,'end':end,'wait':start-arrival})
    return {'source':'FIFO-service-time-model-not-load-test','requests':rows,'accepted':sum(r['status']=='ok' for r in rows),'rejected':sum(r['status']=='rejected' for r in rows),'max_wait':max((r.get('wait',0) for r in rows),default=0)}

def parallel(p):
    n=p['ranks'];payload=p.get('collective_payload_bytes',p.get('gradient_bytes'));bytes_per_rank=2*(n-1)/n*payload if n>1 else 0;seconds=bytes_per_rank/p['assumed_link_bytes_s']
    return {'source':'ideal-ring-AllReduce-bound-not-topology-test','ranks':n,'bytes_per_rank':bytes_per_rank,'ideal_communication_seconds':seconds,'compute_seconds_assumed':p['compute_seconds'],'communication_ratio':seconds/p['compute_seconds'],'excluded':['latency','contention','overlap','protocol overhead','actual topology'],'collective_executed':False}

def pipeline(p):
    m=p['microbatches'];n=p['stages'];steps=m+n-1
    return {'source':'equal-stage-fill-drain-pipeline-model','microbatches':m,'stages':n,'ideal_utilization':m/steps,'bubble_fraction':(n-1)/steps,'ideal_steps':steps,'excluded':['unequal stages','communication','activation memory','specific pipeline schedule'],'engine_executed':False}

def experts(p):
    volume=2*p['tokens']*p['hidden']*p['dtype_bytes']*p['remote_fraction']
    return {'source':'declared-expert-dispatch-combine-volume','traffic_bytes':volume,'ideal_seconds':volume/p['assumed_link_bytes_s'],'scope':'Declared routing and aggregate bytes; not per-link congestion or measured AllToAll','engine_executed':False}

def capability(p):
    available=set(p['available']);missing=sorted(set(p['required'])-available)
    return {'source':'actual-rule-check-of-teaching-capability-matrix','missing':missing,'ready_for_probe':not missing,'actual_engine_verified':False,'declared_profile':p.get('name')}

def gateway(p):
    used=defaultdict(int);rows=[]
    for request in p['requests']:
        attempts=[];elapsed=0;status='failed';reason='backends exhausted';tenant=request['tenant']
        if tenant not in p['quotas']:status='rejected';reason='unknown tenant'
        elif used[tenant]+request['tokens']>p['quotas'][tenant]:status='rejected';reason='token budget'
        else:
            used[tenant]+=request['tokens']
            for backend in request['backends'][:p['max_attempts']]:
                if elapsed+backend['cost_ms']>request['deadline_ms']:reason='deadline';break
                elapsed+=backend['cost_ms'];attempts.append({'backend':backend['name'],'result':backend['status'],'elapsed_ms':elapsed})
                if backend['status']=='ok' and backend.get('quality',False):status='ok';reason='accepted';break
                if backend['status']=='unauthorized':reason='unauthorized';break
        rows.append({'id':request['id'],'status':status,'reason':reason,'attempts':attempts,'attempt_count':len(attempts),'elapsed_ms':elapsed})
    return {'source':'actual-routing-and-budget-rules-over-declared-backend-outcomes','requests':rows,'accepted':sum(r['status']=='ok' for r in rows),'rejected':sum(r['status']=='rejected' for r in rows),'network_calls_made':False}

def autoscale(p):
    current=p['initial'];pending=[];actions=[];trace=[];low=0
    for tick,queue in enumerate(p['queues']):
        ready=sum(n for t,n in pending if t<=tick);current+=ready;pending=[(t,n) for t,n in pending if t>tick]
        desired=max(p['minimum'],min(p['maximum'],math.ceil(queue/p['queue_per_replica'])))
        scheduled=sum(n for _,n in pending);low=low+1 if desired<current else 0
        if desired>current+scheduled:
            extra=desired-current-scheduled
            if p['startup_ticks']==0:current+=extra
            else:pending.append((tick+p['startup_ticks'],extra))
            actions.append({'tick':tick,'action':'up','replicas':extra})
        elif desired<current and low>=p['down_hold'] and not pending:
            actions.append({'tick':tick,'action':'down','replicas':current-desired});current=desired;low=0
        trace.append({'tick':tick,'queue':queue,'current':current,'pending':sum(n for _,n in pending),'desired':desired})
    return {'source':'explicit-teaching-controller-not-Kubernetes-HPA','trace':trace,'actions':actions,'action_count':len(actions),'final_replicas':current,'cloud_resources_created':False}

def resources(p):
    if any(not isinstance(n,int) or n<0 for n in p['nodes']) or any(not isinstance(j['devices'],int) or j['devices']<1 or j.get('duration_s',0)<0 for j in p['jobs']):raise ValueError('Nonnegative node capacity, positive device demand and nonnegative duration required')
    free=list(p['nodes']);used=defaultdict(int);rows=[]
    jobs=sorted(p['jobs'],key=lambda j:-j.get('priority',0)) if p.get('priority_order') else p['jobs']
    for j in jobs:
        node=next((i for i,n in enumerate(free) if n>=j['devices']),None);reason=None
        if used[j['tenant']]+j['devices']>p['quotas'][j['tenant']]:status='quota-rejected';reason='tenant quota'
        elif node is None:status='pending';reason='no single node fits'
        else:status='allocated';free[node]-=j['devices'];used[j['tenant']]+=j['devices']
        rows.append({'id':j['id'],'status':status,'node':node if status=='allocated' else None,'reason':reason,'devices':j['devices'],'duration_s':j.get('duration_s',0)})
    unknown=[j['id'] for j in jobs if 'duration_s' not in j and any(r['id']==j['id'] and r['status']=='allocated' for r in rows)]
    return {'source':'actual-admission-policy-on-declared-nodes','jobs':rows,'remaining':free,'allocated_device_seconds':sum(r['devices']*r['duration_s'] for r in rows if r['status']=='allocated'),'resource_time_complete':not unknown,'missing_duration_ids':unknown,'price':None,'kubernetes_executed':False,'data_isolation_proven':False}

OPERATIONS={'kv':kv,'pages':pages,'cache':cache,'sampling':sampling,'quantize':quantize,'speculate':speculate,'batch':batch,'slo':slo,'queue':queue,'parallel':parallel,'pipeline':pipeline,'experts':experts,'capability':capability,'gateway':gateway,'autoscale':autoscale,'resources':resources}
