"""Bounded local Docker build and HTTP probe, preserving raw evidence."""
import argparse,hashlib,json,subprocess,tempfile,time,urllib.error,urllib.request
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--out',required=True);args=parser.parse_args();output=ROOT/args.out;output.mkdir(parents=True,exist_ok=False);commands=[]
    def command(*argv,timeout=60):
        result=subprocess.run(['docker',*argv],capture_output=True,text=True,encoding='utf-8',timeout=timeout);commands.append({'argv':['docker',*argv],'returncode':result.returncode,'stdout':result.stdout,'stderr':result.stderr})
        (output/'commands.json').write_text(json.dumps(commands,indent=2),encoding='utf-8')
        if result.returncode:raise RuntimeError(result.stderr)
        return result.stdout.strip()
    context=command('context','show');endpoint=json.loads(command('context','inspect',context))[0]['Endpoints']['docker']['Host']
    if not (endpoint.startswith('npipe:') or endpoint.startswith('unix:')):raise RuntimeError('Local Docker engine required; remote context refused')
    source=ROOT/'server/content/materials/academy-standard';files={n:(source/n).read_bytes() for n in ['Dockerfile','demo_service.py']};digest=hashlib.sha256(b''.join(files.values())).hexdigest();tag='academy/commercial-http:'+digest[:12]
    with tempfile.TemporaryDirectory(prefix='academy-http-build-') as temp:
        for name,data in files.items():(Path(temp)/name).write_bytes(data)
        command('build','--label','academy.lab=commercial-http','-t',tag,temp,timeout=300)
    image=json.loads(command('image','inspect',tag))[0];cases=[];opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for version,ready in [('baseline','true'),('candidate','false'),('rollback','true')]:
        container=None
        try:
            container=command('run','-d','--cpus','0.5','--memory','128m','--pids-limit','64','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--label','academy.lab=commercial-http','-p','127.0.0.1::8080','-e','APP_VERSION='+version,'-e','READY='+ready,tag)
            address=command('port',container,'8080/tcp').splitlines()[0];responses=[]
            for path in ['/healthz','/readyz']:
                for attempt in range(30):
                    try:
                        try:
                            with opener.open(urllib.request.Request('http://'+address+path,headers={'X-Request-ID':version+'-'+path[1:]}),timeout=2) as r:status=r.status;body=json.load(r)
                        except urllib.error.HTTPError as r:status=r.code;body=json.load(r)
                        responses.append({'path':path,'status':status,'body':body});break
                    except (urllib.error.URLError,ConnectionError):
                        if attempt==29:raise
                        time.sleep(.1)
            expected=[200,200 if ready=='true' else 503];assert [r['status'] for r in responses]==expected
            assert all(r['body']['version']==version and r['body']['request_id']==version+'-'+r['path'][1:] for r in responses)
            cases.append({'version':version,'ready':ready,'responses':responses,'logs':command('logs',container)})
        finally:
            if container:command('rm','-f',container)
    result={'source':'actual-local-Docker-image-build-and-three-container-HTTP-runs','context':context,'endpoint':endpoint,'image_id':image['Id'],'image_size_bytes':image['Size'],'base_image_is_mutable_tag':True,'definition_sha256':digest,'cases':cases,'passed':True,'kubernetes_applied':False,'real_npu_executed':False,'scope':'CPU teaching service, readiness/liveness and version rollback. No K8s routing, multi-stage size benefit or hardware inference claim.'}
    (output/'result.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps(result))

if __name__=='__main__':main()
