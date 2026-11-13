"""Profile-driven experiments for an already running service; never starts or tunes it."""
from __future__ import annotations
import argparse
import concurrent.futures
import hashlib
import html
import json
import os
import statistics
import time
import urllib.error
import urllib.request
from datetime import datetime,timezone
from pathlib import Path
from environment import (ROOT,read_json,dump_json,validate_profile,readiness,comparison_contract,changed_fields,TUNABLES)
from lab import measure,summarize,write_jsonl


def digest(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def headers(profile):
    value=os.environ.get(profile['protocol'].get('api_key_env','MODEL_API_KEY'))
    return {'Authorization':'Bearer '+value} if value else {}


def quality(text,rule):
    """Deliberately narrow rule. Unknown rule/label stays unknown, never passes."""
    if not rule:return None
    try:answer=json.loads(text)
    except (ValueError,TypeError):return False
    return isinstance(answer,dict) and set(answer)=={'answer'} and type(answer['answer']) is str and answer['answer']==rule['answer']


def workload(path):
    rows=[json.loads(line) for line in Path(path).read_text(encoding='utf-8-sig').splitlines() if line.strip()]
    if not rows or len({r['case_id'] for r in rows})!=len(rows):raise ValueError('Unique nonempty workload cases required')
    if not all(isinstance(r.get('prompt'),str) and r['prompt'] for r in rows):raise ValueError('Every case needs a prompt')
    return rows


def capture_metrics(profile,path):
    request=urllib.request.Request(profile['protocol']['base_url'].rstrip('/')+'/metrics',headers=headers(profile))
    try:
        with urllib.request.urlopen(request,timeout=10) as r:body=r.read().decode('utf-8')
        Path(path).write_text(body,encoding='utf-8');return {'available':True,'file':Path(path).name}
    except (OSError,ValueError) as e:
        return {'available':False,'error':type(e).__name__,'http_status':e.code if isinstance(e,urllib.error.HTTPError) else None}


def collect(profile,cases,count,concurrency,timeout,max_tokens,rules,source='live-service'):
    if count<1 or concurrency<1 or timeout<=0 or max_tokens<1:raise ValueError('Invalid collection limits')
    def attempt(i):
        case=cases[i%len(cases)]
        row=measure(profile['protocol']['base_url'],profile['model']['served_name'],f'request-{i:05}',
                    timeout=timeout,source=source,prompt=case['prompt'],max_tokens=max_tokens,
                    headers=headers(profile),request_options=profile['protocol'].get('request_options'))
        row.update(case_id=case['case_id'],input_class=case.get('input_class','unspecified'),
                   prompt=case['prompt'],configured_output_limit=max_tokens,
                   quality_method='structured-exact-v1',quality_scope='controlled material QA; not open business correctness')
        row['quality_pass']=quality(row.get('text'),rules.get(case['case_id'])) if row['status']=='ok' else None
        return row
    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as pool:return list(pool.map(attempt,range(count)))


def seal(out,manifest):
    manifest['files']={p.relative_to(out).as_posix():digest(p) for p in sorted(out.rglob('*')) if p.is_file() and p.name!='manifest.json'}
    dump_json(out/'manifest.json',manifest)


def run(profile,inventory,cases,rules,out,requests=30,concurrency=2,repeat=3,warmup=2,timeout=60,max_tokens=128,ttft=1,tpot_ms=50,hourly_cost=0):
    validate_profile(profile,live=True)
    issues=readiness(profile,inventory)
    if issues:raise ValueError('Service host preflight not ready: '+', '.join(issues))
    if repeat<1 or warmup<0:raise ValueError('Invalid repeat or warmup count')
    if set(rules.get('cases',{}))!={c['case_id'] for c in cases}:raise ValueError('Every workload case needs exactly one quality rule')
    if rules.get('schema')!='jinbei.quality-rule.v1':raise ValueError('Unknown quality schema')
    if requests<len(cases):raise ValueError('Every measurement must cover the workload')
    if max_tokens+1>profile['server']['parameters']['max_model_len']:raise ValueError('Output budget exceeds declared context limit')
    # A fresh directory prevents accidental rewriting of raw evidence.
    out=Path(out);out.mkdir(parents=True,exist_ok=False)
    dump_json(out/'profile.json',profile);dump_json(out/'inventory.json',inventory)
    dump_json(out/'workload.json',cases);dump_json(out/'quality-rules.json',rules)
    summaries=[];windows=[]
    for index in range(repeat):
        directory=out/f'run-{index+1:02}';directory.mkdir()
        if warmup:write_jsonl(directory/'warmup.jsonl',collect(profile,cases,warmup,1,timeout,max_tokens,rules['cases']))
        before=capture_metrics(profile,directory/'metrics-before.txt')
        began=datetime.now(timezone.utc).isoformat()
        rows=collect(profile,cases,requests,concurrency,timeout,max_tokens,rules['cases'])
        ended=datetime.now(timezone.utc).isoformat()
        after=capture_metrics(profile,directory/'metrics-after.txt')
        write_jsonl(directory/'requests.jsonl',rows)
        summary=summarize(rows,ttft,tpot_ms/1000,hourly_cost)
        summary.update(metrics_before=before,metrics_after=after,cost_status='unpriced' if hourly_cost==0 else 'declared-resource-hourly-rate')
        if hourly_cost==0:summary.update(window_cost=None,cost_per_million_qualified_output_tokens=None)
        dump_json(directory/'summary.json',summary);summaries.append(summary);windows.append({'started_utc':began,'ended_utc':ended})
    manifest={'schema':'jinbei.experiment.v1','source':'live-service','profile_status':profile['validation_status'],
              'captured_at':datetime.now(timezone.utc).isoformat(),'contract':comparison_contract(profile),
              'measurement':{'requests':requests,'concurrency':concurrency,'repeat':repeat,'warmup':warmup,'timeout_s':timeout,'max_tokens':max_tokens,'ttft_s':ttft,'avg_tpot_ms':tpot_ms,'hourly_cost':hourly_cost},
              'workload_sha256':digest(out/'workload.json'),'quality_rules_sha256':digest(out/'quality-rules.json'),
              'windows':windows,'measurement_client':'Python standard-library closed loop',
              'host_evidence_note':'Inventory checks package versions and availability. Driver/firmware/CANN/digest fields are declared and require review against deployment logs.',
              'script_sha256':{p.name:digest(p) for p in [ROOT/'lab.py',ROOT/'environment.py',ROOT/'experiment.py']}}
    seal(out,manifest)
    body=''.join('<tr><th>run-'+str(i+1).zfill(2)+'</th>'+''.join('<td>'+html.escape(str(value))+'</td>' for value in [s['requests'],s['failures'],s['quality_evaluated'],round(s['success_output_tok_s'],3),round(s['quality_and_latency_goodput_req_s'],3),'未定价' if s['window_cost'] is None else round(s['window_cost'],6)])+'</tr>' for i,s in enumerate(summaries))
    report='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>真实服务采集报告</title><style>body{font:15px/1.9 system-ui;max-width:1100px;margin:40px auto;padding:20px;color:#193947}table{border-collapse:collapse;width:100%}td,th{padding:12px;border:1px solid #b1c8d0;text-align:left}aside{background:#edf4f6;padding:20px}a{color:#195f78}</style><h1>真实服务采集报告 · 待工程评审</h1><aside>source=live-service。运行在已声明服务上的客户端闭环采集，不自动证明设备、容量或生产质量通过验收。参考配置状态：'+html.escape(profile['validation_status'])+'。</aside><p>质量规则：'+html.escape(rules['scope'])+'</p><table><tr><th>轮次</th><th>请求</th><th>失败</th><th>质量已评估</th><th>成功输出 tok/s</th><th>质量与时延达标 req/s</th><th>窗口费用</th></tr>'+body+'</table><h2>复查证据</h2><p><a href="profile.json">冻结档案</a> · <a href="inventory.json">服务端环境</a> · <a href="workload.json">请求材料</a> · <a href="quality-rules.json">质量规则</a> · <a href="manifest.json">窗口与文件校验</a></p><p>逐轮目录保留 warmup、requests、metrics 和 summary。检查长度、失败、未知项、实际生效配置及重复波动，再填写一页决定。</p></html>'
    (out/'report.html').write_text(report,encoding='utf-8')
    seal(out,manifest)
    print(json.dumps({'out':str(out),'repeats':len(summaries),'requests':sum(s['requests'] for s in summaries),'status':'collected-needs-review','quality_rule':rules['scope']},ensure_ascii=False,indent=2))
    return summaries


def verify(directory):
    directory=Path(directory);manifest=read_json(directory/'manifest.json')
    if manifest.get('schema')!='jinbei.experiment.v1' or manifest.get('source')!='live-service':raise ValueError('Expected a live-service experiment manifest')
    for name,expected in manifest['files'].items():
        target=(directory/name).resolve()
        if not target.is_relative_to(directory.resolve()) or digest(target)!=expected:raise ValueError('Evidence hash mismatch: '+name)
    if digest(directory/'workload.json')!=manifest['workload_sha256'] or digest(directory/'quality-rules.json')!=manifest['quality_rules_sha256']:raise ValueError('Contract evidence mismatch')
    # Recalculate all decision inputs from raw requests, never trust a copied summary.
    settings=manifest['measurement'];summaries=[]
    for index in range(settings['repeat']):
        rows=[json.loads(line) for line in (directory/f'run-{index+1:02}'/'requests.jsonl').read_text(encoding='utf-8').splitlines() if line.strip()]
        if any(r.get('source')!='live-service' for r in rows):raise ValueError('Non-live records in a live experiment')
        if len(rows)!=settings['requests'] or len({r['request_id'] for r in rows})!=len(rows):raise ValueError('Incomplete request inventory')
        summaries.append(summarize(rows,settings['ttft_s'],settings['avg_tpot_ms']/1000,settings['hourly_cost']))
    return manifest,summaries


def compare(before,after,parameter):
    if parameter not in TUNABLES:raise ValueError('Declare one reviewed server parameter')
    a,sa=verify(before);b,sb=verify(after)
    if a['measurement']!=b['measurement'] or a['workload_sha256']!=b['workload_sha256'] or a['quality_rules_sha256']!=b['quality_rules_sha256'] or a['script_sha256']!=b['script_sha256']:
        raise ValueError('Workload, rules, collector, thresholds or client conditions changed')
    changes=changed_fields(a['contract'],b['contract'])
    if changes!=['server.parameters.'+parameter]:raise ValueError('Not the declared single-variable comparison: '+', '.join(changes))
    def view(summaries):
        values=[s['quality_and_latency_goodput_req_s'] for s in summaries]
        return {'goodput_each_run':values,'goodput_median':statistics.median(values),'goodput_range':[min(values),max(values)],
                'success_output_each_run':[s['success_output_tok_s'] for s in summaries],
                'failures':sum(s['failures'] for s in summaries),'unknown_quality':sum(s['successful']-s['quality_evaluated'] for s in summaries),
                'incomplete_metrics':sum(s['successful']-s['metric_complete'] for s in summaries)}
    return {'status':'human-review-required','changed':changes,'baseline':view(sa),'candidate':view(sb),
            'note':'Repeated closed-loop smoke workload is not a production capacity claim. Inspect quality, input/output lengths, failures, timestamps, server configuration evidence and profiler overhead before adoption.'}


def main():
    parser=argparse.ArgumentParser(description=__doc__);sub=parser.add_subparsers(dest='command',required=True)
    smoke=sub.add_parser('smoke');smoke.add_argument('--profile',default=str(ROOT/'profiles/ascend-a2.json'))
    live=sub.add_parser('run');live.add_argument('--profile',required=True);live.add_argument('--inventory',required=True);live.add_argument('--out',required=True)
    live.add_argument('--workload',default=str(ROOT/'workloads/acceptance.jsonl'));live.add_argument('--rules',default=str(ROOT/'workloads/quality-rules.json'))
    for name,default,kind in [('requests',30,int),('concurrency',2,int),('repeat',3,int),('warmup',2,int),('timeout',60,float),('max-tokens',128,int),('ttft',1,float),('tpot-ms',50,float),('hourly-cost',0,float)]:live.add_argument('--'+name,type=kind,default=default)
    diff=sub.add_parser('compare');diff.add_argument('baseline');diff.add_argument('candidate');diff.add_argument('--parameter',required=True,choices=sorted(TUNABLES))
    args=parser.parse_args()
    if args.command=='compare':print(json.dumps(compare(args.baseline,args.candidate,args.parameter),ensure_ascii=False,indent=2));return 0
    profile=read_json(args.profile);validate_profile(profile)
    if args.command=='smoke':
        row=measure(profile['protocol']['base_url'],profile['model']['served_name'],'smoke-001',headers=headers(profile),request_options=profile['protocol'].get('request_options'))
        print(json.dumps({k:row.get(k) for k in ['source','status','metric_complete','output_tokens','ttft_s','avg_tpot_s','issues']},ensure_ascii=False,indent=2))
        return 0 if row['metric_complete'] else 2
    run(profile,read_json(args.inventory),workload(args.workload),read_json(args.rules),Path(args.out),args.requests,args.concurrency,args.repeat,args.warmup,args.timeout,args.max_tokens,args.ttft,args.tpot_ms,args.hourly_cost);return 0


if __name__=='__main__':raise SystemExit(main())
