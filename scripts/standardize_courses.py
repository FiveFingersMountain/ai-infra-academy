"""Attach authored, course-specific practice to the existing stable curriculum."""
import hashlib
import json
from pathlib import Path
from commercial_curriculum import enhance_lesson

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'courses/standard'
CONTENT=ROOT/'server/content'


def digest(path):return hashlib.sha256(path.read_text(encoding='utf-8-sig').encode('utf-8')).hexdigest()


def save(path,text,check):
    if check:assert path.read_text(encoding='utf-8')==text,str(path)+' is stale'
    else:path.parent.mkdir(parents=True,exist_ok=True);path.write_text(text,encoding='utf-8')


def diagram(nodes):
    quoted=lambda s:s.replace('"','＂').replace('\n',' ')
    rows=['flowchart LR']+[f' N{i}["{quoted(node)}"]' for i,node in enumerate(nodes)]
    rows += [f' N{i} --> N{i+1}' for i in range(len(nodes)-1)]
    rows += [' I["输入与环境依据"] -.-> N0',f' N{len(nodes)-1} -.-> E["原始产物与验收"]']
    return '```mermaid\n'+'\n'.join(rows)+'\n```\n'


def environment_text(course):
    if course['probe']=='chat':return 'B 档连接已有兼容模型服务，填写冻结环境档案并验证流式 usage、质量规则和实际版本。先用 `python live_probe.py --profile profiles/environment.json --execute` 验证接口；正式性能对照按 P1 可信压测实训保留重复、窗口与失败。此接口检查不是 NPU 性能验收。'
    if course['probe']=='cluster':return 'B 档在已有授权集群上配置 context 与实际资源键，运行 `python live_probe.py --profile profiles/environment.json --execute` 只读采集节点、Pod 与事件。它不会创建资源；驱动、设备插件、隔离与业务可用性另作验证。'
    if course['probe']=='training':return 'B 档在已配置的训练环境中运行 `torchrun --standalone --nproc_per_node=1 training_probe.py --device npu --out live-training.json`，确认 torch_npu、实际设备和依赖。多卡 HCCL、分片和完整 RL 需要独立验收，程序不会在 NPU 不可用时悄悄改用 CPU。'
    if course['probe']=='http':return 'B 档按 RUNBOOK.md 构建镜像、检查实际 digest，再在已有环境验证探针与回退。CPU HTTP 演示不构成 Docker/Kubernetes 部署通过。真实地址可由 `python live_probe.py --profile profiles/environment.json --execute` 检查；不自动启动云资源。'
    return 'B 档用你自己的任务、作品、实际时间和授权材料替换教学输入，并请同伴或团队核对。C 档换一个未见场景重新完成。规则程序只检查依赖、字段和预算，不自动认定能力、研究结论或企业方案通过。'


