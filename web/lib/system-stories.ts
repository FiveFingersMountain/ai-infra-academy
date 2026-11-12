export type StoryMode="request"|"delivery"|"structure";
export type ModelKind="user"|"database"|"context"|"chip"|"answer"|"cache"|"dataset"|"training"|"artifact"|"gate"|"router"|"server"|"terminal"|"shield";
export type StoryNode={id:string;title:string;subtitle:string;tags:string;kind:ModelKind;domain:string;x:number;y:number;scale?:number};
export type StoryEdge={id:string;from:string;to:string;label:string;path?:string;labelAt?:[number,number];kind?:"support"|"asset"|"traffic"};
export type StoryStep={id:string;title:string;node:string;domain:string;edges:string[];headline:string;description:string;input:string;process:string;output:string;observe:string;artifact:string};
export type SystemStory={mode:StoryMode;eyebrow:string;title:string;intro:string;color:string;nodes:StoryNode[];edges:StoryEdge[];steps:StoryStep[];footnote:string};
const request:SystemStory={mode:"request",eyebrow:"01 / REQUEST LIFECYCLE",title:"一个问题，怎样成为有依据的回答？",intro:"以 RAG 问答为例，沿着同一条请求观察检索、模型计算和返回。",color:"#117d81",nodes:[
 {id:"user",title:"业务入口",subtitle:"用户提出问题",tags:"API · 请求校验",kind:"user",domain:"application",x:8,y:46},
 {id:"retrieve",title:"知识检索",subtitle:"找到可用依据",tags:"权限过滤 · 检索 · 重排",kind:"database",domain:"application",x:29,y:46},
 {id:"context",title:"上下文编排",subtitle:"把证据交给模型",tags:"问题 + 资料 + 指令",kind:"context",domain:"application",x:50,y:46},
 {id:"engine",title:"模型服务",subtitle:"执行 Prefill / Decode",tags:"vLLM / SGLang · 已加载权重",kind:"chip",domain:"inference",x:71,y:46},
 {id:"answer",title:"引用回答",subtitle:"校验并返回结果",tags:"引用 · 拒答 · 流式返回",kind:"answer",domain:"application",x:92,y:46},
 {id:"kv",title:"KV Cache",subtitle:"缓存注意力状态",tags:"Prefill 写入 · Decode 复用与追加",kind:"cache",domain:"inference",x:71,y:81,scale:.65},
],edges:[
 {id:"query",from:"user",to:"retrieve",label:"问题"},
 {id:"evidence",from:"retrieve",to:"context",label:"授权证据"},
 {id:"dispatch",from:"context",to:"engine",label:"模型输入"},
 {id:"tokens",from:"engine",to:"answer",label:"生成内容"},
 {id:"kv-write",from:"engine",to:"kv",label:"写入状态",path:"M 925 197 C 1020 197, 1020 370, 925 370",labelAt:[1020,296]},
 {id:"kv-read",from:"kv",to:"engine",label:"复用历史 KV",path:"M 785 370 C 713 370, 713 197, 785 197",labelAt:[700,354]},
 {id:"return",from:"answer",to:"user",label:"带引用的流式响应",path:"M 1104 162 C 1104 33, 96 33, 96 162",labelAt:[600,50]},
],steps:[
 {id:"ask",title:"提出问题",node:"user",domain:"application",edges:[],headline:"一条请求，先有明确的问题。",description:"演示问题：模型服务变慢了，先查哪里？应用接收请求，识别访问身份，并校验输入。",input:"用户问题 + 访问身份",process:"接收与校验请求",output:"可处理的业务请求",observe:"身份、输入边界与请求追踪",artifact:"模型服务变慢了，先查哪里？"},
 {id:"retrieve",title:"检索依据",node:"retrieve",domain:"application",edges:["query"],headline:"先找证据，再组织回答。",description:"只检索当前用户有权读取的资料，结合关键词或向量检索与重排，选出相关片段。",input:"问题 + 文档访问范围",process:"检索、权限过滤与重排",output:"带来源的相关文档片段",observe:"召回质量、权限隔离与检索耗时",artifact:"资料 1：请求生命周期\n资料 2：可信压测与性能归因"},
 {id:"context",title:"组织上下文",node:"context",domain:"application",edges:["evidence"],headline:"把问题、证据与约束放到一起。",description:"应用构造模型输入，保留片段来源，控制上下文长度，并明确无法回答时的处理方式。",input:"问题 + 检索片段 + 回答要求",process:"拼接上下文并控制 token 预算",output:"待送入模型的输入",observe:"上下文长度、证据相关性与引用规则",artifact:"问题：先查哪里？\n证据：资料 1 / 资料 2\n要求：说明依据；证据不足时拒答。"},
 {id:"prefill",title:"Prefill",node:"engine",domain:"inference",edges:["dispatch","kv-write"],headline:"模型先读取输入，建立注意力状态。",description:"模型服务调度请求并处理输入 token。Prefill 建立后续生成需要的 KV 状态；首 token 的等待还受排队等因素影响。",input:"已编排的输入 token",process:"输入计算，并写入 KV Cache",output:"后续生成可复用的注意力状态",observe:"排队、Prefill 计算与 TTFT",artifact:"输入已进入模型服务\nKV Cache：建立输入对应的状态\n观察重点：为什么首 token 还没返回？"},
 {id:"decode",title:"Decode",node:"engine",domain:"inference",edges:["kv-read","kv-write"],headline:"复用既有状态，逐步生成新 token。",description:"Decode 读取历史 KV，计算下一个 token 并追加新的状态。缓存降低重复计算，但仍占用显存，也不是已生成答案的缓存。",input:"历史 KV + 当前生成状态",process:"逐 token 计算、采样与追加 KV",output:"不断增长的生成内容",observe:"TPOT、KV 占用与并发调度",artifact:"先区分排队、Prefill 和 Decode，\n再对照同一负载下的 TTFT、TPOT 与错误率。"},
 {id:"verify",title:"核对来源",node:"answer",domain:"application",edges:["tokens"],headline:"输出进入应用，还要检查依据与边界。",description:"应用按产品设计检查来源、引用或回答约束。证据不足时应拒答或提示补充信息；并非每种产品都采用相同校验方式。",input:"生成内容 + 文档来源",process:"核对引用与回答边界",output:"可展示的回答或拒答",observe:"答案依据、拒答与逐题评测",artifact:"回答依据：资料 1「请求生命周期」\n建议：先区分排队、Prefill 与 Decode。\n来源标记：[资料 1]"},
 {id:"stream",title:"返回用户",node:"answer",domain:"application",edges:["return"],headline:"用户收到回答，系统保留可追踪的证据。",description:"符合产品策略的内容返回用户，应用保存适当的链路与质量记录。流式返回时，内容检查可按产品要求分段进行。",input:"符合返回策略的回答",process:"返回内容，并记录链路与质量",output:"用户可读、可追溯的结果",observe:"端到端体验、质量与服务目标",artifact:"先区分排队、Prefill 和 Decode，\n再比较同一负载下的指标。[资料 1]"},
],footnote:"流程为教学示意，不调用真实模型或展示性能实测。直连模型的应用可以跳过检索；不同产品可采用不同的返回与校验策略。"};

