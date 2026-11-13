"""Controlled real loopback SSE transport and explicit metric definitions."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import json,math,threading,time,urllib.request

def timeline(p):
    start=p['start'];events=p['events'];end=p['end'];text=[e for e in events if e.get('text')]
    stamps=[e['time'] for e in events]
    if not all(math.isfinite(t) for t in [start,end,*stamps]) or stamps!=sorted(stamps) or (stamps and (stamps[0]<start or stamps[-1]>end)):raise ValueError('Finite ordered timestamps inside request interval required')
    if end<start:raise ValueError('End precedes start')
    count=p.get('completion_tokens');first=text[0]['time'] if text else None;last=text[-1]['time'] if text else None
    tpot=(last-first)/(count-1) if len(text)>=2 and isinstance(count,int) and count>1 else None
    return {'source':p.get('source','actual-calculation-over-declared-client-timestamps'),'ttft_s':None if first is None else first-start,'text_span_s':None if first is None else last-first,'end_to_end_s':end-start,'text_events':len(text),'completion_tokens':count,'estimated_mean_tpot_s':tpot,'mean_text_event_gap_s':(last-first)/(len(text)-1) if len(text)>1 else None,'per_token_itl_observed':False,'empty_output':not text,'server_prefill_time_proven':False}

def stream(p):
    frames=p['frames'];delay=p.get('delay_s',.002)
    if not frames or not 0<=delay<=.1 or len(frames)>100:raise ValueError('1..100 frames and bounded delay required')
    class Handler(BaseHTTPRequestHandler):
        protocol_version='HTTP/1.0'
        def log_message(self,*args):pass
        def do_GET(self):
            self.send_response(200);self.send_header('Content-Type','text/event-stream');self.end_headers()
            for frame in frames:
                time.sleep(delay);self.wfile.write(('data: '+json.dumps(frame)+'\n\n').encode());self.wfile.flush()
            self.wfile.write(b'data: [DONE]\n\n');self.wfile.flush()
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();events=[];usage=None;done=False
    start=time.perf_counter()
    try:
        opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with opener.open(f'http://127.0.0.1:{server.server_port}/stream',timeout=5) as response:
            for line in response:
                line=line.decode().strip()
                if not line.startswith('data:'):continue
                data=line[5:].strip()
                if data=='[DONE]':done=True;break
                frame=json.loads(data);stamp=time.perf_counter()-start
                if frame.get('usage') is not None:usage=frame['usage'].get('completion_tokens')
                for choice in frame.get('choices',[]):
                    delta=choice.get('delta',{});events.append({'time':stamp,'text':delta.get('content',''),'role':delta.get('role')})
        end=time.perf_counter()-start
    finally:server.shutdown();server.server_close();thread.join()
    return {**timeline({'start':0,'end':end,'events':events,'completion_tokens':usage,'source':'actual-loopback-SSE-client-timestamps'}),'done_received':done,'frames_sent':len(frames),'hardware_measured':False,'model_executed':False,'events':events}

OPERATIONS={'timeline':timeline,'stream':stream}
