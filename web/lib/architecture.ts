export type ArchitectureNode={id:string;role:string;tags:string[];position:[number,number,number];size:[number,number,number];side:"left"|"right";top:number;responsibility:string;connection:string;skills:[string,string][]};
// Physical placement expresses support and shared assets. Training and serving
// are sibling paths; delivery / reliability spans the whole system.
export const architectureNodes:ArchitectureNode[]=[
 {id:"foundation",role:"开发与交付基础",tags:["Python · Linux","Git · Docker"],position:[0,-3.2,0],size:[6.3,.2,2.4],side:"left",top:82,responsibility:"让代码、依赖和环境可以复现、部署与排障。",connection:"为训练、服务与应用提供一致的工程环境。",skills:[["Python / Linux","实现服务与实验脚本，定位进程、网络和环境问题。"],["Git / Docker","记录版本与依赖，把工程打包成可重复运行的环境。"],["API / CI/CD","定义服务契约，用测试和发布流程控制变更。"]]},
 {id:"model",role:"训练与推理共享的模型资产",tags:["Tokenizer · Transformer","Attention · 模型权重"],position:[0,-.45,0],size:[4.7,.15,2],side:"left",top:55,responsibility:"连接 token、模型结构、权重与计算 / 显存开销。",connection:"训练更新模型权重；推理加载权重并执行模型计算。",skills:[["Tokenizer","将输入转换为 token，影响输入长度与预算。"],["Transformer / Attention","解释模型的计算结构与注意力状态。"],["模型权重 / KV Heads","连接结构、精度与显存预算，而非只看参数量。"]]},
 {id:"training",role:"模型生产与更新路径",tags:["PyTorch · FSDP · NCCL","Checkpoint · RL 流水线"],position:[-1.8,1.15,-.1],size:[2.8,.15,1.8],side:"left",top:25,responsibility:"组织梯度、优化器状态、并行通信和恢复，产出模型版本。",connection:"数据与模型进入训练；产出的权重版本经验证后交付推理。",skills:[["PyTorch / FSDP","组织训练计算与状态分片，理解显存与扩展约束。"],["NCCL / Checkpoint","处理跨卡通信与断点恢复，保留环境和版本证据。"],["Rollout / Learner","在后训练流水线中约束版本、队列与背压。"]]},
 {id:"inference",role:"在线模型计算与调度",tags:["vLLM · SGLang","KV Cache · Batching"],position:[1.8,1.15,.15],size:[2.8,.15,1.8],side:"right",top:39,responsibility:"承接应用请求，管理排队、Prefill、Decode 与 KV 状态。",connection:"上接应用，下用模型与算力；使用已发布权重即可提供推理。",skills:[["vLLM / SGLang","承担模型执行与请求调度，建立可测量的服务基线。"],["KV Cache","保留注意力状态，连接序列长度、并发与显存占用。"],["Batching / TTFT / TPOT","在吞吐、首字时延、逐 token 时延与成本之间验证取舍。"]]},
 {id:"application",role:"面向用户的业务应用",tags:["RAG · Agent","检索 · 引用 · 评测"],position:[1,3.05,0],size:[4.5,.15,1.9],side:"right",top:7,responsibility:"把数据、检索、模型调用和工具边界组织成可用产品。",connection:"业务请求进入应用；应用调用推理，再将结果与引用返回用户。",skills:[["Chunking / 检索 / 重排","从授权文档中找到可供回答使用的依据。"],["生成 / 引用 / 拒答","组织模型输入，检查来源与回答边界。"],["Agent 边界 / 评测","约束工具使用，并用逐题结果与失败案例检验质量。"]]},
 {id:"platform",role:"支撑训练与推理的算力",tags:["GPU · Kubernetes","CUDA / CANN · DCGM"],position:[0,-1.85,0],size:[5.7,.18,2.2],side:"right",top:78,responsibility:"把设备变成可调度、可隔离、可观测的计算资源。",connection:"同时支撑训练与推理；调度、隔离、网络与存储决定资源边界。",skills:[["GPU / CUDA / CANN","连接设备、运行时与兼容性，验证实际模型和版本。"],["Kubernetes / Device Plugin","暴露与分配计算资源，处理配额、租户和队列。"],["DCGM / 资源观测","保留设备与调度证据，用于容量分析和故障定位。"]]},
 {id:"production",role:"贯穿所有区域的治理",tags:["SLO · Metrics / Logs","灰度 · 回滚 · 成本"],position:[-3.8,0,-.45],size:[.3,7.4,.3],side:"left",top:2,responsibility:"把质量、权限、可靠性和成本接入每一次工程交付。",connection:"作为旁路能力贯穿全栈，不是所有请求必须经过的最后一层。",skills:[["SLO / Metrics / Logs","定义服务目标并保留运行、质量和性能证据。"],["灰度 / 回滚 / Runbook","控制变更范围，验证故障后的恢复路径。"],["权限 / 成本 / 验收","说明谁能使用、资源怎样计费以及成果如何复查。"]]},
];
export const architectureTour=[0,5,1,2,3,4,6];
export type ArchitectureRoute="structure"|"request"|"delivery";
export const architectureRoutes:Record<ArchitectureRoute,{name:string;chain:string;note:string;active:string[]}>= {
 structure:{name:"架构关系",chain:"工程底座 + 算力平台 → 模型资产 → 训练 / 推理 → 业务应用",note:"训练与推理是两条相关路径；治理贯穿全栈。位置用于解释职责，不代表请求按七层串行执行。",active:architectureNodes.map(n=>n.id)},
 request:{name:"一次请求",chain:"RAG / Agent → 推理调度 → 模型计算 → 结果返回应用",note:"平台提供算力，KV Cache 保存注意力状态。一次在线请求不会重新经过完整训练流程。",active:["application","inference","model","platform"]},
 delivery:{name:"模型交付",chain:"训练与后训练 → 权重 / Checkpoint → 验证与发布 → 推理服务",note:"已有预训练权重也可以直接部署。训练产物需要核对格式、版本、精度、兼容性与质量。",active:["training","model","inference","production"]},
};