const delivery:SystemStory={mode:"delivery",eyebrow:"02 / MODEL DELIVERY",title:"模型产物，怎样成为可回滚的线上服务？",intro:"沿着数据、模型版本、质量门禁与灰度发布，完成一次受控交付。",color:"#7560c3",nodes:[
 {id:"data",title:"数据与配置",subtitle:"锁定实验输入",tags:"数据版本 · 训练配置",kind:"dataset",domain:"model",x:8,y:43},
 {id:"train",title:"训练 / 后训练",subtitle:"更新模型状态",tags:"PyTorch · FSDP · NCCL",kind:"training",domain:"training",x:25,y:43},
 {id:"artifact",title:"模型版本",subtitle:"归档可识别产物",tags:"权重 · Tokenizer · 配置",kind:"artifact",domain:"model",x:42,y:43},
 {id:"gate",title:"质量门禁",subtitle:"先验证再发布",tags:"质量 · 兼容性 · 资源",kind:"gate",domain:"production",x:59,y:43},
 {id:"router",title:"灰度路由",subtitle:"受控引入新版本",tags:"小流量验证 · 止损条件",kind:"router",domain:"production",x:76,y:43},
 {id:"new",title:"候选版本 v2",subtitle:"观察新版本表现",tags:"推理服务 · 质量与延迟",kind:"server",domain:"inference",x:93,y:43},
 {id:"stable",title:"稳定版本 v1",subtitle:"保留可用退路",tags:"上一可用版本 · 恢复预案",kind:"server",domain:"production",x:76,y:80,scale:.75},
],edges:[
 {id:"data-train",from:"data",to:"train",label:"固定输入"},{id:"checkpoint",from:"train",to:"artifact",label:"模型产物",kind:"asset"},
 {id:"validate",from:"artifact",to:"gate",label:"待发布版本",kind:"asset"},{id:"approved",from:"gate",to:"router",label:"通过门禁"},
 {id:"canary",from:"router",to:"new",label:"小流量验证"},
 {id:"stable",from:"router",to:"stable",label:"保留稳定流量",path:"M 920 240 C 1000 270, 1000 380, 920 380",labelAt:[1030,320]},
 {id:"rollback",from:"new",to:"stable",label:"撤回 v2 · 流量回到 v1",path:"M 1120 250 C 1120 395, 1015 395, 965 395",labelAt:[1100,425]},
],steps:[
 {id:"data",title:"固定输入",node:"data",domain:"model",edges:[],headline:"先明确这次模型从哪里来。",description:"记录数据、配置、依赖与基线。版本可追踪，后续差异才有解释的起点。",input:"业务目标 + 数据 + 基线",process:"记录输入与环境版本",output:"可追踪的数据与配置",observe:"数据来源、配置与复现条件",artifact:"数据版本 / 模型起点 / 环境清单"},
 {id:"train",title:"训练更新",node:"train",domain:"training",edges:["data-train"],headline:"训练更新权重，也要组织状态与恢复。",description:"使用适用的训练框架与并行方式，处理梯度、优化器、通信和断点恢复。示意不代表在浏览器中执行真实训练。",input:"固定的数据、模型与配置",process:"训练、状态管理与恢复",output:"新的模型权重与训练记录",observe:"显存、通信、恢复与实验质量",artifact:"训练记录 → Checkpoint → 版本信息"},
 {id:"artifact",title:"归档产物",node:"artifact",domain:"model",edges:["checkpoint"],headline:"把“文件”变成可识别、可验证的模型版本。",description:"记录权重、Tokenizer、配置、格式和来源。交付方与部署方需要能明确说出自己使用的是哪个版本。",input:"权重与训练记录",process:"归档产物并标记版本",output:"待验证的模型版本",observe:"版本、格式、依赖与来源",artifact:"模型 v2\n权重 + Tokenizer + 配置 + 版本清单"},
 {id:"gate",title:"验证门禁",node:"gate",domain:"production",edges:["validate"],headline:"能加载，还不等于适合上线。",description:"检查质量、运行兼容性和资源约束，并与基线比较。没有满足约定条件的版本不进入下一步。",input:"候选模型版本 + 验收标准",process:"质量、兼容性与资源验证",output:"发布或退回的证据",observe:"质量、错误、资源与性能边界",artifact:"□ 质量符合约定\n□ 运行环境兼容\n□ 资源与恢复条件明确"},
 {id:"canary",title:"灰度验证",node:"router",domain:"production",edges:["approved","canary","stable"],headline:"先让一部分请求验证新版本。",description:"保留稳定版本，把受控范围的请求引入候选版本。流量比例和观察窗口依据实际服务目标约定。",input:"通过门禁的版本 + 发布计划",process:"灰度分流并保留稳定版本",output:"新旧版本并行的观察窗口",observe:"错误率、延迟、质量与止损条件",artifact:"候选 v2：受控验证\n稳定 v1：继续承接流量\n比例为实际发布策略，不在此固定承诺。"},
 {id:"observe",title:"观测决策",node:"new",domain:"inference",edges:["canary"],headline:"用证据决定放量，而不是凭感觉。",description:"在同一口径下比较运行与质量指标。满足条件时按计划放量，出现退化时执行预先约定的处理。",input:"灰度运行与质量记录",process:"对照基线与服务目标",output:"继续放量或撤回的决定",observe:"SLO、质量、容量与成本",artifact:"发布决策：继续观察 / 受控放量 / 回滚"},
 {id:"rollback",title:"回滚演练",node:"stable",domain:"production",edges:["rollback"],headline:"出现退化，退回上一可用版本。",description:"这里人为模拟一次异常。操作者或发布系统根据止损条件撤回 v2，让流量回到 v1，并保留复盘证据。",input:"异常信号 + 预先约定的止损条件",process:"撤回候选版本并恢复稳定流量",output:"稳定版本继续服务，异常进入复盘",observe:"恢复时间、版本一致性与数据证据",artifact:"候选 v2：停止接入\n稳定 v1：恢复服务\n随后复盘与修正，再重新验证。"},
],footnote:"这是发布流程示意。Kubernetes 的基础 Deployment 不会替你完成所有质量门禁、业务分流与自动回滚决策，需要相应的发布策略或系统。"};

