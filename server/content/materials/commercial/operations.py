"""Inspectable CPU teaching operations; accelerator execution is never implied."""
from collections import Counter,defaultdict,deque
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import copy,hashlib,json,math,statistics,threading,time,urllib.error,urllib.request

def digest(value):return hashlib.sha256(json.dumps(value,sort_keys=True,ensure_ascii=False).encode()).hexdigest()

def contract(p):
    required=p.get('required',['input','output','quality','deadline','owner']);missing=[k for k in required if not p.get('contract',{}).get(k)]
    return {'source':'actual-contract-rule-execution','status':'ready-for-experiment' if not missing else 'needs-clarification','missing':missing,'contract_sha256':digest(p.get('contract',{})),'production_approved':False}

def config(p):
    before=p['before'];after=p['after'];changed=sorted(k for k in set(before)|set(after) if before.get(k)!=after.get(k))
    return {'source':'actual-configuration-comparison','before_sha256':digest(before),'after_sha256':digest(after),'changed':changed,'single_variable':len(changed)==1,'versions_complete':all(before.get(k) and after.get(k) for k in p.get('required',[]))}

def http(p):
    events=p['events'];state={'index':0};logs=[];lock=threading.Lock()
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_GET(self):
            with lock:
                event=events[min(state['index'],len(events)-1)];state['index']+=1
            status=event.get('status',200);body={'version':event.get('version','baseline'),'ready':event.get('ready',True),'request_id':self.headers.get('X-Request-ID'),'path':self.path}
            if self.path=='/healthz':status=200
            elif self.path=='/readyz':status=200 if body['ready'] else 503
            elif self.path=='/missing':status=404
            payload=json.dumps(body).encode();logs.append({'status':status,**body})
            self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(payload)));self.end_headers();self.wfile.write(payload)
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();responses=[]
    try:
        for i,event in enumerate(events):
            req=urllib.request.Request(f'http://127.0.0.1:{server.server_port}'+event.get('path','/work'),headers={'X-Request-ID':event.get('request_id',f'req-{i}')})
            start=time.perf_counter()
            try:
                with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req,timeout=3) as r:status=r.status;body=json.load(r)
            except urllib.error.HTTPError as r:status=r.code;body=json.load(r)
            responses.append({'status':status,'client_seconds':time.perf_counter()-start,'body':body})
    finally:server.shutdown();server.server_close();thread.join()
    return {'source':'actual-loopback-http','responses':responses,'statuses':[r['status'] for r in responses],'logs':logs,'failed':sum(r['status']>=400 for r in responses),'trace_complete':all(r['body']['request_id']==logs[i]['request_id'] for i,r in enumerate(responses)),'hardware_measured':False}

def image_contract(p):
    instructions=[line.strip().split(maxsplit=1) for line in p['dockerfile'].splitlines() if line.strip() and not line.lstrip().startswith('#')];ops=defaultdict(list)
    for parts in instructions:
        if len(parts)==2:ops[parts[0].upper()].append(parts[1])
    issues=[]
    if not ops['FROM']:issues.append('missing-base-image')
    if ops['FROM'] and '@sha256:' not in ops['FROM'][-1]:issues.append('mutable-base-image')
    if not ops['WORKDIR']:issues.append('implicit-working-directory')
    if not ops['USER'] or ops['USER'][-1] in {'root','0'}:issues.append('runs-as-root')
    if not ops['CMD'] and not ops['ENTRYPOINT']:issues.append('missing-start-command')
    return {'source':'actual-static-definition-analysis-not-image-build','instructions':dict(ops),'issues':issues,'image_built':False,'definition_sha256':digest(p['dockerfile'])}

def trace_join(p):
    expected={r['request_id'] for r in p['requests']};logs=defaultdict(list)
    for row in p['logs']:logs[row.get('request_id')].append(row)
    rows=[{'request_id':rid,'stages':sorted(r['stage'] for r in logs[rid]),'missing':sorted(set(p['required_stages'])-{r['stage'] for r in logs[rid]})} for rid in sorted(expected)]
    return {'source':'actual-join-over-declared-teaching-records','requests':rows,'incomplete':sum(bool(r['missing']) for r in rows),'orphan_ids':sorted(str(k) for k in logs if k not in expected),'note':'IDs do not prove clocks or causation'}

