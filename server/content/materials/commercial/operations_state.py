"""Real local I/O, numerical training and state checks; no accelerator claims."""
from collections import defaultdict
import copy
import hashlib
import json
import math
import os
from pathlib import Path
import random
import socket
import statistics
import struct
import tempfile
import threading
import time

def storage(p):
    if not isinstance(p['bytes'],int) or not 1<=p['bytes']<=64*2**20:raise ValueError('1 byte..64 MiB teaching file required')
    size=p['bytes'];data=(bytes(range(256))*math.ceil(size/256))[:size];expected=hashlib.sha256(data).hexdigest()
    with tempfile.TemporaryDirectory(prefix='chapter-storage-') as d:
        target=Path(d)/'state.bin';staging=Path(d)/'state.tmp';written=bytearray(data)
        if p.get('corrupt') and written:written[0]^=1
        start=time.perf_counter()
        with (staging if p.get('atomic_swap') else target).open('wb') as f:f.write(written);f.flush();os.fsync(f.fileno())
        if p.get('atomic_swap'):os.replace(staging,target)
        write_seconds=time.perf_counter()-start;start=time.perf_counter();actual=target.read_bytes();read_seconds=time.perf_counter()-start
    return {'source':'actual-local-file-write-fsync-read','written_bytes':len(actual),'matches':hashlib.sha256(actual).hexdigest()==expected,'sha256':hashlib.sha256(actual).hexdigest(),'write_seconds':write_seconds,'read_seconds':read_seconds,'atomic_replace':p.get('atomic_swap',False),'os_cache_controlled':False,'power_loss_durability_verified':False}

def network(p):
    if not isinstance(p['bytes'],int) or not 1<=p['bytes']<=64*2**20 or not 0<=p.get('send_bytes',p['bytes'])<=p['bytes']:raise ValueError('Bounded byte transfer required')
    size=p['bytes'];data=(bytes(range(256))*math.ceil(size/256))[:size];outgoing=data[:p.get('send_bytes',size)];left,right=socket.socketpair();parts=[]
    def sender():
        try:left.sendall(outgoing)
        finally:left.close()
    start=time.perf_counter();thread=threading.Thread(target=sender,daemon=True);thread.start()
    try:
        while True:
            part=right.recv(65536)
            if not part:break
            parts.append(part)
    finally:right.close();thread.join()
    received=b''.join(parts)
    return {'source':'actual-local-socket-transfer-not-RDMA','expected_bytes':len(data),'received_bytes':len(received),'matches':hashlib.sha256(data).digest()==hashlib.sha256(received).digest(),'client_seconds':time.perf_counter()-start,'rdma_tested':False}

def observe(p):
    if not p['windows'] or any(w['duration']<=0 or not math.isfinite(w['duration']) or not 0<=w['utilization']<=100 for w in p['windows']):raise ValueError('Known positive intervals and utilization percentages required')
    windows=p['windows'];duration=sum(w['duration'] for w in windows);weighted=sum(w['duration']*w['utilization'] for w in windows)/duration
    before,after=p.get('counter_before',0),p.get('counter_after',0);reset=after<before
    return {'source':'actual-calculation-over-declared-metric-windows','weighted_utilization':weighted,'unweighted_utilization':statistics.mean(w['utilization'] for w in windows),'completed':sum(w['completed'] for w in windows),'duration':duration,'counter_reset':reset,'counter_delta':None if reset else after-before,'bottleneck_proven':False}

def memory_states(p):
    weights=p['parameters']*p['weight_bytes'];grad=p['parameters']*p['gradient_bytes'];optimizer=p['parameters']*(p['master_bytes']+p['moment_bytes']);n=p['ranks']
    return {'source':'declared-training-state-byte-model','ddp_per_rank':weights+grad+optimizer,'optimizer_shard_per_rank':weights+grad+optimizer/n,'full_shard_per_rank':(weights+grad+optimizer)/n,'activation_bytes_included':False,'measured_peak':None,'scope':'Explicit optimizer/master assumptions; no universal 16-byte claim'}

def gradient(p):
    shards=p['shards'];means=[statistics.mean(s) for s in shards];sizes=[len(s) for s in shards];total=sum(sizes)
    full=sum(sum(s) for s in shards)/total;plain=statistics.mean(means);weighted=sum(m*n for m,n in zip(means,sizes))/total
    return {'source':'actual-CPU-gradient-reduction-arithmetic','sample_counts':sizes,'local_means':means,'unweighted_rank_mean':plain,'weighted_mean':weighted,'full_batch_mean':full,'unweighted_is_correct':math.isclose(plain,full),'ddp_loss_scales':[len(shards)*n/total for n in sizes],'distributed_collective_executed':False}

def _tuples(value):return tuple(_tuples(x) for x in value) if isinstance(value,list) else value