const structure:SystemStory={mode:"structure",eyebrow:"03 / CAPABILITY MAP",title:"把技术放回它们真正负责的位置。",intro:"环境和算力提供支撑；模型连接训练与推理；应用面向用户；治理贯穿交付。",color:"#ba8950",nodes:[
 {id:"foundation",title:"工程底座",subtitle:"开发与可复现交付",tags:"Python · Linux · Git · Docker",kind:"terminal",domain:"foundation",x:17,y:78},
 {id:"platform",title:"GPU 算力平台",subtitle:"资源、隔离与调度",tags:"Kubernetes · GPU · CUDA / CANN",kind:"server",domain:"platform",x:63,y:78},
 {id:"model",title:"模型与数据",subtitle:"共享的模型资产",tags:"Token · Transformer · 权重",kind:"artifact",domain:"model",x:46,y:60},
 {id:"training",title:"训练与后训练",subtitle:"模型生产路径",tags:"PyTorch · FSDP · Checkpoint",kind:"training",domain:"training",x:15,y:33},
 {id:"inference",title:"在线推理",subtitle:"请求计算与调度",tags:"vLLM · SGLang · KV Cache",kind:"chip",domain:"inference",x:76,y:33},
 {id:"application",title:"RAG 与 Agent",subtitle:"业务应用与评测",tags:"检索 · 编排 · 工具边界 · 引用",kind:"context",domain:"application",x:46,y:20},
 {id:"production",title:"交付与治理",subtitle:"贯穿全栈的运行约束",tags:"SLO · 观测 · 灰度 · 成本",kind:"shield",domain:"production",x:91,y:76},
],edges:[
 {id:"foundation-train",from:"foundation",to:"training",label:"可复现环境",kind:"support"},
 {id:"foundation-model",from:"foundation",to:"model",label:"代码与环境",kind:"support"},
 {id:"platform-train",from:"platform",to:"training",label:"训练算力",kind:"support"},
 {id:"platform-infer",from:"platform",to:"inference",label:"推理算力",kind:"support"},
 {id:"model-train",from:"model",to:"training",label:"模型与数据",kind:"asset"},
 {id:"model-infer",from:"model",to:"inference",label:"发布的模型版本",kind:"asset"},
 {id:"app-infer",from:"application",to:"inference",label:"调用模型服务"},
 {id:"governance",from:"production",to:"platform",label:"目标与治理",kind:"support"},
],steps:[
 {id:"foundation",title:"工程底座",node:"foundation",domain:"foundation",edges:["foundation-train","foundation-model"],headline:"先让别人也能复现你的工程。",description:"代码、网络、版本和容器是其他方向共同使用的工程基础，而不是只要安装过工具就算完成。",input:"需求与开发代码",process:"版本、测试、容器与排障",output:"可复现的环境与交付",observe:"环境差异与运行边界",artifact:"Python / Linux / Git / Docker"},
 {id:"platform",title:"算力平台",node:"platform",domain:"platform",edges:["platform-train","platform-infer"],headline:"训练与推理，都需要可用的算力。",description:"平台负责资源发现、租户隔离、配额、队列、存储网络和观测，不是请求链路中的一个固定业务步骤。",input:"硬件与运行时",process:"资源管理与调度",output:"可分配、可观测的算力",observe:"利用、隔离、等待与恢复",artifact:"GPU / Kubernetes / CUDA / CANN"},
 {id:"model",title:"模型资产",node:"model",domain:"model",edges:["model-train","model-infer"],headline:"模型资产连接生产与使用。",description:"理解 token、模型结构、权重和显存开销，才能解释训练更新了什么、推理加载了什么。",input:"数据、结构与模型版本",process:"建立计算与状态的全局认识",output:"可解释的模型与资源预算",observe:"结构、精度、长度与缓存",artifact:"Tokenizer / Transformer / Attention / 权重"},
 {id:"training",title:"训练路径",node:"training",domain:"training",edges:["model-train","platform-train"],headline:"训练关注模型怎样产生与更新。",description:"梯度、优化器状态、通信和恢复共同决定训练系统。使用已有模型不要求先完整执行这条路径。",input:"模型、数据与训练资源",process:"状态管理、并行与恢复",output:"可追踪的模型产物",observe:"训练质量与资源代价",artifact:"PyTorch / FSDP / NCCL / Checkpoint"},
 {id:"inference",title:"推理路径",node:"inference",domain:"inference",edges:["model-infer","platform-infer","app-infer"],headline:"推理关注请求怎样被快、稳、省地处理。",description:"把模型版本和算力组织成服务，处理排队、输入计算、生成、KV 与批调度，并用可信负载验证。",input:"模型版本 + 应用请求 + 算力",process:"模型执行与服务调度",output:"可测量的模型服务",observe:"TTFT / TPOT / Goodput / 成本",artifact:"vLLM / SGLang / KV Cache / Batching"},
 {id:"application",title:"业务应用",node:"application",domain:"application",edges:["app-infer"],headline:"应用把模型能力连接到用户的问题。",description:"检索、编排、工具边界、引用、拒答与评测，需要围绕具体业务目标组织。",input:"用户任务与业务资料",process:"数据与模型能力编排",output:"有质量边界的产品体验",observe:"依据、权限与失败案例",artifact:"RAG / Agent / 检索 / 引用 / 评测"},
 {id:"production",title:"交付治理",node:"production",domain:"production",edges:["governance"],headline:"运行约束贯穿全栈，不是最后才补。",description:"版本、权限、服务目标、观测、成本和恢复是持续交付的一部分；它们不构成所有请求串行经过的第七层。",input:"业务约束与运行证据",process:"发布、观测、恢复与成本管理",output:"可运行、可恢复的工程交付",observe:"质量、可靠性与成本共同判断",artifact:"SLO / Metrics / Logs / 灰度 / 回滚"},
],footnote:"能力地图表示职责和依赖，不是七个步骤串行执行的调用链。查看“一次请求”或“模型交付”可进入具体流程。"};

