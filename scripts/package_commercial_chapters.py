"""Package and execute independent chapter kits; never infer full completion."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from datetime import datetime,timezone
from zipfile import ZIP_DEFLATED,ZipFile,ZipInfo

ROOT=Path(__file__).resolve().parents[1]
AUTHOR=ROOT/'courses/commercial'
CORE=ROOT/'server/content/materials/commercial'

def add_environment(files,row,fixture,courses,cache):
    course=courses[row['courses'][0]];training=course['sku']=='p4' or row['uid'] in {'checkpoint','distributed-training','collectives','training-memory','rl-pipeline'}
    if not training:files.pop('live_training.py',None)
    if course['sku']!='u2' and row['uid'] not in {'container-delivery','k8s-service','cicd-rollback','incident-drill'}:
        for name in ['demo_service.py','Dockerfile','deployment.yaml.template']:files.pop(name,None)
    files['README.md']+=('''
## 三组操作与证据

`python run_chapter.py --case baseline --out my-baseline`

`python run_chapter.py --case fault --out my-fault`

`python run_chapter.py --case transfer --out my-transfer`

输出含原始JSON、HTML报告、环境与哈希。故障输入有明确预期，程序检查通过不表示故障被修复，更不表示学员已掌握。先预测，再核对checks，最后独立解释。

## 可替换的真实环境

适配放在environment/；不是运行本章CPU案例的前提。先不加--execute检查配置：

`python environment/live_probe.py --profile environment/profiles/environment.json`

当前未填环境时应返回缺项、executed=false和退出码2。设备提供后复制新profile，填写实际版本、地址与资源键；密钥只从配置指定的环境变量读取。按environment/RUNBOOK.md在已有授权环境显式执行，不自动租卡、安装驱动或部署集群。

API/资源映射可替换，业务合同、题集、统计与证据口径保持稳定；升级后新建基线，不覆盖旧记录。完整图文与解析在本章完整交付包或学习页；本免费包提供方法代码与教学输入。
''').encode()
    if any(c.get('operation',fixture['operation'])=='git' for c in fixture['cases']):files['README.md']+='\n本章需要本机Git；只创建临时仓库，不接触远端或全局配置。\n'.encode()
    if training:
        files['Dockerfile.cpu-training']=(CORE/'Dockerfile.cpu-training').read_bytes()
        files['CPU-FRAMEWORK.md']='''# 可选真实框架探针

标准库案例无需Torch。在独立CPU环境按官方源安装torch==2.10.0，再运行：

`python live_training.py --probe checkpoint --device cpu --out framework-checkpoint`

`python live_training.py --probe ddp --device cpu --out framework-ddp`

双进程测试需要当前构建Gloo传输可用；Windows可能无法初始化通信设备，失败保存failure.json。可在本地Linux容器按Dockerfile.cpu-training验证。恢复含优化器与RNG并与连续轨迹比较，另有缺失优化器的反例。DDP使用不等量样本与全batch参照；只验单机CPU功能，不宣称多节点、HCCL或性能通过。

NPU使用实际兼容的torch/torch_npu/CANN版本组，不能用CPU轮子替代；NPU请求不回退CPU，HCCL与分片另验。环境变化保留旧记录并新建profile。
'''.encode()
    if course['slug'] not in cache:
        with ZipFile(ROOT/'web/public/labs/standard'/(course['slug']+'.zip')) as z:cache[course['slug']]={n:z.read(n) for n in z.namelist() if n!='SHA256SUMS.json'}
    files.update({'environment/'+name:data for name,data in cache[course['slug']].items()})

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--verify',action='store_true');parser.add_argument('--require-all',action='store_true');args=parser.parse_args()
    chapters=json.loads((AUTHOR/'manifest.json').read_text(encoding='utf-8'))['chapters'];results=[];pending=[]
    courses={c['sku']:c for c in json.loads((ROOT/'server/content/academy.json').read_text(encoding='utf-8'))['courses']};environment_kits={}
    for row in chapters:
        if row['role']=='accepted-sample':continue
        uid=row['uid'];spec=AUTHOR/'labs'/(uid+'.json');body=AUTHOR/'chapters'/(uid+'.md')
        if not spec.is_file() or not body.is_file():pending.append(uid);continue
        fixture=json.loads(spec.read_text(encoding='utf-8'));assert len(fixture['cases'])==3
        files={p.name:p.read_text(encoding='utf-8-sig').encode() for p in CORE.glob('*.py') if not p.name.startswith('test_')}
        files['chapter.json']=spec.read_bytes();files['README.md']=(f"# {row['title']} · 独立实验\n\nPython 3.11+，标准库。解压后运行 `python run_chapter.py`。按 baseline、fault、transfer 分别预测、执行、解释。\n\n输入是教学构造；实际执行范围见结果 source。不执行真实加速卡，检查通过不等于业务、学员或硬件通过。\n\n本章正文和参考解析在学习页；请先完成预测，再核对。修改输入后保留旧目录，使用新的 --out。\n\n主要检查字段："+', '.join(sorted({e['path'] for c in fixture['cases'] for e in c['checks']}))+"\n").encode()
        files['report-template.md']=(f"# {row['title']} · 我的交付\n\n预测及理由：____\n\n命令与输入身份：____\n\n原始结果字段：____\n\n失败的候选原因与区分检查：____\n\n参考解析后修正了什么：____\n\n未见场景的独立结果与反证：____\n\n实际环境未执行项：____\n").encode()
        for name in ['demo_service.py','Dockerfile','deployment.yaml.template']:
            p=ROOT/'server/content/materials/academy-standard'/name
            if p.is_file():files[name]=p.read_text(encoding='utf-8').encode()
        add_environment(files,row,fixture,courses,environment_kits)
        files['SHA256SUMS.json']=json.dumps({k:hashlib.sha256(v).hexdigest() for k,v in files.items()},indent=2).encode()
        target=ROOT/'web/public/labs/chapters'/(uid+'.zip');target.parent.mkdir(parents=True,exist_ok=True)
        with ZipFile(target,'w',ZIP_DEFLATED) as z:
            for name,data in sorted(files.items()):
                info=ZipInfo(name,date_time=(2026,11,13,0,0,0));info.compress_type=ZIP_DEFLATED;z.writestr(info,data)
        record={'uid':uid,'cases':3,'kit_sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'author_sha256':hashlib.sha256(body.read_bytes()).hexdigest(),'fixture_sha256':hashlib.sha256(spec.read_bytes()).hexdigest(),'runtime_sources':{n:hashlib.sha256(d).hexdigest() for n,d in files.items() if n.endswith('.py') and '/' not in n},'status':'packaged-not-executed'}
        if args.verify:
            with tempfile.TemporaryDirectory(prefix='academy-independent-') as temp:
                with ZipFile(target) as z:z.extractall(temp)
                sums=json.loads((Path(temp)/'SHA256SUMS.json').read_text())
                for name,sha in sums.items():assert hashlib.sha256((Path(temp)/name).read_bytes()).hexdigest()==sha,(uid,name)
                run=subprocess.run([sys.executable,'run_chapter.py','--out','evidence'],cwd=temp,capture_output=True,text=True,encoding='utf-8')
                assert run.returncode==0,(uid,run.stdout,run.stderr)
                receipt=json.loads((Path(temp)/'evidence/manifest.json').read_text(encoding='utf-8'));assert receipt['checks_passed'] is True
                for name,sha in receipt['files'].items():assert hashlib.sha256((Path(temp)/'evidence'/name).read_bytes()).hexdigest()==sha,(uid,name)
                dry=subprocess.run([sys.executable,'environment/live_probe.py','--profile','environment/profiles/environment.json'],cwd=temp,capture_output=True,text=True,encoding='utf-8')
                assert dry.returncode==2,(uid,dry.stdout,dry.stderr);assert json.loads(dry.stdout)['executed'] is False
                record.update(status='verified-extracted',checks_passed=True,hardware='not-executed',environment_probe='configuration-required-no-network')
        results.append(record)
    (AUTHOR/'lab-verification.json').write_text(json.dumps({'checked_at':datetime.now(timezone.utc).isoformat(),'chapters':results,'pending':pending,'complete':not pending,'expert_review':'pending'},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'packaged':len(results),'verified':sum(r['status']=='verified-extracted' for r in results),'pending':len(pending)}))
    if args.require_all:assert not pending,'Unfinished chapters: '+', '.join(pending)

if __name__=='__main__':main()
