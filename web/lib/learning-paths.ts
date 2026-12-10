export const learningPaths = [
  {
    id: "beginner",
    label: "入门级",
    title: "学会使用 AI",
    audience: "刚接触 AI，想把它用到日常工作",
    outcome: "完成第一份能复核的周报、表格或汇报提纲",
    action: "查看入门课",
    href: "/courses#beginner",
  },
  {
    id: "applied",
    label: "应用级",
    title: "做出可复用的项目",
    audience: "会用 AI 助手，想把反复做的事变成工作流",
    outcome: "交付任务模板、示例输入和复核清单",
    action: "查看应用项目",
    href: "/courses#applied",
  },
  {
    id: "professional",
    label: "专业级",
    title: "掌握 AI 工程",
    audience: "计划做 AI 工程，或已有开发、部署与训练基础",
    outcome: "按方向交付代码、实验报告或系统方案",
    action: "查看专业课程",
    href: "/courses#professional",
  },
] as const;

export type PracticeLevel = "beginner" | "applied";

export type GuidedPractice = {
  slug: string;
  level: PracticeLevel;
  title: string;
  summary: string;
  minutes: number;
  readiness: string;
  deliverable: string;
  source: { title: string; lines: string[] };
  steps: { title: string; detail: string }[];
  prompt: string;
  check: { question: string; options: string[]; answer: number; explanation: string };
  examples: { label: string; value: string }[];
  criteria: string[];
};