export function getSystemStory(mode:StoryMode,pretrained=false):SystemStory{
 if(mode==="structure")return {...structure,nodes:structure.nodes.map(n=>({...n,scale:.82}))};
 if(mode!=="delivery"||!pretrained)return mode==="request"?request:delivery;
 const positions:Record<string,[number,number]>={artifact:[12,43],gate:[36,43],router:[60,43],new:[84,43],stable:[60,80]};
 return {...delivery,intro:"从已有模型权重开始，跳过自行训练，仍需验证兼容性、质量与发布策略。",nodes:delivery.nodes.filter(n=>positions[n.id]).map(n=>({...n,x:positions[n.id][0],y:positions[n.id][1]})),edges:delivery.edges.filter(e=>!['data-train','checkpoint'].includes(e.id)).map(e=>e.id==="stable"?{...e,path:"M 725 240 C 800 270, 800 380, 725 380",labelAt:[830,320]}:e.id==="rollback"?{...e,path:"M 1010 250 C 1010 395, 860 395, 775 395",labelAt:[950,425]}:e),steps:delivery.steps.slice(2).map((s,i)=>i===0?{...s,title:"已有权重",headline:"已有模型，也可以直接进入部署验证。",input:"来源明确的模型权重与配套文件",process:"核对来源、版本、格式和使用条件",edges:[]}:s)};
}
export const storyModes:[StoryMode,string,string][]=[["request","一次请求","看懂一条问答链路"],["delivery","模型交付","看懂上线与回滚"],["structure","整体架构","看懂全栈能力关系"]];
