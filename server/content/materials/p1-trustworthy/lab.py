"""Trustworthy inference measurement. Python 3.11+, standard library only.

Client-observed timings are not GPU kernel timings. SSE chunks are never tokens.
"""
from __future__ import annotations
import argparse
import concurrent.futures
import heapq
import json
import math
import re
import socket
import statistics
import time
import urllib.error
import urllib.request
from pathlib import Path

SCHEMA = 'jinbei.trustworthy-measurement.v1'


def sse_events(lines):
    data = []
    for raw in lines:
        line = raw.decode('utf-8') if isinstance(raw, bytes) else raw
        line = line.rstrip('\r\n')
        if not line:
            if data:
                value = '\n'.join(data)
                data = []
                if value == '[DONE]':
                    yield {'_stream_done': True}
                    return
                event=json.loads(value)
                if not isinstance(event,dict):raise ValueError('SSE data must be a JSON object')
                yield event
            continue
        if line.startswith('data:'):
            data.append(line[5:].lstrip(' '))
    if data:
        value = '\n'.join(data)
        if value != '[DONE]':
            yield json.loads(value)


def record_stream(events, started, finished, request_id='example', source='protocol-simulation'):
    """Pure record builder. events is (client time, decoded SSE object)."""
    events=list(events)
    first = last = None
    tokens = None
    input_tokens = None
    chunks = 0
    text = []
    finish_reason = None
    done = False
    for timestamp, event in events:
        if not isinstance(event,dict):raise ValueError('SSE data must be a JSON object')
        if event.get('_stream_done'):done=True;continue
        usage = event.get('usage')
        if isinstance(usage, dict) and type(usage.get('prompt_tokens')) is int:
            input_tokens = usage['prompt_tokens']
        if isinstance(usage, dict) and type(usage.get('completion_tokens')) is int:
            if usage['completion_tokens'] >= 0:
                tokens = usage['completion_tokens']
        for choice in event.get('choices') or []:
            if choice.get('index', 0) != 0:
                continue
            if choice.get('finish_reason') is not None:
                finish_reason = choice['finish_reason']
            content = (choice.get('delta') or {}).get('content')
            if isinstance(content, str) and content:
                first = timestamp if first is None else first
                last = timestamp
                chunks += 1
                text.append(content)
    ttft = first - started if first is not None else None
    tpot = (last - first) / (tokens - 1) if tokens is not None and tokens > 1 and chunks > 1 else None
    problems = []
    if first is None: problems.append('no_text')
    if tokens is None: problems.append('missing_completion_usage')
    if tokens == 0: problems.append('zero_output_tokens')
    if tokens == 1: problems.append('single_token_tpot_undefined')
    if tokens is not None and tokens>1 and chunks==1:problems.append('single_text_event_timing_undefined')
    if finish_reason is None: problems.append('missing_finish_reason')
    if not done: problems.append('missing_done_marker')
    return dict(schema=SCHEMA, request_id=request_id, source=source, status='ok',
                started_s=started, finished_s=finished, e2e_s=finished-started,
                first_text_s=first, last_text_s=last, ttft_s=ttft,
                avg_tpot_s=tpot, output_tokens=tokens, input_tokens=input_tokens, text_chunks=chunks,
                text=''.join(text), finish_reason=finish_reason, quality_pass=None,
                stream_events=[{'client_elapsed_s':timestamp-started,'event':event} for timestamp,event in events],
                metric_complete=not problems, issues=problems)


def measure(base_url, model, request_id, timeout=10, chunk_group=4, source='live-service', prompt='Explain KV Cache in three sentences.', simulation_mode='ok', max_tokens=128, headers=None, request_options=None):
    url = base_url.rstrip('/') + '/v1/chat/completions'
    payload = dict(model=model, messages=[{'role':'user','content':prompt}], stream=True,
                   stream_options={'include_usage':True}, temperature=0, max_tokens=max_tokens)
    if request_options:
        if set(request_options)-{'chat_template_kwargs'}:raise ValueError('Unsupported request option')
        payload.update(request_options)
    if source == 'protocol-simulation': payload.update(lab_chunk_group=chunk_group,lab_mode=simulation_mode)
    request = urllib.request.Request(url, data=json.dumps(payload).encode('utf-8'),
                                     headers={'Content-Type':'application/json','Accept':'text/event-stream',**(headers or {})})
    started = time.perf_counter()
    events = []
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            for event in sse_events(response): events.append((time.perf_counter(), event))
        return record_stream(events, started, time.perf_counter(), request_id, source)
    except Exception as error:
        finished = time.perf_counter()
        status = 'http_error' if isinstance(error, urllib.error.HTTPError) else 'timeout' if isinstance(error, (TimeoutError, socket.timeout)) else 'protocol_error' if isinstance(error, (ValueError, KeyError)) else 'transport_error'
        return dict(schema=SCHEMA, request_id=request_id, source=source, status=status,
                    started_s=started, finished_s=finished, e2e_s=finished-started,
                    ttft_s=None, avg_tpot_s=None, output_tokens=None, text_chunks=None,
                    quality_pass=None, metric_complete=False, issues=[type(error).__name__],
                    partial_stream_events=[{'client_elapsed_s':timestamp-started,'event':event} for timestamp,event in events],
                    http_status=error.code if isinstance(error, urllib.error.HTTPError) else None)