export const guidedPractices: GuidedPractice[] = [
  {
    slug: "first-ai-task",
    level: "beginner",
    title: "第一次把 AI 任务说清楚",
    summary: "把一句“帮我整理一下”写成有材料、有要求、可检查的办公任务。",
    minutes: 10,
    readiness: "会复制和粘贴文字即可。",
    deliverable: "一条可以重复使用的任务说明",
    source: {
      title: "本周工作记录",
      lines: ["更新了客户回访表，完成 8 次回访。", "报价模板已整理到第二版，等主管确认。", "下周拟跟进 2 个有续约意向的客户。"],
    },
    steps: [
      { title: "把原始材料一次给齐", detail: "把三行记录贴进对话，说明它们是本周的全部材料。" },
      { title: "写下用途和输出格式", detail: "告诉助手这是给主管看的周报，按已完成、待确认和下周计划分栏。" },
      { title: "逐条对回原文", detail: "核对 8 次回访和 2 个续约意向。报价模板仍待确认，不能写成已经批准。" },
    ],
    prompt: "请根据下面的记录，写一份给主管的简短周报。按「已完成」「待确认」「下周计划」三部分输出。只用材料里的信息，缺项标为「待确认」，保留原始数字。\n\n更新了客户回访表，完成 8 次回访。\n报价模板已整理到第二版，等主管确认。\n下周拟跟进 2 个有续约意向的客户。",
    check: {
      question: "助手把“等主管确认”写成“报价模板已批准”，你怎么处理？",
      options: ["直接交付，因为模板已经写到第二版", "改回待确认，并核对其他结论是否有材料支持", "删掉本周所有尚未完成的事项"],
      answer: 1,
      explanation: "“已经整理”和“已经批准”是两个状态。把审批标回待确认，才能让这份周报准确反映工作进展。",
    },
    examples: [
      { label: "已完成", value: "更新回访表，完成 8 次回访" },
      { label: "待确认", value: "报价模板第二版，等待主管确认" },
      { label: "下周计划", value: "跟进 2 个有续约意向的客户" },
    ],
    criteria: ["任务写清用途、材料、输出结构和缺项处理。", "原始数字与事项状态可逐条核对。"],
  },
  {
    slug: "meeting-actions",
    level: "applied",
    title: "把会议纪要做成行动清单",
    summary: "从讨论中提取任务、负责人和截止日期，为缺失信息保留确认项。",
    minutes: 30,
    readiness: "会向 AI 助手发送一段材料，并检查输出。",
    deliverable: "行动清单和下次会议可复用的提示词",
    source: {
      title: "项目同步会记录",
      lines: ["李岚：我在 6 月 18 日前把报价初稿发给团队。", "陈宇：我会汇总试点反馈，截止日期还没定。", "会议暂未确认客户沟通负责人。"],
    },
    steps: [
      { title: "把讨论和承诺分开", detail: "找出有明确行动的句子。暂未明确负责人或日期的事项单列。" },
      { title: "规定表格和证据列", detail: "让助手输出任务、负责人、截止日期、原句，并沿用「待确认」标记。" },
      { title: "用另一份纪要复跑", detail: "保留相同表头和复核规则。检查新任务的责任人和日期是否仍有原句支持。" },
    ],
    prompt: "把这段会议记录整理成行动清单，列为「任务｜负责人｜截止日期｜证据原句」。负责人或日期缺失时写「待确认」，将需会后确认的事项列在表格末尾。只提取记录里明确说过的内容。\n\n李岚：我在 6 月 18 日前把报价初稿发给团队。\n陈宇：我会汇总试点反馈，截止日期还没定。\n会议暂未确认客户沟通负责人。",
    check: {
      question: "“汇总试点反馈”一项的截止日期应该怎么填？",
      options: ["沿用上一项的 6 月 18 日", "填本周五，方便跟进", "写待确认，保留陈宇的原句"],
      answer: 2,
      explanation: "6 月 18 日只属于报价初稿。试点反馈的期限仍未确定，应列为待确认，并保留原句便于会后核对。",
    },
    examples: [
      { label: "发送报价初稿", value: "李岚 · 6 月 18 日" },
      { label: "汇总试点反馈", value: "陈宇 · 日期待确认" },
      { label: "确认客户沟通负责人", value: "负责人和日期待确认" },
    ],
    criteria: ["任务、负责人和截止日期都能回到原句。", "未知负责人或日期都标为待确认。", "同一模板可以用于第二份纪要。"],
  },
  {
    slug: "weekly-sales-report",
    level: "applied",
    title: "从销售明细做一份可核对的周报",
    summary: "先确定统计口径，再让 AI 出初稿，练习复核金额、异常和数据来源。",
    minutes: 40,
    readiness: "能阅读简单表格，并会用 AI 助手处理文本或文件。",
    deliverable: "带统计口径、异常说明和复核清单的销售周报",
    source: {
      title: "销售明细节选",
      lines: ["A001 ｜ 已收款 ｜ 1,200 元", "A002 ｜ 已收款 ｜ 800 元", "A003 ｜ 待收款 ｜ 400 元", "A004 ｜ 已退款 ｜ 300 元"],
    },
    steps: [
      { title: "先约定统计口径", detail: "本练习把状态为「已收款」的订单金额相加。待收款和已退款分别列示。" },
      { title: "让 AI 给出明细依据", detail: "要求逐项列出纳入合计的订单号与算式，异常单列并附上原始状态。" },
      { title: "手工对账再写结论", detail: "先手算合计，再和草稿对照。换一份数据后仍沿用同一口径。" },
    ],
    prompt: "根据下面的销售明细写一份周报。先说明统计口径：只汇总「已收款」订单金额。列出纳入合计的订单号和计算过程，另外列示待收款与已退款订单。只依据这 4 行数据，不自行推断原因。\n\nA001，已收款，1200 元\nA002，已收款，800 元\nA003，待收款，400 元\nA004，已退款，300 元",
    check: {
      question: "根据已定义的口径，本周已收款订单金额合计是多少？",
      options: ["2,000 元", "2,400 元", "1,700 元"],
      answer: 0,
      explanation: "只有 A001 和 A002 纳入本练习的合计，1,200 + 800 = 2,000 元。待收款和已退款单独列示。",
    },
    examples: [
      { label: "已收款金额", value: "2,000 元 · A001、A002" },
      { label: "待收款", value: "400 元 · A003" },
      { label: "已退款", value: "300 元 · A004" },
    ],
    criteria: ["收入统计口径和列示范围写在结论前。", "每个数字都能追到订单号。", "异常结论只使用当前数据已有的信息。"],
  },
];

export function practiceHref(slug: string) {
  return `/guided-practice/${slug}`;
}
