import {programs, type Program} from "./academy";

export type DomainId="foundation"|"model"|"training"|"inference"|"application"|"platform"|"production";
export type StageId="orientation"|"foundation"|"specialty"|"integration"|"resources";
export const curriculumStages:{id:StageId;number:string;title:string;question:string;description:string;skus:string[]}[]=[
 {id:"orientation",number:"00",title:"定位与准备",question:"从哪里开始？",description:"先辨认基础与方向。有编程经验可直接核对工程底座；零基础先补 Python 与终端。",skus:["u1","g1","g2"]},
 {id:"foundation",number:"01",title:"共同基础",question:"能否把服务交给别人运行？",description:"建立环境、代码、容器、网络与排障能力，为后续方向提供共同基础。",skus:["u2"]},
 {id:"specialty",number:"02",title:"方向专修",question:"想解决哪类工程问题？",description:"应用、推理、平台、训练是四个并行方向。按目标选一条，不必把四个方向全部学完。",skus:["rag","p1","p2","p3","p4"]},
 {id:"integration",number:"03",title:"整合与进阶",question:"怎样证明自己真的会做？",description:"用作品集整合已学能力，或在已有项目基础上做一个边界清晰的工程研究课题。",skus:["u3","u4"]},
 {id:"resources",number:"+",title:"资料与企业服务",question:"需要随查资料或团队支持？",description:"图解手册是学习工具，企业内训是定制服务，两者都不是必经学习阶段。",skus:["fieldguide","b1"]},
];
export const courseDomains:Record<string,DomainId[]>={u1:["foundation"],g1:["foundation"],g2:["foundation"],u2:["foundation","production"],rag:["application"],p1:["inference","model"],p2:["inference","production"],p3:["platform","production"],p4:["training","platform"],u3:["inference","production","foundation"],u4:["inference","platform"],fieldguide:["model","inference"],b1:["production","platform","training"]};
export const domainNames:Record<DomainId,string>={foundation:"工程底座",model:"模型与数据",training:"训练与后训练",inference:"推理服务",application:"RAG 与 Agent",platform:"GPU 与算力平台",production:"交付与系统治理"};
export const domainNumbers:Record<DomainId,string>={foundation:"01",model:"02",training:"03",inference:"04",application:"05",platform:"06",production:"07"};
export const domainsFor=(sku:string)=>courseDomains[sku]??[];
export const stageFor=(sku:string)=>curriculumStages.find(s=>s.skus.includes(sku))!;
export const courseBySku=(sku:string)=>programs.find(p=>p.sku===sku)!;
export const courseHref=(sku:string)=>sku==="fieldguide"?"/fieldguide":`/courses/${courseBySku(sku).slug}`;

export const plannedCourses=[
 {slug:"model-foundations",title:"模型与数据基础",domain:"model" as DomainId,why:"补齐从 token、Attention、Transformer 到数据与显存预算的独立基础课。",prerequisite:"基础 Python；简单的线性代数与概率概念。",outcomes:["解释 token 到模型输出的主要计算过程","区分权重、激活与 KV 状态的资源开销","比较数据、精度与上下文变化带来的工程影响"],existing:["fieldguide","p1"],topics:["Tokenizer 与数据表示","Attention / Transformer / GQA","权重、激活与 KV 预算","模型版本与数据质量"]},
 {slug:"pytorch-training-basics",title:"PyTorch 训练基础",domain:"training" as DomainId,why:"为分布式训练补齐单机训练、梯度、优化器与恢复的可操作先修。",prerequisite:"Python、基本张量运算与模型概念。",outcomes:["独立完成一个可复现的单机训练循环","解释梯度、优化器与训练状态","保存并恢复模型、优化器及随机状态"],existing:["u2","p4"],topics:["张量与自动微分","训练与验证循环","数据加载与实验记录","单机 Checkpoint 与恢复"]},
 {slug:"agent-systems",title:"Agent 工具与工作流工程",domain:"application" as DomainId,why:"将现有 RAG 中的工具边界主题扩展为独立、可验证的 Agent 工程课程。",prerequisite:"完成 RAG 应用或具备等价 API、检索与评测经验。",outcomes:["组织有边界的工具调用与工作流","处理重试、状态与人工确认节点","建立工具失败、权限与任务完成度评测"],existing:["rag","u2"],topics:["工具契约与权限边界","工作流、状态与恢复","人工确认与失败处理","任务级评测与观测"]},
];
export type PlannedCourse=(typeof plannedCourses)[number];
export const findPlanned=(slug:string)=>plannedCourses.find(p=>p.slug===slug);
export const domainCoverage:Record<DomainId,{primary:string[];support:string[];planned:string[];note:string}>={
 foundation:{primary:["u2"],support:["g2","u1"],planned:[],note:"零基础先补先修；已有环境、代码和部署作品可按等价能力进入方向课。"},
 model:{primary:[],support:["fieldguide","p1"],planned:["model-foundations"],note:"目前有图解与推理中的相关专题，独立的模型基础课待上线。"},
 training:{primary:["p4"],support:["p3"],planned:["pytorch-training-basics"],note:"p4 是进阶分布式与 RL 基础设施课，需要已有 PyTorch 训练与多卡基础。"},
 inference:{primary:["p1","p2"],support:["fieldguide"],planned:[],note:"先做单服务性能与容量验证，再进入多副本、路由、可靠性和发布。"},
 application:{primary:["rag"],support:["u2"],planned:["agent-systems"],note:"当前主课是 RAG 应用。Agent 工具边界已有专题，独立系统课待上线。"},
 platform:{primary:["p3"],support:["p4"],planned:[],note:"平台课关注资源、隔离与调度；训练课使用平台能力，两者不是固定前后顺序。"},
 production:{primary:["p2"],support:["u2","p3","u3"],planned:[],note:"交付治理贯穿多个方向；生产级推理提供在线服务方向的系统训练。"},
};

