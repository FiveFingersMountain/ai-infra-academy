"""Local workflow exercises. Evidence integrity is distinct from evidence truth."""
from collections import deque
from pathlib import Path
import hashlib,json,math,random,shutil,statistics,subprocess,sys,tempfile

def sha(value):return hashlib.sha256(value).hexdigest()

def terminal(p):
    with tempfile.TemporaryDirectory(prefix='academy-path-') as root:
        base=Path(root);(base/'data').mkdir();(base/'work').mkdir();(base/'data/input.txt').write_text(p.get('text','course-input'),encoding='utf-8')
        child="from pathlib import Path;import sys;f=Path(sys.argv[1]);print(f.read_text(encoding='utf-8'))"
        target=str(base/'data/input.txt') if p.get('absolute') else 'data/input.txt'
        cwd=base/'work' if p.get('other_cwd') else base
        result=subprocess.run([sys.executable,'-c',child,target],cwd=cwd,capture_output=True,text=True,encoding='utf-8',timeout=10)
        return {'source':'actual-subprocess-working-directory-experiment','exit_code':result.returncode,'stdout':result.stdout.strip(),'missing_file':result.returncode!=0 and 'FileNotFoundError' in result.stderr,'stderr':result.stderr,'absolute_argument':bool(p.get('absolute')),'shell_interpolation_used':False}

def git(p):
    executable=shutil.which('git')
    if not executable:raise RuntimeError('Git required for this actual temporary-repository exercise')
    with tempfile.TemporaryDirectory(prefix='academy-git-') as root:
        def command(*args):
            result=subprocess.run([executable,*args],cwd=root,capture_output=True,text=True,encoding='utf-8',timeout=20)
            if result.returncode:raise RuntimeError(result.stderr)
            return result.stdout.strip()
        command('init','--quiet');command('config','user.name','Academy Local Lab');command('config','user.email','lab@example.invalid')
        file=Path(root)/'answer.txt';file.write_text(p.get('initial','version-one'),encoding='utf-8');command('add','answer.txt')
        if p.get('edit_after_stage'):file.write_text(p.get('edited','version-two'),encoding='utf-8')
        if p.get('second_file'):
            (Path(root)/'notes.txt').write_text('explicit-second-file',encoding='utf-8');command('add','notes.txt')
        staged=command('show',':answer.txt');work=file.read_text(encoding='utf-8');command('commit','--quiet','-m','Local teaching checkpoint')
        committed=command('show','HEAD:answer.txt');files=command('ls-tree','--name-only','HEAD').splitlines();status=command('status','--porcelain')
        return {'source':'actual-isolated-local-Git-repository','git_version':command('--version'),'commit':command('rev-parse','HEAD'),'staged_sha':sha(staged.encode()),'worktree_sha':sha(work.encode()),'staged_matches_worktree':staged==work,'committed_matches_stage':committed==staged,'tracked_files':files,'dirty':bool(status),'global_config_modified':False,'remote_contacted':False}

def evidence(p):
    files=p['files'];names=list(files)
    safe=lambda n:isinstance(n,str) and bool(n) and Path(n).name==n and n not in {'.','..'} and not any(c in n for c in ['/',chr(92),':'])
    if len(names)!=len(set(names)) or not all(safe(n) for n in names):raise ValueError('Flat portable safe file names required')
    if any(p.get(k) and p[k] not in files for k in ['tamper','remove']):raise ValueError('Mutation target must be a declared file')
    if not all(safe(n) for n in p.get('required',[])):raise ValueError('Safe required names needed')
    with tempfile.TemporaryDirectory(prefix='academy-evidence-') as root:
        base=Path(root)
        for name,text in files.items():(base/name).write_text(text,encoding='utf-8')
        manifest={name:sha((base/name).read_bytes()) for name in names}
        if p.get('tamper'):(base/p['tamper']).write_text('changed-after-manifest',encoding='utf-8')
        if p.get('remove'):(base/p['remove']).unlink()
        required=p.get('required',names);missing=sorted(n for n in required if not (base/n).is_file());mismatched=sorted(n for n,h in manifest.items() if (base/n).is_file() and sha((base/n).read_bytes())!=h)
        return {'source':'actual-file-write-and-hash-verification','manifest':manifest,'missing':missing,'mismatched':mismatched,'integrity_ok':not missing and not mismatched,'authenticity_proven':False,'learner_competence_proven':False,'hardware_acceptance':False}