def _project_body(course,program,steps):
    technical=course['kind']=='technical'
    tiers='A 本机方法与构造案例 → B 真实服务/设备 → C 独立迁移' if technical else 'A 教学案例 → B 个人/团队实际证据 → C 新场景独立复核'
    tasks='\n'.join(f'| {i+1:02} | {step["title"]} | {step["evidence"]} |' for i,step in enumerate(steps))
    refs='\n'.join(f'- [原始资料 {i+1}]({url})' for i,url in enumerate(course['references']))
    return f'''# 项目任务书与验收 · {program['title']}

> {course['scenario']} 本页是整门课的实践主线；按章节完成任务，最后回到同一个交付目标。

```course-standard
{{"sku":"{course['sku']}","task":"project"}}
```

## 目标、先修与可交付范围

先修：{program['prerequisite']}。开始前请用自己的输入解释一次流程，找出一处可能失败的位置；若连输入与输出都说不清，先回目标地图或工程底座补齐。

最终交付：{course['delivery']}。独立判断重点：{course['principle']}

本课实验边界：{course['truth']}。工具通过、真实环境通过、专家评审和学员效果分别记录，不能由一个 PASS 互相替代。

## 系统总览与实践档位

{diagram(course['flow'])}

档位：{tiers}。先完成最小可执行任务，再减少提示、改变一个条件，最后处理一个未见场景。没有硬件时可完成方法验证，不能填写虚构的设备结果。

## 一条命令，生成本课任务证据

下载本课新版实训包并解压，Python 3.11+ 仅标准库。在目录中执行：

```bash
python run_course.py
```

程序读取可编辑的 inputs.json，按本课任务生成逐项 JSON、环境、HTML 报告与 SHA-256 清单。每次创建新输出目录。报告区分实际 CPU 方法执行、教学计算、构造轨迹和未验证设备结果；不能直接把输出截图当作你的独立结论。

| 步骤 | 核心任务 | 要留下的证据 |
| --- | --- | --- |
{tasks}

单项运行使用 `python run_course.py --task 任务名`，任务名见下方章节或课包 course.json。先预测结果，再运行，最后引用字段解释与你预测不一致的地方。

## 三组故障诊断与反证

```course-diagnostic
{{"sku":"{course['sku']}"}}
```

案例材料明确标为构造输入，不是客户日志或设备实测。每次回答：观察到什么、至少两个候选解释、哪项检查能区分它们、什么现象会推翻你的假设。不要靠猜术语获得分数。

## 真实环境怎样关联

{environment_text(course)}

环境与资料集中在 profiles/environment.json、inputs.json 和 RUNBOOK.md。更换环境先复制新档案，核对依赖、数据、版本、权限与观测，再重建基线。旧实验保留，不把不同环境混成单变量收益。

## 提交结构

```text
submission/
  problem-card.md
  environment.json
  commands.txt
  raw/
  report.md
  manifest.json
  limitations.md
  review.md
```

report.md 写问题、方法、证据、失败、决定和未验证项；每个关键结论至少引用一个原始字段或实际文件。manifest 只帮助核对一致性，不能证明数据真实。费用未核实时写未定价，不写免费。

## 100 分自检与硬性边界

| 维度 | 分值 | 证据要求 |
| --- | --- | --- |
| 机制与口径 | 30 | 能说明部件、定义、分母与边界；本课关键原则：{course['principle']} |
| 实践与对照 | 25 | 输入、命令、环境、单变量或场景差异、失败记录完整 |
| 决策与反证 | 25 | 同时解释收益、代价、替代假设和不支持的结论 |
| 复现与表达 | 20 | 他人可按记录检查；能独立解释并迁移 |

建议自检线 80 分，仅作课程建议。三个硬性边界：不伪造数据来源；不删除不喜欢的失败；不把未知或未执行写成通过。违反边界先修订，不以其他分数抵消。

## 从跟做到独立交付

第一轮按命令跟做并解释一个失败；第二轮只看任务说明，修改输入并提交对照；第三轮换一个未见输入或环境，写迁移报告。每轮都先写判断，再展开对应章节参考解析。

答辩用三分钟回答：你测到/核对了什么、最不可靠的证据是什么、哪个观察会推翻结论、只补一个任务会选什么。自测五题不替代项目验收，缺设备或专家意见保持待验证。

## 专家签审与学员试学

课包 review-and-pilot.md 记录工程师技术审查、学生/在职工程师的实际耗时、卡点、帮助次数和未见任务完成情况。当前提供表单与工具证据，不预填真实评审、学习提升率、客户评价或认证结果。

## 资料依据与版本

{refs}

教学组织借鉴目标、活动与评估对齐；本课任务与评分为自主设计，不代表上述机构审定或合作。资料有版本差异，真实执行时记录所选版本与查询日期。
'''


def project_body(course,program,steps):
    return enhance_lesson('standard-'+course['sku']+'-project',_project_body(course,program,steps))