def checkpoint(p):
    data=p['data'];data_hash=hashlib.sha256(json.dumps(data).encode()).hexdigest();seed=random.Random(p['seed'])
    initial={'weight':0.,'bias':0.,'velocity_w':0.,'velocity_b':0.,'step':0,'data_position':0,'rng':seed.getstate(),'data_hash':data_hash,'lr':p['lr'],'momentum':p['momentum']}
    def advance(state,n):
        s=copy.deepcopy(state);rng=random.Random();rng.setstate(_tuples(s['rng']))
        for _ in range(n):
            x,y=data[rng.randrange(len(data))];error=s['weight']*x+s['bias']-y
            s['velocity_w']=s['momentum']*s['velocity_w']+2*error*x;s['velocity_b']=s['momentum']*s['velocity_b']+2*error
            s['weight']-=s['lr']*s['velocity_w'];s['bias']-=s['lr']*s['velocity_b'];s['step']+=1;s['data_position']+=1
        s['rng']=rng.getstate();return s
    continuous=advance(initial,2*p['steps']);mid=advance(initial,p['steps'])
    if p.get('remove_state'):mid.pop(p['remove_state'],None)
    with tempfile.TemporaryDirectory(prefix='chapter-checkpoint-') as d:
        f=Path(d)/'checkpoint.json';f.write_text(json.dumps(mid),encoding='utf-8');restored=json.loads(f.read_text(encoding='utf-8'))
    resume_data=copy.deepcopy(data)
    if p.get('change_data'):resume_data[0][1]+=1
    resume_hash=hashlib.sha256(json.dumps(resume_data).encode()).hexdigest()
    missing=[k for k in initial if k not in restored];wrong_data=restored.get('data_hash')!=resume_hash
    if missing or wrong_data:return {'source':'actual-CPU-SGD-checkpoint-file','status':'resume-rejected','missing':missing,'data_mismatch':wrong_data,'resume_data_hash':resume_hash,'checkpoint_data_hash':restored.get('data_hash'),'accelerator_determinism_proven':False}
    resumed=advance(restored,p['steps']);exact=all(resumed[k]==continuous[k] for k in ['weight','bias','velocity_w','velocity_b','step','data_position']) and _tuples(resumed['rng'])==_tuples(continuous['rng'])
    return {'source':'actual-CPU-SGD-checkpoint-file','status':'compared','exact_match':exact,'continuous':continuous,'resumed':resumed,'checkpoint':restored,'dtype':'Python float','accelerator_determinism_proven':False}

def collectives(p):
    rows=p['rows'];by=defaultdict(dict)
    for r in rows:
        if r['rank'] not in p['ranks']:raise ValueError('Unknown rank')
        key=(r.get('group','world'),r['sequence'])
        if r['rank'] in by[key]:raise ValueError('Duplicate rank sequence record')
        by[key][r['rank']]={k:r.get(k) for k in ['operation','shape','dtype']}
    divergence=[]
    for (group,seq),ranks in sorted(by.items()):
        missing=sorted(set(p['ranks'])-set(ranks));different=len({json.dumps(v,sort_keys=True) for v in ranks.values()})>1
        if missing or different:divergence.append({'group':group,'sequence':seq,'operations':ranks,'missing':missing})
    return {'source':'actual-analysis-of-constructed-rank-records','first_divergence':divergence[0]['sequence'] if divergence else None,'divergence':divergence,'root_cause_proven':False,'collective_executed':False}

def precision(p):
    values=p['logits'];peak=max(values);weights=[math.exp(x-peak) for x in values];stable=[w/sum(weights) for w in weights]
    try:naive=[math.exp(x) for x in values];naive=[w/sum(naive) for w in naive];error=None
    except OverflowError:naive=None;error='OverflowError'
    return {'source':'actual-Python-numerical-softmax','stable':stable,'stable_sum':sum(stable),'naive':naive,'naive_error':error,'device_precision_tested':False}

def formats(p):
    rows=[]
    for x in p['values']:
        try:half=struct.unpack('>e',struct.pack('>e',x))[0];error=None
        except OverflowError:half=None;error='OverflowError'
        bits=struct.unpack('>I',struct.pack('>f',x))[0];rounded=(bits+0x7fff+((bits>>16)&1))&0xffff0000;bf=struct.unpack('>f',struct.pack('>I',rounded))[0]
        rows.append({'input':x,'half':half,'half_error':error,'half_is_zero':half==0 if half is not None else None,'bfloat16':bf})
    return {'source':'actual-CPU-FP16-encoding-and-BF16-rounding','rows':rows,'half_overflows':sum(r['half_error'] is not None for r in rows),'half_pair_equal':len(rows)>1 and rows[0]['half']==rows[1]['half'],'bfloat16_pair_equal':len(rows)>1 and rows[0]['bfloat16']==rows[1]['bfloat16'],'device_flush_behavior_tested':False}

def rollout(p):
    groups=defaultdict(list)
    for row in p['samples']:groups[row['group']].append(row)
    results=[]
    for key,rows in groups.items():
        rewards=[r['reward'] for r in rows];std=statistics.pstdev(rewards);reason='stale-policy' if any(r['version']!=p['current_version'] for r in rows) else 'zero-variance' if std==0 else None
        results.append({'group':key,'accepted':reason is None,'reason':reason,'advantages':[(r-statistics.mean(rewards))/std for r in rewards] if reason is None else None})
    return {'source':'actual-version-gate-and-group-normalization-not-RL-training','groups':results,'accepted_groups':sum(r['accepted'] for r in results),'policy_updated':False,'note':'Conservative teaching gate; specific off-policy algorithms require their own correction assumptions'}

OPERATIONS={'storage':storage,'network':network,'observe':observe,'memory_states':memory_states,'gradient':gradient,'checkpoint':checkpoint,'collectives':collectives,'precision':precision,'formats':formats,'rollout':rollout}
