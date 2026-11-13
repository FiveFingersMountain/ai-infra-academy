"""Explicit, read-only/capability probes for an EXISTING authorized environment.

No provisioning, deployment, package installation or cloud billing operation.
"""
from __future__ import annotations
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import time
import urllib.error
import urllib.request
from urllib.parse import urlsplit


def read(path):return json.loads(Path(path).read_text(encoding='utf-8-sig'))


def missing(profile):
    kind=profile.get('kind');fields={'chat':['base_url','model','model_revision','tokenizer_revision'],
        'http':['base_url'],'cluster':['kubectl_context','resource_key'],'training':['hardware','framework_version'],'evidence':['evidence_directory']}
    if kind not in fields:raise ValueError('Unknown environment kind')
    return [key for key in fields[kind] if not profile.get(key) or str(profile[key]).startswith('REPLACE')]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None


def origin(profile):
    url=profile['base_url'];parts=urlsplit(url)
    if parts.scheme not in {'http','https'} or not parts.netloc or parts.username or parts.password or parts.query or parts.fragment or parts.path not in {'','/'}:
        raise ValueError('Use an HTTP(S) origin without embedded credentials or /v1 path')
    return url.rstrip('/')


def probe(profile,execute=False,requests=1):
    absent=missing(profile)
    if absent or not execute:return {'status':'configuration-required' if absent else 'ready-to-probe','missing':absent,'executed':False,'hardware_verified':False}
    kind=profile['kind']
    if kind=='evidence':
        target=Path(profile['evidence_directory']);return {'status':'needs-human-review','executed':True,'exists':target.is_dir(),'hardware_verified':False,'note':'Directory presence is not evidence quality or ability certification.'}
    if kind=='training':return {'status':'run-training-probe-on-target','executed':False,'hardware_verified':False,'command':'torchrun --standalone --nproc_per_node=1 training_probe.py --device npu --out live-training.json'}
    if kind=='cluster':
        tool=shutil.which('kubectl')
        if not tool:raise ValueError('kubectl is unavailable; no cluster probe executed')
        snapshots={}
        for resource in ['nodes','pods','events']:
            command=[tool,'--context',profile['kubectl_context'],'get',resource]
            if resource!='nodes':command+=['--all-namespaces']
            result=subprocess.run(command+['-o','json'],capture_output=True,text=True,timeout=30)
            if result.returncode:raise ValueError('Read-only kubectl probe failed for '+resource+'; inspect it in the authorized terminal')
            snapshots[resource]=json.loads(result.stdout)
        return {'source':'actual-authorized-cluster-snapshot','executed':True,'snapshots':snapshots,'resource_key':profile['resource_key'],'device_health_and_isolation_verified':False}
    base=origin(profile);opener=urllib.request.build_opener(NoRedirect())
    key=os.environ.get(profile.get('api_key_env','MODEL_API_KEY'))
    headers={'Authorization':'Bearer '+key} if key else {}
    if kind=='http':
        rows=[]
        for path in ['/healthz','/readyz']:
            request=urllib.request.Request(base+path,headers=headers);start=time.perf_counter()
            try:
                with opener.open(request,timeout=10) as response:rows.append({'path':path,'status':response.status,'body':response.read(10000).decode('utf-8','replace'),'client_s':time.perf_counter()-start})
            except urllib.error.HTTPError as error:rows.append({'path':path,'status':error.code,'client_s':time.perf_counter()-start})
        return {'source':'actual-http-capability-probe','executed':True,'requests':rows,'deployment_or_hardware_validated':False}
    if not 1<=requests<=32:raise ValueError('Smoke probe supports 1..32 requests; use the benchmark workflow for formal measurement')
    try:from transport import sse_events,record_stream
    except ModuleNotFoundError:
        import importlib.util
        source=Path(__file__).resolve().parents[1]/'p1-trustworthy/lab.py'
        spec=importlib.util.spec_from_file_location('academy_transport',source);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
        sse_events,record_stream=module.sse_events,module.record_stream
    from lab_core import retrieve
    data=read(Path(__file__).with_name('inputs.json'));rows=[]
    for i in range(requests):
        question=data['questions'][i%len(data['questions'])]
        hits=retrieve(data['documents'],question['query'],question['tenant'])
        visible=[d['text'] for hit in hits for d in data['documents'] if d['id']==hit['id']]
        prompt='只根据材料回答问题，缺失则answer为UNKNOWN。只输出JSON对象 {"answer":"值"}。\n材料：'+'\n'.join(visible)+'\n问题：'+question['query']
        payload={'model':profile['model'],'messages':[{'role':'user','content':prompt}],'stream':True,'stream_options':{'include_usage':True},'max_tokens':128,'temperature':0}
        if profile.get('chat_template_kwargs') is not None:payload['chat_template_kwargs']=profile['chat_template_kwargs']
        request=urllib.request.Request(base+'/v1/chat/completions',data=json.dumps(payload).encode(),headers={'Content-Type':'application/json',**headers})
        start=time.perf_counter();events=[]
        try:
            with opener.open(request,timeout=30) as response:
                for event in sse_events(response):events.append((time.perf_counter(),event))
            row=record_stream(events,start,time.perf_counter(),f'smoke-{i:03}','live-service')
            try:answer=json.loads(row['text']);quality=type(answer) is dict and answer=={'answer':question['expected']}
            except (ValueError,TypeError):quality=False
            row.update(quality_pass=quality,quality_scope='closed-material exact answer only',case_id=question['id'])
        except (OSError,ValueError) as error:
            row={'request_id':f'smoke-{i:03}','source':'live-service','status':'probe_error','metric_complete':False,'error_type':type(error).__name__,'http_status':error.code if isinstance(error,urllib.error.HTTPError) else None,'partial_stream_events':[{'elapsed_s':t-start,'event':e} for t,e in events]}
        rows.append(row)
    return {'source':'actual-compatible-chat-capability-probe','executed':True,'hardware_verified':False,'requests':rows,
            'scope':'small protocol/quality check, not capacity or NPU performance acceptance; use frozen P1 benchmark for repeated measurement'}


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--profile',default='profiles/environment.json');parser.add_argument('--execute',action='store_true');parser.add_argument('--requests',type=int,default=1);parser.add_argument('--out',default='live-probe.json')
    args=parser.parse_args();profile=read(args.profile)
    if args.execute and missing(profile):raise ValueError('Fill the target profile first: '+','.join(missing(profile)))
    result=probe(profile,args.execute,args.requests)
    if args.execute:
        path=Path(args.out)
        with path.open('x',encoding='utf-8') as output:json.dump(result,output,ensure_ascii=False,indent=2)
        print(json.dumps({'saved':str(path),'status':result.get('status'),'executed':result['executed'],'hardware_verified':False},ensure_ascii=False))
    else:print(json.dumps(result,ensure_ascii=False,indent=2))
    return 2 if result.get('missing') else 0


if __name__=='__main__':raise SystemExit(main())