export type PathStep={sku?:string;planned?:string;label:string;purpose:string;optional?:boolean};
export const learningPaths:{id:string;name:string;label:string;intro:string;prerequisite:string;domains:DomainId[];steps:PathStep[];evidence:string}[]=[
 {id:"application",name:"AI 应用工程",label:"做出有依据的 AI 应用",intro:"从业务问题出发，把文档、检索、模型与评测连成可以交付的服务。",prerequisite:"会基础 Python 与 HTTP。零基础先完成先修；已有部署能力可跳过底座。",domains:["foundation","application","production"],steps:[{sku:"u2",label:"补齐工程底座",purpose:"环境、服务、部署与排障",optional:true},{sku:"rag",label:"RAG 应用实战",purpose:"检索、引用、权限与逐题评测"},{planned:"agent-systems",label:"Agent 进阶（待上线）",purpose:"可选方向；目前可先完成 RAG 工具边界专题",optional:true},{sku:"u3",label:"整合作品与答辩",purpose:"按作品集要求补齐实际证据",optional:true}],evidence:"可运行问答服务 + 逐题评测 + 权限负例 + 交付说明"},
 {id:"inference",name:"推理服务工程",label:"把模型服务做快、稳、省",intro:"先可信测量和定位瓶颈，再做优化，最后组织生产服务与发布。",prerequisite:"Python、Linux 与单卡模型部署经验；不足时先补工程底座并完成部署练习。",domains:["model","inference","production"],steps:[{sku:"u2",label:"核对工程先修",purpose:"按缺口补齐环境与服务部署",optional:true},{sku:"p1",label:"单服务推理优化",purpose:"KV、调度、量化与可信压测"},{sku:"p2",label:"生产级系统设计",purpose:"多副本、路由、SLO 与回滚"},{sku:"u4",label:"工程研究课题",purpose:"围绕一个明确瓶颈做可复现实验",optional:true}],evidence:"基线 + 单变量实验 + 容量成本报告 + 发布恢复证据"},
 {id:"platform",name:"GPU 平台工程",label:"把硬件变成可用的算力",intro:"以租户和作业为中心，组织资源、隔离、共享、调度与恢复。",prerequisite:"Linux、Docker、Kubernetes 基础；底座课可补环境，但不能代替实际集群经验。",domains:["foundation","platform","production"],steps:[{sku:"u2",label:"补齐部署与排障",purpose:"按需补齐容器、K8s 与观测",optional:true},{sku:"p3",label:"GPU 算力平台",purpose:"资源、租户、调度与故障恢复"},{sku:"u4",label:"平台工程研究",purpose:"选择调度、隔离或成本中的一个课题",optional:true}],evidence:"多租户平台方案 + 隔离负例 + 调度实验 + Runbook"},
 {id:"training",name:"训练基础设施",label:"理解训练状态与 RL 数据流",intro:"从已掌握的单机训练出发，深入分片、通信、恢复与 Rollout / Learner。",prerequisite:"已具备 PyTorch 训练、多卡与分布式基础。缺少单机训练经验时先补先修。",domains:["model","training","platform"],steps:[{planned:"pytorch-training-basics",label:"核对 PyTorch 先修",purpose:"独立先修课待上线；已有训练项目可直接核对要求",optional:true},{sku:"p4",label:"分布式训练与 RL Infra",purpose:"状态、分片、通信、Checkpoint 与流水线"},{sku:"p3",label:"补充平台专题",purpose:"仅在资源与作业调度方面存在缺口时选学",optional:true},{sku:"u4",label:"可复现实验项目",purpose:"在达到项目先修后限定课题范围",optional:true}],evidence:"状态预算 + 通信分析 + 恢复方案 + RL 流水线证据"},
];
export const pathsFor=(sku:string)=>learningPaths.filter(p=>p.steps.some(s=>s.sku===sku));
export const programsInStage=(id:StageId,list:Program[]=programs)=>list.filter(p=>stageFor(p.sku).id===id).sort((a,b)=>stageFor(a.sku).skus.indexOf(a.sku)-stageFor(b.sku).skus.indexOf(b.sku));
