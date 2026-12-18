import beginnerCampData from "@/content/beginner-camps.json";
import { courseHref, plannedCourses } from "./curriculum";
import { previewFor, previewHref, programs, programUnits, priceLabel } from "./academy";
import { layersFor, preparationSkus, resourceSkus } from "./architecture";
import { courseProduct, productLevel } from "./course-product";
import { intermediateCourses, type IntermediateCourse } from "./intermediate-courses";
import { practiceHref } from "./learning-paths";

export type DirectoryTrack = "beginner" | "applied" | "professional";
export type DirectoryFormat = "guide" | "camp" | "course" | "resource";
export type CourseBrief = {
    title: string;
    result: string;
    prerequisite: string;
    method: string;
    format: DirectoryFormat;
    status: string;
    href: string;
    sample?: { label: string; href: string };
    review?: { label: string; href: string };
};

export type DirectoryEntry = CourseBrief & {
    track: DirectoryTrack;
    topics: string;
    layers?: string[];
    difficulty?: string;
    amount?: number;
    price?: string;
    minutes?: number;
    reading?: string;
};

export const directoryFormats: Record<DirectoryFormat, string> = {
    guide: "免费跟练",
    camp: "线下训战",
    course: "图文与实训",
    resource: "资料与服务",
};

export const beginnerCamps = Object.fromEntries(
    Object.entries(beginnerCampData).map(([slug, camp]) => [slug, { ...camp, format: "camp" as const }]),
) as Record<keyof typeof beginnerCampData, CourseBrief & { topics: string }>;

export const officeGuide: CourseBrief = {
    title: "WorkBuddy 办公入门",
    result: "一份能复核的周报、数据表或汇报提纲",
    prerequisite: "会使用浏览器和复制粘贴文字即可。",
    method: "公开图文课和办公练习，按自己的节奏学习。",
    format: "guide", status: "免费学习",
    href: "/workbuddy",
    sample: { label: "试做第一项 AI 任务", href: practiceHref("first-ai-task") },
};

const applicationTopics: Record<string, string> = {
    analytics: "Excel 数据分析 销售周报 订单 统计口径 报表 数据清洗 可视化",
    automation: "自动化 文件 批处理 工作流 SOP 任务",
    ppt: "PPT 汇报 演示 幻灯片 图表",
    writing: "商务写作 邮件 文档 会议纪要 公文",
    agents: "智能体 Agent 工作流 知识库 人工审核",
};

export function applicationBrief(course: IntermediateCourse): CourseBrief {
    return {
        title: course.title,
        result: course.project,
        prerequisite: course.prerequisite,
        method: `${course.days.length} 天、${course.lessons.length} 章。完成作品、核验记录和交接说明。`,
        format: "course",
        status: "开放学习",
        href: `/${course.slug}`,
        sample: { label: "读第一章", href: course.lessons[0].route },
        review: { label: "查看项目验收", href: `/${course.slug}#assessment` },
    };
}

const engineeringEntries: DirectoryEntry[] = programs.map((program) => {
    const product = courseProduct(program);
    const units = programUnits(program);
    const sample = previewFor(program);
    const resource = resourceSkus.includes(program.sku);
    return {
        title: program.title,
        result: product.result,
        prerequisite: program.prerequisite,
        method: resource ? program.delivery : `${units.length} 节图文 · ${program.weeks}`,
        format: resource ? "resource" : "course",
        status: program.consultationOnly ? "咨询安排" : resource ? "查看资料" : program.priceCents === 0 ? "免费学习" : "开放试读",
        href: courseHref(program.sku),
        sample: program.sku === "fieldguide"
            ? { label: "看手册内页", href: "/fieldguide#inside" }
            : sample ? { label: "读免费样课", href: previewHref(program) } : undefined,
        track: "professional",
        topics: `${program.sku} ${program.subtitle} ${program.audience} ${product.skills.join(" ")} ${units.map((unit) => unit.title).join(" ")}`,
        layers: [
            ...layersFor(program.sku).map((layer) => layer.id),
            ...(preparationSkus.includes(program.sku) ? ["preparation"] : []),
            ...(resource ? ["resources"] : []),
        ],
        difficulty: productLevel(program),
        amount: program.consultationOnly ? undefined : program.priceCents,
        price: program.sku === "b1" ? "定制报价" : program.consultationOnly ? "咨询确认" : priceLabel(program),
        minutes: product.minutes,
        reading: product.reading,
    };
});

const entries: DirectoryEntry[] = [
    { ...officeGuide, track: "beginner", topics: "办公 WorkBuddy AI 零基础 周报", price: "免费", amount: 0 },
    ...Object.values(beginnerCamps).map((course): DirectoryEntry => ({ ...course, track: "beginner" })),
    ...intermediateCourses.map((course): DirectoryEntry => ({
        ...applicationBrief(course),
        track: "applied",
        topics: `${applicationTopics[course.key]} ${course.audience} ${course.outcome} ${course.lessons.map((lesson) => lesson.title).join(" ")}`,
    })),
    ...engineeringEntries,
];

const representativeHrefs = [
    "/workbuddy", "/workbuddy-analytics", "/courses/rag-production",
    "/content-creator-camp", "/workbuddy-automation", "/courses/p1-inference-specialty",
    "/code-starter-camp", "/workbuddy-agents", "/courses/p3-platform-system",
];

export const directoryEntries = [
    ...representativeHrefs.flatMap((href) => entries.find((entry) => entry.href === href) ?? []),
    ...entries.filter((entry) => !representativeHrefs.includes(entry.href)),
];

export function directoryBrief(href: string) {
    return directoryEntries.find((entry) => entry.href === href);
}

export const plannedDirectory = plannedCourses.map((course) => ({
    href: `/courses/${course.slug}`,
    title: course.title,
    description: course.why,
}));
