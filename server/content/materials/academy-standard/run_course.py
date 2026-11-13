"""Run the selected course's offline tasks and export source-labeled evidence."""
from __future__ import annotations
import argparse
import hashlib
import html
import json
import platform
import sys
from datetime import datetime,timezone
from pathlib import Path
from lab_core import experiments

ROOT=Path(__file__).resolve().parent


def read(path):return json.loads(Path(path).read_text(encoding='utf-8-sig'))


def write(path,value):
    Path(path).write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')


def run(course_path,out,task=None):
    course=read(course_path);tasks={s['task'] for s in course['steps']}
    if task is not None and task not in tasks:raise ValueError('Unknown course task: '+task)
    data=read(Path(course_path).parent/'inputs.json');results=experiments(course['sku'],data)
    if not tasks<=set(results):raise ValueError('Missing implemented tasks: '+','.join(tasks-set(results)))
    selected=[s for s in course['steps'] if task is None or s['task']==task]
    out=Path(out);out.mkdir(parents=True,exist_ok=False)
    write(out/'input.json',data)
    write(out/'environment.json',{'source':'actual measurement-client environment','python':sys.version,'platform':platform.platform(),'npu_executed':False,'cluster_executed':False})
    for step in selected:
        write(out/(step['task']+'.json'),{'course':course['sku'],'task':step['task'],'task_flow':step['flow'],
             'evidence_type':'actual CPU method execution with synthetic teaching inputs; individual estimates/simulations labeled',
             'result':results[step['task']],'student_explanation':'to be completed independently','live_hardware_validated':False})
    rows=''.join('<section><h2>'+html.escape(s['title'])+'</h2><p>'+html.escape(s['assignment'])+'</p><p>证据：'+html.escape(s['evidence'])+'</p><p><a href="'+s['task']+'.json">打开原始任务结果 JSON</a></p><pre>'+html.escape(json.dumps(results[s['task']],ensure_ascii=False,indent=2))+'</pre></section>' for s in selected)
    (out/'report.html').write_text('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>'+html.escape(course['title'])+' · 实验记录</title><style>body{font:15px/1.9 system-ui;color:#183b49;max-width:1100px;margin:35px auto;padding:22px}aside{background:#eef5f7;padding:20px}pre{background:#f1f5f5;padding:15px;white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.7 Consolas,monospace}section{border-top:1px solid #bdd0d6;margin-top:30px;padding-top:12px}a{color:#25677b}</style><h1>'+html.escape(course['title'])+' · 任务证据</h1><aside>'+html.escape(course['truth'])+'<br>本报告由CPU程序执行；材料和假设为教学输入。NPU、模型、容器、集群、专家和学员效果不因此通过验收。</aside><p>完成标准：引用原始字段、解释失败和反证，再填写自己的报告。JSON计算结果不替代独立判断。</p>'+rows+'</html>',encoding='utf-8')
    sources={Path(course_path).name:hashlib.sha256(Path(course_path).read_bytes()).hexdigest(),
             'lab_core.py':hashlib.sha256((ROOT/'lab_core.py').read_bytes()).hexdigest(),'run_course.py':hashlib.sha256((ROOT/'run_course.py').read_bytes()).hexdigest()}
    write(out/'manifest.json',{'schema':'academy.evidence.v1','course':course['sku'],'created_at':datetime.now(timezone.utc).isoformat(),
          'source':'CPU methods and declared teaching inputs; not hardware benchmark','source_files':sources,
          'files':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(out.iterdir()) if p.is_file()},'tasks':[s['task'] for s in selected]})
    return {'course':course['sku'],'tasks':len(selected),'report':str(out/'report.html'),'npu_validated':False}


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--course',default=str(ROOT/'course.json'));parser.add_argument('--task');parser.add_argument('--out')
    args=parser.parse_args();out=Path(args.out) if args.out else ROOT/'outputs'/datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    print(json.dumps(run(args.course,out,args.task),ensure_ascii=False,indent=2));return 0


if __name__=='__main__':raise SystemExit(main())