def retries(p):
    outcomes=deque(p['outcomes']);attempts=[];elapsed=0;status='failed'
    for i in range(p['max_attempts']):
        cost=p['attempt_ms']+(p['backoff_ms'] if i else 0)
        if elapsed+cost>p['deadline_ms']:break
        elapsed+=cost;outcome=outcomes.popleft() if outcomes else 'error';attempts.append({'attempt':i+1,'result':outcome,'elapsed_ms':elapsed})
        if outcome=='ok':status='ok';break
        if outcome in {'invalid','unauthorized'}:break
    return {'source':'declared-time-budget-model','status':status,'attempts':attempts,'attempt_count':len(attempts),'elapsed_ms':elapsed,'deadline_exhausted':elapsed+p['attempt_ms']>p['deadline_ms'],'upper_bound':p['max_attempts'],'scope':'Not network or engine timing'}

def chunk(p):
    text=p['text'];size=p['size'];overlap=p['overlap']
    if size<1 or not 0<=overlap<size:raise ValueError('0 <= overlap < size required')
    rows=[]
    for i in range(0,len(text),size-overlap):
        end=min(len(text),i+size);rows.append({'id':f'{p.get("doc_id","doc")}:v{p.get("version",1)}:{i}:{end}','start':i,'end':end,'text':text[i:end]})
        if end==len(text):break
    fact=p.get('fact','');containing=[r['id'] for r in rows if fact and fact in r['text']]
    return {'source':'actual-character-chunking','chunks':rows,'coverage':len({i for r in rows for i in range(r['start'],r['end'])}),'fact_contained_in':containing,'boundary_failure':bool(fact and fact in text and not containing),'unit':'Unicode code points, not tokenizer tokens'}

def retrieve(p):
    docs=p['documents'];visible=[d for d in docs if d.get('tenant','public') in {p['tenant'],'public'} and d.get('active',True)]
    tokens=lambda s:s.lower().split() if p.get('tokenizer')=='words' else list(s.lower())
    counts=[Counter(tokens(d['text'])) for d in visible];vocab=sorted({t for c in counts for t in c});idf={t:math.log((1+len(counts))/(1+sum(t in c for c in counts)))+1 for t in vocab}
    def vector(text):
        c=Counter(tokens(text));v=[c[t]*idf[t] for t in vocab];n=math.sqrt(sum(x*x for x in v));return [x/n for x in v] if n else v
    q=vector(p['query']);ranked=[]
    for d in visible:
        v=vector(d['text']);score=sum(a*b for a,b in zip(q,v))
        if score>0:ranked.append({'id':d['id'],'tenant':d.get('tenant','public'),'score':score,'vector':v})
    ranked=sorted(ranked,key=lambda r:(-r['score'],r['id']))[:p.get('k',3)]
    return {'source':'actual-TF-IDF-cosine-not-learned-Embedding','vocabulary':vocab,'query_vector':q,'query_norm':math.sqrt(sum(x*x for x in q)),'visible_ids':[d['id'] for d in visible],'ranked':ranked,'ids':[r['id'] for r in ranked],'semantic_model_executed':False}

def incremental(p):
    original=copy.deepcopy(p['documents']);index={(d['tenant'],d['id']):d for d in copy.deepcopy(original)};events=[]
    for update in p.get('updates',[]):
        key=(update['tenant'],update['id']);old=index.get(key)
        if old and update['version']<=old['version']:events.append({'id':key[1],'status':'rejected-stale-version'});continue
        index[key]=copy.deepcopy(update);events.append({'id':key[1],'status':'replaced' if old else 'inserted'})
    for key in p.get('delete',[]):index.pop(tuple(key),None);events.append({'id':key[1],'status':'deleted'})
    rows=list(index.values());query=retrieve({**p,'documents':rows})
    return {'source':'actual-versioned-in-memory-index','before_sha256':digest(original),'after_sha256':digest(rows),'documents':rows,'events':events,'query':query,'original_unchanged':original==p['documents'],'scope':'Not a production database transaction'}

