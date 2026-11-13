"""Minimal portable HTTP service for building and checking your own teaching image."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import json
import os

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        ready=os.environ.get('READY','true').lower()=='true'
        status=200 if self.path=='/healthz' or (self.path=='/readyz' and ready) else 503 if self.path=='/readyz' else 404
        body=json.dumps({'source':'actual-teaching-http','ready':ready,'version':os.environ.get('APP_VERSION','local'),'request_id':self.headers.get('X-Request-ID')}).encode()
        self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)

if __name__=='__main__':
    ThreadingHTTPServer((os.environ.get('HOST','127.0.0.1'),int(os.environ.get('PORT','8080'))),Handler).serve_forever()
