"""Run optional PyTorch probes in a bounded local Linux CPU container."""
import argparse,hashlib,json,subprocess,tempfile
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--out',required=True);args=parser.parse_args();output=(ROOT/args.out).resolve();assert output.is_relative_to(ROOT/'_internal/qa/commercial');output.mkdir(parents=True,exist_ok=False);commands=[]
    def command(*argv,timeout=60):
        result=subprocess.run(['docker',*argv],capture_output=True,text=True,encoding='utf-8',timeout=timeout);commands.append({'argv':['docker',*argv],'returncode':result.returncode,'stdout':result.stdout,'stderr':result.stderr});(output/'commands.json').write_text(json.dumps(commands,indent=2),encoding='utf-8')
        if result.returncode:raise RuntimeError(result.stderr)
        return result.stdout.strip()
    context=command('context','show');endpoint=json.loads(command('context','inspect',context))[0]['Endpoints']['docker']['Host']
    if not (endpoint.startswith('npipe:') or endpoint.startswith('unix:')):raise RuntimeError('Refuse nonlocal Docker context')
    core=ROOT/'server/content/materials/commercial';definition=(core/'Dockerfile.cpu-training').read_bytes();tag='academy/commercial-training:'+hashlib.sha256(definition).hexdigest()[:12]
    with tempfile.TemporaryDirectory(prefix='academy-training-build-') as folder:
        (Path(folder)/'Dockerfile').write_bytes(definition);command('build','--label','academy.lab=commercial-cpu-training','-t',tag,folder,timeout=900)
    image=json.loads(command('image','inspect',tag))[0];results=[]
    for probe in ['checkpoint','ddp']:
        command('run','--rm','--network','none','--cpus','2','--memory','2g','--pids-limit','256','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--tmpfs','/tmp:rw,nosuid,nodev,size=268435456','--shm-size','128m','--label','academy.lab=commercial-cpu-training','--mount',f'type=bind,source={core},target=/lesson,readonly','--mount',f'type=bind,source={output},target=/evidence',tag,'--probe',probe,'--device','cpu','--out','/evidence/'+probe,timeout=120)
        result=json.loads((output/probe/'result.json').read_text(encoding='utf-8'));assert result['passed'] and result['real_npu_executed'] is False;results.append(result)
    (output/'result.json').write_text(json.dumps({'source':'actual-local-Linux-container-PyTorch-functional-probes','image_id':image['Id'],'context':context,'endpoint':endpoint,'definition_sha256':hashlib.sha256(definition).hexdigest(),'probes':results,'passed':True,'real_npu_executed':False},indent=2),encoding='utf-8');print('Actual Linux CPU checkpoint and DDP probes passed')

if __name__=='__main__':main()