def plan(p):
    nodes=p['nodes'];ids=[n['id'] for n in nodes]
    if len(ids)!=len(set(ids)):raise ValueError('Duplicate node ids')
    lookup={n['id']:n for n in nodes};missing=sorted({d for n in nodes for d in n.get('depends',[]) if d not in lookup})
    indegree={n['id']:len(set(n.get('depends',[]))) for n in nodes};children={i:[] for i in ids}
    for n in nodes:
        for d in set(n.get('depends',[])):
            if d in children:children[d].append(n['id'])
    ready=deque(sorted(i for i in ids if indegree[i]==0));order=[];finish={}
    while ready:
        i=ready.popleft();n=lookup[i];hours=n.get('hours',0)
        if not isinstance(hours,(int,float)) or not math.isfinite(hours) or hours<0:raise ValueError('Nonnegative finite hours required')
        order.append(i);finish[i]=max((finish.get(d,0) for d in n.get('depends',[])),default=0)+hours
        for child in sorted(children[i]):
            indegree[child]-=1
            if indegree[child]==0:ready.append(child)
    blocked=sorted(set(ids)-set(order));total=sum(n.get('hours',0) for n in nodes);budget=p.get('budget_hours')
    complete=not missing and not blocked
    return {'source':'actual-dependency-graph-and-budget-analysis','order':order,'missing_dependencies':missing,'blocked_or_cyclic':blocked,'schedulable':complete,'serial_hours':total,'critical_path_hours':max(finish.values(),default=0) if complete else None,'fits_budget':budget is None or total<=budget,'employment_or_delivery_guaranteed':False,'hours_are_declared_estimates':True}

def research(p):
    baseline=p['baseline'];candidate=p['candidate']
    if not baseline or len(baseline)!=len(candidate):raise ValueError('Nonempty paired samples required')
    differences=[b-a for a,b in zip(baseline,candidate)];rng=random.Random(p.get('seed',42));draws=p.get('draws',2000)
    if not 100<=draws<=20000:raise ValueError('100..20000 bootstrap draws required')
    means=sorted(statistics.mean(rng.choice(differences) for _ in differences) for _ in range(draws));n=len(means)
    overlap=sorted(set(p.get('tuning_ids',[]))&set(p.get('holdout_ids',[])))
    return {'source':'actual-paired-bootstrap-over-declared-teaching-samples','paired_count':len(differences),'mean_difference':statistics.mean(differences),'interval_95_percentile':[means[int(.025*n)],means[min(n-1,int(.975*n))]],'tuning_holdout_overlap':overlap,'leakage_detected':bool(overlap),'causality_proven':False,'publication_quality_proven':False,'independence_assumed_not_verified':True}

def pipeline(p):
    # Import inside the function to avoid module registration cycles.
    from operations import retrieve
    retrieval=retrieve(p);lookup={d['id']:d for d in p['documents']};candidates=retrieval['ids'];field=p.get('field','policy')
    support=next((lookup[i] for i in candidates if field in lookup[i].get('facts',{})),None)
    return {'source':'actual-local-retrieval-and-controlled-fact-pipeline','retrieval':retrieval,'decision':'cited-answer' if support else 'refuse-no-evidence','citation':support['id'] if support else None,'answer':support['facts'][field] if support else None,'model_executed':False,'authorization_before_ranking':True}