def fusion(p):
    scores=defaultdict(float);trace=[]
    if p['constant']<=0:raise ValueError('positive RRF constant required')
    for source,ranking in enumerate(p['rankings']):
        seen=set()
        for rank,doc in enumerate(ranking,1):
            if doc in seen:continue
            seen.add(doc);part=1/(p['constant']+rank);scores[doc]+=part;trace.append({'source':source,'id':doc,'rank':rank,'contribution':part})
    ordered=sorted(scores,key=lambda k:(-scores[k],k))
    return {'source':'actual-RRF-rank-fusion','ids':ordered,'scores':dict(scores),'trace':trace,'reranker_executed':False}

def grounded(p):
    visible=[d for d in p['documents'] if d['tenant'] in {p['tenant'],'public'} and d.get('active',True)]
    support=next((d for d in visible if d['id']==p.get('citation') and p['field'] in d.get('facts',{})),None)
    supported=bool(support and str(support['facts'][p['field']])==str(p.get('proposed')))
    return {'source':'actual-controlled-fact-validation-not-model-generation','supported':supported,'decision':'accept-cited-fact' if supported else 'refuse-or-request-evidence','visible_ids':[d['id'] for d in visible],'citation':p.get('citation'),'answer':p['proposed'] if supported else None,'tool_or_document_instructions_executed':False}

def evaluate(p):
    rows=[]
    for q in p['questions']:
        relevant=set(q['relevant']);rank=next((i for i,x in enumerate(q['retrieved'],1) if x in relevant),None)
        unauthorized=bool(set(q['retrieved'])-set(q['allowed']));quality=q['answer']==q['expected'] and not unauthorized
        rows.append({'id':q['id'],'has_relevant':bool(relevant),'rr':1/rank if rank else 0,'recall':len(set(q['retrieved'])&relevant)/len(relevant) if relevant else None,'unauthorized':unauthorized,'quality':quality,'status':q.get('status','ok')})
    positive=[r for r in rows if r['has_relevant']]
    return {'source':'actual-scoring-over-constructed-question-records','requests':rows,'all_attempts':len(rows),'positive_denominator':len(positive),'recall':statistics.mean(r['recall'] for r in positive) if positive else None,'hit_rate':sum(r['rr']>0 for r in positive)/len(positive) if positive else None,'mrr':statistics.mean(r['rr'] for r in positive) if positive else None,'quality_passed':sum(r['quality'] and r['status']=='ok' for r in rows),'unauthorized':sum(r['unauthorized'] for r in rows),'failures':sum(r['status']!='ok' for r in rows)}

OPERATIONS={'contract':contract,'config':config,'http':http,'image':image_contract,'trace':trace_join,'retry':retries,'chunk':chunk,'vector':retrieve,'acl':retrieve,'incremental':incremental,'fusion':fusion,'grounded':grounded,'evaluate':evaluate}

def run(operation,payload):
    if operation not in OPERATIONS:raise ValueError('Unknown operation: '+operation)
    return OPERATIONS[operation](copy.deepcopy(payload))

from operations_systems import OPERATIONS as SYSTEM_OPERATIONS
def register(source):
    duplicate=set(OPERATIONS)&set(source)
    if duplicate:raise ValueError('Duplicate operation identifiers: '+','.join(sorted(duplicate)))
    OPERATIONS.update(source)
register(SYSTEM_OPERATIONS)
from operations_state import OPERATIONS as STATE_OPERATIONS
register(STATE_OPERATIONS)
from operations_workflows import OPERATIONS as WORKFLOW_OPERATIONS
register(WORKFLOW_OPERATIONS)
from operations_measure import OPERATIONS as MEASURE_OPERATIONS
register(MEASURE_OPERATIONS)
