import type {Program} from "./academy";
import {programUnits} from "./academy";
import {courseVisuals} from "./course-visuals";
export type CourseLevel = "beginner" | "practice" | "advanced";
export const levelLabels: Record<CourseLevel,string> = {beginner:"入门",practice:"进阶",advanced:"高阶"};
export function productLevel(p:Program):CourseLevel {
  return ["p3","p2","p4","u4","b1"].includes(p.sku)?"advanced":["p1","u3"].includes(p.sku)?"practice":"beginner";
}
export function courseProduct(p:Program) {
  const all=programUnits(p), minutes=all.reduce((n,u)=>n+u.minutes,0);
  return {
    level:productLevel(p), minutes,
    reading:minutes<60?`${minutes} 分钟`:`约 ${(minutes/60).toFixed(1)} 小时`,
    result:courseVisuals[p.sku]?.deliverable ?? p.project,
    skills:courseVisuals[p.sku]?.flow ?? [],
  };
}
export type StudyGoal = "applications" | "inference" | "hardware" | "training" | "agents" | "operators";
export function recommendCourse(goal:StudyGoal,experience:"new"|"developer"|"experienced") {
  if(experience==="new") return {sku:"g2",reason:"先用一个小而完整的检索作品熟悉开发与验证，再进入目标方向。",prep:"还没写过代码，可先体验下方 WorkBuddy 免费课。"};
  if(experience==="developer") return {sku:goal==="applications"?"rag":"u2",reason:goal==="applications"?"有基础 Python，就可以从检索、引用和评测开始做知识库。":"先把 Python、容器、部署与监控串起来，为后续系统课程打基础。",prep:"请再核对课程页先修要求；建议不能替代实际项目验证。"};
  const choices: Record<StudyGoal,{sku:string;reason:string;prep:string}>={
    applications:{sku:"rag",reason:"从知识库问答切入，把检索质量、引用和拒答接入实际应用。",prep:"需要基础 Python、文件处理与 HTTP 概念。"},
    inference:{sku:"p1",reason:"从可信压测开始，用显存、调度和缓存实验分析性能取舍。",prep:"需要 Python、Linux 与单卡推理经验。"},
    hardware:{sku:"p3",reason:"围绕设备、隔离和调度，把算力资源组织成平台能力。",prep:"需要 Linux、Docker 与 Kubernetes 基础。"},
    training:{sku:"p4",reason:"连接训练状态、通信与恢复，深入分布式训练和 RL 流水线。",prep:"需要 PyTorch 训练、多卡作业与性能分析基础。"},
    agents:{sku:"u2",reason:"先学习 Agent 工具调用边界，再结合 RAG 专题建立评测基础。",prep:"完成现有专题后，可在课程地图练习双角色工作流部署与恢复。"},
    operators:{sku:"u4",reason:"围绕性能问题构造实验，比较计算、访存与调度约束。",prep:"需要已有工程作品；课程地图提供 CUDA / Triton 算子实训。"},
  };
  return choices[goal];
}