def decorate_lesson(pack,sku,uid,body):
    catalog=json.loads((SOURCE/'catalog.json').read_text(encoding='utf-8'))
    spec=next(c for c in catalog['courses'] if c['sku']==sku)
    course=next(c for c in pack['courses'] if c['sku']==sku)
    authored=json.loads((SOURCE/'steps.json').read_text(encoding='utf-8'))[sku]
    review='revised-'+sku+'-review'
    step=authored[int(uid.rsplit('-',1)[1])-1] if '-step-' in uid else None
    task=step['task'] if step else ('review' if uid==review else 'overview')
    intro=f'\n```course-standard\n{{"sku":"{sku}","task":"{task}"}}\n```\n\n'
    if step:
        intro+='> 本节目标：'+step['assignment']+'\n\n'+diagram(step['flow'])+'\n**机制与边界**：'+step['clarification']+'\n\n'
        after=f'''\n## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task {step['task']}
```

{step['assignment']}

应留证据：{step['evidence']}。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
{step['answer']}

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

{step['transfer']}

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/{course['slug']}?unit=standard-{sku}-project)；[查看实训与环境要求](/courses/{course['slug']}/practice)。
'''
    else:
        intro+=diagram(spec['flow'])+'\n本课贯穿场景：'+spec['scenario']+'\n\n'
        after='\n## 把理解连接到交付\n\n'+spec['delivery']+'。请按项目任务书完成原始记录、失败分析和迁移；五题自测不替代独立项目。\n\n'+f'[打开实践主线与验收](/learn/{course["slug"]}?unit=standard-{sku}-project) · [下载实训包与环境要求](/courses/{course["slug"]}/practice)\n'
    first,rest=body.split('\n',1);new=first+'\n'+intro+rest+after
    return enhance_lesson(uid,new)


def apply_standard(pack,check=False):
    catalog=json.loads((SOURCE/'catalog.json').read_text(encoding='utf-8'))
    authored=json.loads((SOURCE/'steps.json').read_text(encoding='utf-8'))
    diagnostics=json.loads((SOURCE/'diagnostics.json').read_text(encoding='utf-8'))
    validation_path=CONTENT/'standard-validation.json'
    validation=json.loads(validation_path.read_text(encoding='utf-8')) if validation_path.exists() else {}
    from package_standard_courses import source_fingerprint
    validated=validation.get('sources')==source_fingerprint()
    public=[];sources=[];count=0
    for spec in catalog['courses']:
        course=next(p for p in pack['courses'] if p['sku']==spec['sku']);sku=spec['sku']
        receipt=next((r for r in validation.get('courses',[]) if r['sku']==sku),{})
        kit=ROOT/'web/public/labs/standard'/(course['slug']+'.zip')
        course_validated=validated and kit.is_file() and receipt.get('kit_sha256')==hashlib.sha256(kit.read_bytes()).hexdigest()
        ids=next(m for m in course['modules'] if m['kind']=='workflow')['units']
        assert len(ids)==len(authored[sku]),(sku,len(ids),len(authored[sku]))
        steps=[{**s,'uid':uid,'title':pack['units'][uid]['title']} for uid,s in zip(ids,authored[sku])]
        overview='revised-'+sku+'-overview';review='revised-'+sku+'-review'
        count+=len(steps)+2
        project='standard-'+sku+'-project';meta={'id':project,'title':'项目任务书与验收｜'+course['title'],'minutes':12,'free':course['priceCents']==0,'objective':spec['scenario']}
        if check:assert pack['units'].get(project)==meta
        else:pack['units'][project]=meta
        body=project_body(spec,course,steps);save(CONTENT/'lessons'/f'{project}.md',body,check)
        public.append({**spec,'diagnostics':diagnostics[sku],'observed':{'offline':'verified-extracted-kit' if course_validated else 'pending','checked_on':validation.get('checked_on') if course_validated else None,'live':'not-validated','expert_review':'pending','learner_pilot':'pending'},'workbookPublic':all(pack['units'][uid]['free'] for uid in [overview,*ids,review,project]),'projectUnit':project,'previewUnit':overview,'steps':[{k:s[k] for k in ['task','flow','assignment','evidence','uid','title']} for s in steps],
                       'kit':'/labs/standard/'+course['slug']+'.zip','practice':'/courses/'+course['slug']+'/practice'})
    save(ROOT/'web/content/course-standard.json',json.dumps({'schema':catalog['schema'],'baseline_commit':catalog['baseline_commit'],'courses':public},ensure_ascii=False,indent=2)+'\n',check)
    sources=[{'path':p.relative_to(ROOT).as_posix(),'sha256':digest(p)} for p in [SOURCE/'catalog.json',SOURCE/'steps.json',SOURCE/'diagnostics.json']]
    print(f'Connected {len(public)} course projects and {count} main lessons; 80 authored tasks.')
    return sources
