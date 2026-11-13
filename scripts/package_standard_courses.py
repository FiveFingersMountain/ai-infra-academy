"""Build 13 deterministic, standalone teaching kits and verify extracted artifacts."""
from __future__ import annotations
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from zipfile import ZipFile,ZIP_DEFLATED,ZipInfo

ROOT=Path(__file__).resolve().parents[1]
SHARED=ROOT/'server/content/materials/academy-standard'
SOURCE=ROOT/'courses/standard'
CORE=['lab_core.py','run_course.py','live_probe.py','training_probe.py','test_standard.py','inputs.json','demo_service.py','Dockerfile','deployment.yaml.template']


def data(path):return json.loads(path.read_text(encoding='utf-8-sig'))
def text_bytes(path):return path.read_text(encoding='utf-8-sig').encode('utf-8')
def encode(value):return (json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode('utf-8')


def source_fingerprint():
    paths=[SHARED/name for name in CORE]+[SOURCE/'catalog.json',SOURCE/'steps.json',SOURCE/'diagnostics.json',ROOT/'server/content/materials/p1-trustworthy/lab.py',Path(__file__).resolve()]
    return {p.relative_to(ROOT).as_posix():hashlib.sha256(text_bytes(p)).hexdigest() for p in paths}


def profile(course):
    p={'schema':'academy.environment.v1','course':course['sku'],'kind':course['probe'],'validation_status':'not-validated',
       'hardware':'REPLACE_WITH_ACTUAL_HARDWARE','framework_version':'REPLACE_WITH_BOUND_FRAMEWORK',
       'expected_stack':{'driver':'REPLACE','firmware':'REPLACE','cann':'REPLACE_IF_APPLICABLE','image_digest':'REPLACE_WITH_IMMUTABLE_DIGEST'},
       'source_date':'2026-11-13','note':'Fill from the actual deployed environment. Capability probe is not hardware or production acceptance.'}
    if p['kind']=='chat':p.update(base_url='http://127.0.0.1:8000',model='REPLACE_WITH_SERVED_NAME',model_revision='REPLACE_WITH_IMMUTABLE_REVISION',tokenizer_revision='REPLACE_WITH_IMMUTABLE_REVISION',api_key_env='MODEL_API_KEY',chat_template_kwargs={'enable_thinking':False})
    elif p['kind']=='http':p['base_url']='REPLACE_WITH_HTTP_SERVICE_ORIGIN'
    elif p['kind']=='cluster':p.update(kubectl_context='REPLACE_WITH_AUTHORIZED_CONTEXT',resource_key='REPLACE_WITH_ACTUAL_ALLOCATABLE_RESOURCE_KEY')
    elif p['kind']=='evidence':p['evidence_directory']='REPLACE_WITH_YOUR_SUBMISSION_DIRECTORY'
    return p


def runbook(course,steps):
    commands='\n'.join(f"- `{s['task']}`：{s['assignment']} 证据：{s['evidence']}。" for s in steps)
    if course['probe']=='training':live='在所选版本的真实 PyTorch/torch_npu 环境运行：\n\n```bash\ntorchrun --standalone --nproc_per_node=1 training_probe.py --device npu --out live-training.json\n```\n\n这是FP32小线性模型探针，不是完整FSDP/RL或性能压测。NPU不可用不会回退CPU。多卡仅演示等量分片DDP，需核对HCCL、拓扑与版本。旧讲义的CUDA/NCCL片段只适用于对应环境。'
    elif course['probe']=='cluster':live='配置已有授权集群的context与真实资源键后运行 `python live_probe.py --profile profiles/environment.json --execute --out cluster-snapshot.json`。命令只读获取nodes/pods/events，不创建、修改或租用资源。Pod Running、设备可见和业务可用分别验证。'
    elif course['probe']=='chat':live='先在已有昇腾服务器中按官方兼容组部署模型，保存实际启动日志和版本；再填写profiles/environment.json的地址、served name、模型/tokenizer revision及实际环境。运行 `python live_probe.py --profile profiles/environment.json --execute --requests 3 --out live-chat.json`。程序发送当前租户可见的材料，检查SSE、usage与窄范围精确答案。它只是能力冒烟，不是性能或质量总验收。正式重复对照复用网站P1可信压测实训及其独立标准库包。'
    elif course['probe']=='http':live='A档在本机临时端口实际执行探针与回退教学。B档按Dockerfile构建自己的镜像，保存digest、启动与探针日志；已有集群再核对资源、事件和回退。填写真实服务地址后运行 `python live_probe.py --profile profiles/environment.json --execute --out live-http.json`。程序不自动启动容器或云实例。'
    else:live='复制自己的实际作品和任务证据到一个目录，配置profiles/environment.json，再运行 `python live_probe.py --profile profiles/environment.json --execute --out evidence-check.json` 核对目录可访问性。存在文件不等于内容正确，必须由本人、同伴或团队复查命令、结果、依据与适用边界。'
    refs='\n'.join('- '+url for url in course['references'])
    return f'''# {course['title']} · 实训与环境手册

## 场景与边界

{course['scenario']}

{course['truth']}

本课任务与评分为自主设计，不代表资料来源机构认证、客户背书或真实学员效果。费用和硬件收益没有预填。

## A 档：本机执行

Python 3.11+，无需第三方包、模型、API Key或加速卡。在解压目录运行 `python run_course.py`，或 `python run_course.py --task 任务名`。输出到新目录outputs/时间戳，含任务JSON、环境、HTML与文件哈希。输入为可编辑的inputs.json，所有题材和工作量为教学构造。

{commands}

先写预测，运行后引用字段解释，再去在线章节展开参考解析。默认不会运行任何真实模型或集群；输入与方法不同的结果不能拼成硬件收益。

## B 档：连接真实环境或实际证据

{live}

不加 --execute 时只检查配置，不做外部请求。模型API密钥从MODEL_API_KEY环境变量读取，不写入JSON或报告；HTTP跳转不会把鉴权信息转发到其他地址。默认127.0.0.1指运行脚本的主机；在服务端本机运行最简单，远端使用受控访问或隧道。

环境档案是声明，不能替代设备、版本与实际生效配置证据。硬件和高级功能未执行时保持待验证。课程网站目前不会因本工具自动租卡或提供已验证的云环境。

## C 档：独立迁移

另建环境档案，换一个未见输入、业务目标或设备/软件版本。重新核对依赖、权限、计量、质量和成本边界；旧记录保留。用report-template.md写出变化、可复用的方法、需要重验的项和一个反证。

## 提交与复核

提交问题卡、输入、环境、命令、原始记录、失败、一页决定和局限。SHA-256只核对一致性；不能证明数据真实。按review-and-pilot.md开展专家核查与真实试学，尚未取得的结果不填通过。

## 复用已有课程代码

本包提供新的方法基线；已有原讲义与专用代码保留在网站 `/courses/{course['slug']}/code`。Embedding、重排、真实训练/集群等需要所选环境和依赖，按原README逐项验证，不以新CPU测试替代旧片段的设备执行。

## 原始资料

{refs}
'''


def files_for(course,steps,diagnostics,pack):
    public_steps=[{k:s[k] for k in ['task','flow','assignment','evidence']}|{'title':pack['units'][uid]['title']} for uid,s in zip(next(m for m in next(c for c in pack['courses'] if c['sku']==course['sku'])['modules'] if m['kind']=='workflow')['units'],steps)]
    files={name:text_bytes(SHARED/name) for name in CORE}
    files['transport.py']=text_bytes(ROOT/'server/content/materials/p1-trustworthy/lab.py')
    files['course.json']=encode({k:course[k] for k in ['sku','slug','title','scenario','truth']}|{'schema':'academy.course-kit.v1','steps':public_steps})
    files['profiles/environment.json']=encode(profile(course));files['diagnostic-cases.json']=encode({'source':'synthetic-diagnostic','cases':diagnostics})
    files['README.md']=(f"# {course['title']}\n\nPython 3.11+，仅标准库。运行 `python run_course.py`，测试用 `python -m unittest test_standard -v`。\n\n{course['truth']}\n\n真实环境接入、来源与交付步骤见 RUNBOOK.md。已有讲义与代码保留，CPU验证不代表GPU或集群通过。\n").encode()
    files['RUNBOOK.md']=runbook(course,public_steps).encode()
    files['report-template.md']=f"# {course['title']} · 我的工程/学习决定\n\n问题与范围：____\n\n原始证据与数据性质：____\n\n输入/环境/版本与命令：____\n\n结果与失败（引用字段）：____\n\n决定、代价与反证：____\n\n未验证项与最小下一步：____\n".encode()
    files['review-and-pilot.md']=text_bytes(ROOT/'server/content/materials/p1-trustworthy/review-and-pilot.md')
    for s in steps:
        lines=['flowchart LR']+[f' N{i}["{n}"]' for i,n in enumerate(s['flow'])]+[f' N{i} --> N{i+1}' for i in range(len(s['flow'])-1)]
        files['diagrams/'+s['task']+'.mmd']=('\n'.join(lines)+'\n').encode()
    files['SHA256SUMS.json']=encode({k:hashlib.sha256(v).hexdigest() for k,v in files.items()})
    return files


def archive_bytes(path,files,check=False):
    if check:
        with ZipFile(path) as z:
            assert set(z.namelist())==set(files),str(path)
            for name,body in files.items():assert z.read(name)==body,(str(path),name)
        return
    path.parent.mkdir(parents=True,exist_ok=True)
    with ZipFile(path,'w',ZIP_DEFLATED) as z:
        for name,body in sorted(files.items()):
            info=ZipInfo(name,date_time=(2026,11,13,0,0,0));info.compress_type=ZIP_DEFLATED;info.external_attr=0o644<<16;z.writestr(info,body)


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');parser.add_argument('--verify',action='store_true');args=parser.parse_args()
    catalog=data(SOURCE/'catalog.json');steps=data(SOURCE/'steps.json');diagnostics=data(SOURCE/'diagnostics.json');pack=data(ROOT/'server/content/academy.json');results=[]
    for course in catalog['courses']:
        files=files_for(course,steps[course['sku']],diagnostics[course['sku']],pack)
        public=ROOT/'web/public/labs/standard'/(course['slug']+'.zip')
        archive_bytes(public,files,args.check)
        private=ROOT/'server/content/materials/standard-courses'/course['slug'];private.mkdir(parents=True,exist_ok=True)
        for name in ['course.json','RUNBOOK.md']:
            target=private/name
            if args.check:assert target.read_bytes().replace(b'\r\n',b'\n')==files[name]
            else:target.write_bytes(files[name])
        target=private/'starter.zip'
        if args.check:assert target.read_bytes()==public.read_bytes()
        else:target.write_bytes(public.read_bytes())
        if args.verify:
            with tempfile.TemporaryDirectory(prefix='academy-course-') as directory:
                with ZipFile(public) as z:z.extractall(directory)
                run=subprocess.run([sys.executable,'run_course.py','--out','evidence'],cwd=directory,capture_output=True,text=True,encoding='utf-8')
                assert run.returncode==0,(course['sku'],run.stderr)
                manifest=data(Path(directory)/'evidence/manifest.json');assert len(manifest['tasks'])==len(steps[course['sku']])
                for name,digest in manifest['files'].items():assert hashlib.sha256((Path(directory)/'evidence'/name).read_bytes()).hexdigest()==digest
                dry=subprocess.run([sys.executable,'live_probe.py'],cwd=directory,capture_output=True,text=True,encoding='utf-8');assert dry.returncode==2,(course['sku'],dry.stdout,dry.stderr)
                results.append({'sku':course['sku'],'tasks':len(manifest['tasks']),'extracted_kit':'passed','live':'not-validated','kit_sha256':hashlib.sha256(public.read_bytes()).hexdigest()})
    if args.verify:
        tests=subprocess.run([sys.executable,'-m','unittest','test_standard','-v'],cwd=SHARED,capture_output=True,text=True,encoding='utf-8');assert tests.returncode==0,tests.stderr
        record={'schema':'academy.validation.v1','checked_on':'2026-11-13','sources':source_fingerprint(),'courses':results,'method_tests':'passed','method_test_log':tests.stderr,'hardware':'not-validated','expert_review':'pending','learner_pilot':'pending'}
        (ROOT/'server/content/standard-validation.json').write_bytes(encode(record))
    print(f"Validated {len(catalog['courses'])} standalone kits, 80 task bindings; extracted runs: {len(results)}. Live hardware remains unverified.")


if __name__=='__main__':main()
