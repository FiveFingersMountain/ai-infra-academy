import competitiveAnalysis from "@/content/camp-templates/competitive-analysis.json";
import weeklyReport from "@/content/camp-templates/weekly-report.json";
import qualityVerification from "@/content/camp-templates/quality-verification.json";
import meetingNotes from "@/content/camp-templates/meeting-notes.json";
import followUpEmail from "@/content/camp-templates/follow-up-email.json";
import proposalOutline from "@/content/camp-templates/proposal-outline.json";
import writingChecklist from "@/content/camp-templates/writing-checklist.json";
import dataAnalysis from "@/content/camp-templates/data-analysis.json";
import insightGeneration from "@/content/camp-templates/insight-generation.json";
import workflowMap from "@/content/camp-templates/workflow-map.json";
import batchGeneration from "@/content/camp-templates/batch-generation.json";
import variableReplacement from "@/content/camp-templates/variable-replacement.json";
import personalTemplateLibrary from "@/content/camp-templates/personal-template-library.json";
import selfCheckPrompt from "@/content/camp-templates/self-check-prompt.json";
import reviewTemplate from "@/content/camp-templates/review-template.json";
import campModules from "@/content/workbuddy-camp-modules.json";

export interface CampTemplate {
  id: string;
  name: string;
  module: string;
  scenario: string;
  prompt_template: string;
  variables: string[];
  validation_checklist: string[];
  common_mistakes: Array<{
    mistake: string;
    why_bad?: string;
    fix: string;
  }>;
  example_input?: string;
  example_output?: string;
}

export interface TemplateWithMeta extends CampTemplate {
  day: number;
  dayTitle: string;
  moduleName: string;
  moduleDesc: string;
  category: string;
}

const allTemplates: CampTemplate[] = [
  competitiveAnalysis as unknown as CampTemplate,
  weeklyReport as unknown as CampTemplate,
  qualityVerification as unknown as CampTemplate,
  meetingNotes as unknown as CampTemplate,
  followUpEmail as unknown as CampTemplate,
  proposalOutline as unknown as CampTemplate,
  writingChecklist as unknown as CampTemplate,
  dataAnalysis as unknown as CampTemplate,
  insightGeneration as unknown as CampTemplate,
  workflowMap as unknown as CampTemplate,
  batchGeneration as unknown as CampTemplate,
  variableReplacement as unknown as CampTemplate,
  personalTemplateLibrary as unknown as CampTemplate,
  selfCheckPrompt as unknown as CampTemplate,
  reviewTemplate as unknown as CampTemplate,
];

// Build category mapping from deliverables
const categoryMap: Record<string, string> = {};
for (const d of campModules.deliverables) {
  categoryMap[d.name] = d.category;
}

// Build day/module mapping from modules JSON
const moduleMapping: Record<string, { day: number; dayTitle: string; moduleName: string; moduleDesc: string }> = {};

// Day 1
moduleMapping["day1-module1"] = { day: 1, dayTitle: "建立 AI 工作习惯", moduleName: "AI 办公认知重构", moduleDesc: "从「让 AI 替你干活」到「人机协作」，建立正确预期。" };
moduleMapping["day1-module2"] = { day: 1, dayTitle: "建立 AI 工作习惯", moduleName: "第一个 AI 工作流", moduleDesc: "从任务拆解到结果验证，跑通完整的 5 步流程。" };
moduleMapping["day1-module3"] = { day: 1, dayTitle: "建立 AI 工作习惯", moduleName: "质量验证方法", moduleDesc: "让 AI 自检 + 人工抽查，确保输出可以直接用。" };
// Day 2
moduleMapping["day2-module1"] = { day: 2, dayTitle: "场景化工作流实战", moduleName: "会议场景工作流", moduleDesc: "从录音到纪要、行动清单、跟进邮件，全链路 AI。" };
moduleMapping["day2-module2"] = { day: 2, dayTitle: "场景化工作流实战", moduleName: "文档场景工作流", moduleDesc: "需求澄清 → 大纲生成 → 初稿 → 验证 → 改写。" };
moduleMapping["day2-module3"] = { day: 2, dayTitle: "场景化工作流实战", moduleName: "数据场景工作流", moduleDesc: "数据清洗 → 指标计算 → 洞察生成 → 可视化。" };
// Day 3
moduleMapping["day3-module1"] = { day: 3, dayTitle: "系统化与自动化", moduleName: "工作流串联", moduleDesc: "梳理 10 个高频场景，为每个场景建立 AI 工作流。" };
moduleMapping["day3-module2"] = { day: 3, dayTitle: "系统化与自动化", moduleName: "批量处理技巧", moduleDesc: "模板 + 变量替换，100 封个性化邮件只要 10 分钟。" };
moduleMapping["day3-module3"] = { day: 3, dayTitle: "系统化与自动化", moduleName: "个人 AI 系统搭建", moduleDesc: "建立模板库、验证清单库和错误库，持续迭代。" };

export function getTemplate(slug: string): TemplateWithMeta | null {
  const raw = allTemplates.find((t) => t.id === slug);
  if (!raw) return null;
  const meta = moduleMapping[raw.module] ?? { day: 0, dayTitle: "", moduleName: "", moduleDesc: "" };
  return {
    ...raw,
    ...meta,
    category: categoryMap[raw.name] ?? "通用",
  };
}

export function getAllTemplates(): TemplateWithMeta[] {
  return allTemplates.map((raw) => {
    const meta = moduleMapping[raw.module] ?? { day: 0, dayTitle: "", moduleName: "", moduleDesc: "" };
    return {
      ...raw,
      ...meta,
      category: categoryMap[raw.name] ?? "通用",
    };
  });
}

export function getTemplatesByDay(): Map<number, TemplateWithMeta[]> {
  const grouped = new Map<number, TemplateWithMeta[]>();
  for (const t of getAllTemplates()) {
    const list = grouped.get(t.day) ?? [];
    list.push(t);
    grouped.set(t.day, list);
  }
  return grouped;
}
