"""Loopback-only HTTP/SSE protocol simulator. NOT a model, tokenizer or GPU benchmark."""
import argparse
import json
import time
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer

TOKENS=[f'token-{i:02}' for i in range(12)]


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        if self.path=='/healthz':
            body=b'{"ok":true,"mode":"protocol-simulation"}'
            self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
        elif self.path=='/metrics':
            body=b'vllm:num_requests_running{engine="0",model_name="lab-model"} 2\nvllm:num_requests_waiting{engine="0",model_name="lab-model"} 1\nvllm:kv_cache_usage_perc{engine="0",model_name="lab-model"} 0.4\nvllm:num_preemptions_total{engine="0",model_name="lab-model"} 9\n'
            self.send_response(200);self.send_header('Content-Type','text/plain; version=0.0.4');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
        else:self.send_error(404)

    def do_POST(self):
        if self.path!='/v1/chat/completions':self.send_error(404);return
        try:
            data=json.loads(self.rfile.read(min(int(self.headers.get('Content-Length',0)),100000)))
            group=int(data.get('lab_chunk_group',4));assert group in [1,2,3,4,6,12]
        except (ValueError,AssertionError):self.send_error(400);return
        mode=data.get('lab_mode','ok')
        if mode=='http_error':self.send_error(503);return
        self.send_response(200);self.send_header('Content-Type','text/event-stream');self.send_header('Cache-Control','no-cache');self.end_headers()
        try:
            if mode=='timeout':time.sleep(.3)
            for i in range(0,len(TOKENS),group):
                content=''.join(t+' ' for t in TOKENS[i:i+group])
                self.wfile.write(('data: '+json.dumps({'choices':[{'index':0,'delta':{'content':content},'finish_reason':None}]})+'\n\n').encode());self.wfile.flush();time.sleep(.002)
            self.wfile.write(b'data: {"choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}\n\n')
            if mode!='missing_usage':self.wfile.write(b'data: {"choices":[],"usage":{"completion_tokens":12,"prompt_tokens":8}}\n\n')
            self.wfile.write(b'data: [DONE]\n\n');self.wfile.flush()
        except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError):pass


def create_server(port=8765):return ThreadingHTTPServer(('127.0.0.1',port),Handler)


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8765);args=parser.parse_args()
    with create_server(args.port) as server:
        print(f'Protocol simulator: http://127.0.0.1:{server.server_port} (no model/GPU)',flush=True)
        try:server.serve_forever()
        except KeyboardInterrupt:pass