def benchmark(base_url, model, requests=12, concurrency=2, timeout=10, source='live-service', chunk_group=4):
    if requests < 1 or concurrency < 1 or timeout <= 0: raise ValueError('Positive requests, concurrency and timeout required')
    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as pool:
        futures = [pool.submit(measure, base_url, model, f'request-{i:04}', timeout, chunk_group, source) for i in range(requests)]
        return [future.result() for future in futures]


def percentile(values, q):
    values = sorted(v for v in values if v is not None and math.isfinite(v))
    if not values: return None
    position = (len(values)-1) * q
    lo, hi = math.floor(position), math.ceil(position)
    return values[lo] + (values[hi]-values[lo]) * (position-lo)


def summarize(records, ttft_limit=1.0, tpot_limit=.05, hourly_cost=12.0):
    if not records: raise ValueError('No records')
    if min(ttft_limit, tpot_limit) <= 0 or hourly_cost < 0: raise ValueError('Invalid thresholds or cost')
    if not all(math.isfinite(v) for v in [ttft_limit,tpot_limit,hourly_cost]):raise ValueError('Thresholds and cost must be finite')
    for row in records:
        if not all(isinstance(row.get(k),(int,float)) and math.isfinite(row[k]) for k in ['started_s','finished_s']):raise ValueError('Invalid record clock')
        if row['finished_s']<row['started_s']:raise ValueError('Record ends before it starts')
        for key in ['ttft_s','avg_tpot_s']:
            value=row.get(key)
            if value is not None and (not isinstance(value,(int,float)) or not math.isfinite(value) or value<0):raise ValueError('Invalid latency')
        value=row.get('output_tokens')
        if value is not None and (type(value) is not int or value<0):raise ValueError('Invalid token count')
    sources = {r['source'] for r in records}
    if len(sources) != 1: raise ValueError('Do not merge synthetic and live measurements')
    started, finished = min(r['started_s'] for r in records), max(r['finished_s'] for r in records)
    window = finished-started
    if window <= 0: raise ValueError('Measurement window must be positive')
    successes = [r for r in records if r['status']=='ok']
    complete = [r for r in successes if r.get('metric_complete')]
    latency_ok = [r for r in complete if r['ttft_s']<=ttft_limit and r['avg_tpot_s']<=tpot_limit]
    eligible = [r for r in latency_ok if r.get('quality_pass') is True]
    output = sum(r.get('output_tokens') or 0 for r in successes)
    eligible_output = sum(r['output_tokens'] for r in eligible)
    cost = window/3600*hourly_cost
    return dict(schema=SCHEMA, source=next(iter(sources)), requests=len(records), successful=len(successes),
                failures=len(records)-len(successes), error_rate=(len(records)-len(successes))/len(records),
                metric_complete=len(complete), quality_evaluated=sum(r.get('quality_pass') is not None for r in successes),
                measurement_window_s=window, success_output_tokens=output,
                success_output_tok_s=output/window, latency_goodput_req_s=len(latency_ok)/window,
                quality_and_latency_goodput_req_s=len(eligible)/window,
                qualified_requests=len(eligible), qualified_output_tokens=eligible_output,
                ttft_p50_s=percentile([r.get('ttft_s') for r in successes],.5),
                ttft_p95_s=percentile([r.get('ttft_s') for r in successes],.95),
                avg_tpot_p95_s=percentile([r.get('avg_tpot_s') for r in successes],.95),
                p95_method='linear interpolation over per-request observations',
                ttft_limit_s=ttft_limit, avg_tpot_limit_s=tpot_limit,
                assumed_hourly_resource_cost=hourly_cost, window_cost=cost,
                cost_per_million_qualified_output_tokens=cost/eligible_output*1e6 if eligible_output else None,
                warnings=(['quality_not_fully_evaluated'] if any(r.get('quality_pass') is None for r in successes) else [])+
                         (['incomplete_metrics'] if len(complete)!=len(successes) else []))