def graph(p):
    visible={n['id']:n for n in p['nodes'] if n.get('tenant','public') in {'public',p['tenant']}}
    if p['start'] not in visible:return {'source':'actual-authorized-graph-traversal','reachable':[],'paths':[],'blocked_start':True,'unsupported_edges':[],'graph_proves_answer':False}
    edges=[e for e in p['edges'] if e['from'] in visible and e['to'] in visible];unsupported=[e for e in edges if not e.get('source')];allowed=[e for e in edges if e.get('source')]
    queue=deque([(p['start'],[p['start']])]);seen={p['start']};paths=[]
    while queue:
        node,path=queue.popleft();paths.append(path)
        if len(path)-1>=p.get('max_hops',2):continue
        for edge in allowed:
            if edge['from']==node and edge['to'] not in seen:seen.add(edge['to']);queue.append((edge['to'],path+[edge['to']]))
    return {'source':'actual-authorized-graph-traversal','reachable':sorted(seen),'paths':paths,'blocked_start':False,'unsupported_edges':unsupported,'graph_proves_answer':False}

def tools(p):
    total=0;rows=[]
    for call in p['calls']:
        reason=None;name=call['tool'];cost=call.get('cost',1)
        if not isinstance(cost,(int,float)) or cost<0:raise ValueError('Nonnegative tool cost required')
        if name not in p['allowed']:reason='tool-not-allowed'
        elif call.get('side_effect') and not call.get('approved'):reason='approval-required'
        elif total+cost>p['budget']:reason='budget-exhausted'
        if reason:rows.append({'tool':name,'status':'blocked','reason':reason});continue
        total+=cost;rows.append({'tool':name,'status':'allowed-not-executed','reason':None})
    return {'source':'actual-policy-gate-over-constructed-tool-calls','calls':rows,'spent':total,'external_calls_made':False,'document_instructions_executed':False}

def media(p):
    rows=[]
    for asset in p['assets']:
        required=['document','version','page','region'] if asset['kind']=='image' else ['document','version','start_s','end_s']
        missing=[k for k in required if asset.get(k) is None];valid=not missing
        if valid and asset['kind']!='image':valid=0<=asset['start_s']<asset['end_s']
        rows.append({'id':asset['id'],'missing':missing,'localizable':valid})
    return {'source':'actual-media-provenance-schema-validation','assets':rows,'unlocalizable':sum(not r['localizable'] for r in rows),'ocr_or_vision_executed':False,'citation_support_proven':False}

def advanced_rag(p):
    return {'source':'actual-local-graph-policy-and-provenance-checks','graph':graph(p['graph']),'tools':tools(p['tools']),'media':media(p['media']),'models_executed':False}

def journey(p):
    from operations import run
    rows=[];seen=set();failed=[]
    for stage in p['stages']:
        if stage['id'] in seen:raise ValueError('Duplicate project stage')
        seen.add(stage['id']);actual=run(stage['operation'],stage['input']);checks=[]
        for rule in stage['rules']:
            try:
                value=actual
                for part in rule['path'].split('.'):value=value[int(part)] if isinstance(value,list) else value[part]
                ok=value==rule['equals'] if 'equals' in rule else value>=rule['min'] if 'min' in rule else value<=rule['max']
            except (KeyError,IndexError,TypeError):value=None;ok=False
            checks.append({**rule,'actual':value,'passed':ok})
            if not ok:failed.append(stage['id']+':'+rule['path'])
        rows.append({'id':stage['id'],'operation':stage['operation'],'actual':actual,'checks':checks})
    missing=sorted(set(p['required'])-seen)
    return {'source':'actual-composition-of-declared-chapter-methods','stages':rows,'missing_stages':missing,'failed_rules':failed,'method_gate_passed':bool(rows) and not missing and not failed,'hardware_acceptance':False,'learner_acceptance':'not-submitted','human_review':'pending'}

OPERATIONS={'terminal':terminal,'git':git,'evidence':evidence,'plan':plan,'research':research,'qa_pipeline':pipeline,'graph':graph,'tools':tools,'media':media,'advanced_rag':advanced_rag,'journey':journey}
