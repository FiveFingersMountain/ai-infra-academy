"""Replaceable environment contracts. Never installs software or executes profile commands."""
from __future__ import annotations
import argparse
import copy
import importlib.metadata
import json
import platform
import re
import shlex
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
TUNABLES = {'max_num_batched_tokens', 'max_num_seqs'}


def read_json(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))


def dump_json(path, value):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(value, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')


def validate_profile(profile, live=False):
    if profile.get('schema') != 'jinbei.environment.v1':raise ValueError('Unsupported environment schema')
    if profile.get('adapter') not in {'ascend-vllm', 'openai-compatible'}:raise ValueError('Unknown adapter')
    protocol = profile['protocol']
    url = urlsplit(protocol['base_url'])
    if url.scheme not in {'http', 'https'} or not url.netloc or url.username or url.password or url.query or url.fragment:
        raise ValueError('base_url must be an HTTP(S) service origin without credentials')
    if url.path not in {'', '/'}:raise ValueError('base_url must not include /v1 or another path')
    if set(protocol.get('request_options', {})) - {'chat_template_kwargs'}:raise ValueError('Unknown request option')
    if not re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*', protocol.get('api_key_env', 'MODEL_API_KEY')):
        raise ValueError('Use an environment variable name for authentication')
    params = profile['server']['parameters']
    if type(profile['server'].get('port')) is not int or not 1<=profile['server']['port']<=65535:raise ValueError('Invalid service listen port')
    for key in ['max_model_len', 'tensor_parallel_size', 'max_num_seqs', 'max_num_batched_tokens']:
        if type(params.get(key)) is not int or params[key] < 1:raise ValueError('Positive integer required: '+key)
    if params['max_num_batched_tokens'] < 1:raise ValueError('Invalid batch budget')
    missing = []
    required = {'environment.image_digest':profile['environment'].get('image_digest'),
                'environment.driver':profile['environment'].get('driver'),
                'environment.firmware':profile['environment'].get('firmware'),
                'model.revision':profile['model'].get('revision'),
                'model.tokenizer_revision':profile['model'].get('tokenizer_revision'),
                'model.local_path':profile['model'].get('local_path')}
    for key,value in required.items():
        if not value or str(value).startswith('REPLACE') or value in {'main','latest'}:missing.append(key)
    if not re.fullmatch(r'sha256:[a-f0-9]{64}', str(profile['environment'].get('image_digest', ''))):
        missing.append('environment.image_digest: expected sha256 content digest')
    if not profile['environment'].get('device_memory_gib'):missing.append('environment.device_memory_gib')
    if not profile['environment'].get('device_count'):missing.append('environment.device_count')
    if live and missing:raise ValueError('Fill and verify environment fields first: '+', '.join(missing))
    return missing


def command_plan(profile):
    missing = validate_profile(profile)
    if profile['adapter']!='ascend-vllm':
        return {'profile_id':profile['id'],'status':'template-needs-validation','missing':missing,'argv':[],
                'linux_command':'Review the selected engine startup documentation; do not reuse vLLM flags blindly.',
                'note':'Only the HTTP measurement contract is shared by this adapter template.'}
    args = ['vllm', 'serve', profile['model']['local_path'], '--served-model-name', profile['model']['served_name'],
            '--host', profile['server'].get('host','127.0.0.1'), '--port', str(profile['server']['port'])]
    for key,value in profile['server']['parameters'].items():
        if key not in {'dtype','max_model_len','tensor_parallel_size',*TUNABLES}:raise ValueError('Review a new server parameter before adding it: '+key)
        args += ['--'+key.replace('_','-'), str(value)]
    return {'profile_id':profile['id'], 'status':'template-needs-validation', 'missing':missing,
            'argv':args, 'linux_command':shlex.join(args),
            'note':'Run manually inside the compatible, device-enabled environment. No container or service is started by this tool.'}


def inventory(profile):
    """Run on the NPU service host/container, then copy this artifact to the load client."""
    packages = {}
    for name in profile['environment']['packages']:
        try:packages[name] = importlib.metadata.version(name)
        except importlib.metadata.PackageNotFoundError:packages[name] = None
    result = {'schema':'jinbei.inventory.v1', 'captured_at':datetime.now(timezone.utc).isoformat(),
              'platform':platform.system(), 'machine':platform.machine(), 'python':platform.python_version(),
              'packages':packages, 'runtime':{'npu_available':False}, 'npu_smi':None,
              'declared_host':{key:profile['environment'].get(key) for key in ['driver','firmware','cann','image_digest','device_count','device_memory_gib']}}
    if profile['adapter'] == 'ascend-vllm':
        executable = shutil.which('npu-smi')
        if executable:
            try:
                probe = subprocess.run([executable,'info'],capture_output=True,text=True,timeout=15)
                result['npu_smi'] = {'returncode':probe.returncode,'stdout':probe.stdout,'stderr':probe.stderr}
            except (OSError,subprocess.TimeoutExpired) as e:result['npu_smi'] = {'error':type(e).__name__}
        if packages.get('torch') and packages.get('torch-npu'):
            code = 'import json, torch, torch_npu; print(json.dumps({"npu_available":torch.npu.is_available(),"device_count":torch.npu.device_count()}))'
            try:
                probe = subprocess.run([sys.executable,'-c',code],capture_output=True,text=True,timeout=30)
                result['runtime'] = json.loads(probe.stdout.strip().splitlines()[-1]) if probe.returncode == 0 else {'npu_available':False,'error':'runtime probe failed'}
            except (OSError,ValueError,IndexError,subprocess.TimeoutExpired):result['runtime'] = {'npu_available':False,'error':'runtime probe unavailable'}
    return result


def readiness(profile, observed):
    problems = validate_profile(profile)
    if observed.get('schema') != 'jinbei.inventory.v1':problems.append('inventory schema')
    if profile['adapter']=='ascend-vllm' and observed.get('platform') != 'Linux':problems.append('service runtime must be Linux for this Ascend path')
    py = tuple(int(n) for n in observed.get('python','0.0').split('.')[:2])
    limits = profile['environment']['python_range']
    if not tuple(limits[0]) <= py < tuple(limits[1]):problems.append('service Python outside selected release range')
    for name,expected in profile['environment']['packages'].items():
        if observed.get('packages',{}).get(name) != expected:problems.append('package version: '+name)
    if observed.get('declared_host') != {key:profile['environment'].get(key) for key in ['driver','firmware','cann','image_digest','device_count','device_memory_gib']}:
        problems.append('inventory belongs to a different declared host profile')
    if profile['adapter'] == 'ascend-vllm':
        if not observed.get('runtime',{}).get('npu_available'):problems.append('NPU runtime unavailable')
        if observed.get('runtime',{}).get('device_count') != profile['environment']['device_count']:problems.append('visible device count mismatch')
        if (observed.get('npu_smi') or {}).get('returncode') != 0:problems.append('npu-smi missing or failed')
    return problems


def comparison_contract(profile):
    return {key:copy.deepcopy(profile[key]) for key in ['adapter','environment','model','server','protocol']}


def changed_fields(a,b,prefix=''):
    if isinstance(a,dict) and isinstance(b,dict):
        result = []
        for key in sorted(set(a)|set(b)):result += changed_fields(a.get(key), b.get(key), prefix+'.'+key if prefix else key)
        return result
    return [] if a == b else [prefix]


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command',choices=['plan','inspect']);parser.add_argument('--profile',default=str(ROOT/'profiles/ascend-a2.json'));parser.add_argument('--out',default='outputs/inventory.json')
    args=parser.parse_args();profile=read_json(args.profile)
    if args.command=='plan':print(json.dumps(command_plan(profile),ensure_ascii=False,indent=2));return 0
    validate_profile(profile);observed=inventory(profile);observed['readiness_issues']=readiness(profile,observed);dump_json(args.out,observed)
    print(json.dumps({'artifact':args.out,'issues':observed['readiness_issues'],'host_fields':'declared; compare against raw npu-smi, image digest and CANN installation evidence manually'},ensure_ascii=False,indent=2))
    return 2 if observed['readiness_issues'] else 0


if __name__=='__main__':raise SystemExit(main())