SAMPLE = re.compile(r'^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\{(.*)\})?\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)(?:\s+\d+)?$')
LABEL = re.compile(r'([a-zA-Z_][a-zA-Z0-9_]*)="((?:\\.|[^"\\])*)"')


def parse_metrics(text):
    result = []
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith('#'): continue
        match = SAMPLE.fullmatch(line)
        if not match: continue
        labels = {k:json.loads('"'+v+'"') for k,v in LABEL.findall(match[2] or '')}
        result.append({'name':match[1], 'labels':labels, 'value':float(match[3])})
    return result


def metric_value(samples, names, labels):
    found = [r for r in samples if r['name'] in names and r['labels']==labels]
    if len(found)!=1: raise ValueError(f'Expected one metric for exact labels, found {len(found)}')
    return found[0]['value']


def counter_delta(before, after):
    return {'delta':after-before,'reset':False} if after>=before else {'delta':None,'reset':True}


def scenarios(count=100):
    """Deterministic TEACHING data, not an engine simulator or GPU benchmark."""
    result = []
    for scenario, budget in [('baseline',1024),('candidate',4096),('balanced',2048)]:
        ready = [0.0]*6
        for i in range(count):
            start = heapq.heappop(ready)
            ttft = (.25+(i%6)*.025) if scenario=='baseline' else (.95+(i%5)*.08) if scenario=='candidate' else (.36+(i%5)*.03)
            tpot = (.040+(i%3)*.002) if scenario=='baseline' else (.008+(i%4)*.002) if scenario=='candidate' else (.024+(i%3)*.002)
            duration = ttft+31*tpot+.04
            failed = i==count-1
            if failed: duration=2.0
            end = start+duration
            heapq.heappush(ready,end)
            result.append(dict(schema=SCHEMA,source='synthetic-teaching',scenario=scenario,
                request_id=f'case-{i:03}', input_class='long' if i%3==0 else 'short',
                input_tokens=2048 if i%3==0 else 128, configured_output_limit=32,
                max_num_batched_tokens=budget, concurrency=6,
                status='timeout' if failed else 'ok',started_s=start,finished_s=end,e2e_s=duration,
                ttft_s=None if failed else ttft,avg_tpot_s=None if failed else tpot,
                output_tokens=None if failed else 32,quality_pass=None if failed else True,
                metric_complete=not failed,issues=['TimeoutError'] if failed else []))
    return result


def write_jsonl(path, rows):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(''.join(json.dumps(row,ensure_ascii=False,sort_keys=True)+'\n' for row in rows),encoding='utf-8')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest='command',required=True)
    live=sub.add_parser('collect');live.add_argument('--base-url',default='http://127.0.0.1:8765');live.add_argument('--model',default='lab-model');live.add_argument('--requests',type=int,default=12);live.add_argument('--concurrency',type=int,default=2);live.add_argument('--timeout',type=float,default=10);live.add_argument('--source',choices=['live-service','protocol-simulation'],default='live-service');live.add_argument('--out',default='outputs/requests.jsonl')
    replay=sub.add_parser('analyze');replay.add_argument('file');replay.add_argument('--ttft',type=float,default=1.0);replay.add_argument('--tpot-ms',type=float,default=50);replay.add_argument('--hourly-cost',type=float,default=12)
    args=parser.parse_args()
    if args.command=='collect':
        rows=benchmark(args.base_url,args.model,args.requests,args.concurrency,args.timeout,args.source)
        write_jsonl(args.out,rows);print(json.dumps(summarize(rows),ensure_ascii=False,indent=2))
        return 0 if all(r['status']=='ok' and r['metric_complete'] for r in rows) else 1
    rows=[json.loads(line) for line in Path(args.file).read_text(encoding='utf-8-sig').splitlines() if line.strip()]
    print(json.dumps(summarize(rows,args.ttft,args.tpot_ms/1000,args.hourly_cost),ensure_ascii=False,indent=2));return 0


if __name__=='__main__':raise SystemExit(main())
