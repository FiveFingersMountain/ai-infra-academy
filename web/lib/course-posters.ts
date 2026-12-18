import { beginnerCamps, type DirectoryTrack } from "./course-directory";
import { courseBySku, courseHref } from "./curriculum";
import { intermediateCourses } from "./intermediate-courses";

export type Poster = { src: string; width: number; height: number; title: string };

export const courseMaps: Record<DirectoryTrack, Poster> = {
    beginner: { src: "/images/beginner-courses/overview.webp", width: 900, height: 1599, title: "入门级课程地图" },
    applied: { src: "/images/intermediate-courses/overview.webp", width: 900, height: 1599, title: "应用级课程地图" },
    professional: { src: "/images/professional-courses/overview.webp", width: 941, height: 1672, title: "专业级课程地图" },
};

const beginnerCovers: Record<keyof typeof beginnerCamps, { file: string; height: number }> = {
    "workbuddy-camp": { file: "workbuddy-basics", height: 1599 },
    "content-creator-camp": { file: "content-creator", height: 1200 },
    "data-decision-camp": { file: "data-decision", height: 1200 },
    "code-starter-camp": { file: "code-starter", height: 1200 },
    "personal-brand-camp": { file: "personal-brand", height: 1599 },
};

export const campPosters = Object.entries(beginnerCamps).map(([slug, course]) => {
    const cover = beginnerCovers[slug as keyof typeof beginnerCamps];
    return {
        ...course,
        slug,
        posters: [
            { src: `/${slug}/hobel-campaign-01.webp`, width: 720, height: 1279, title: "训战营介绍" },
            { src: `/${slug}/hobel-campaign-02.webp`, width: 720, height: 1279, title: "三天学习安排" },
        ],
        cover: { src: `/images/beginner-courses/${cover.file}.webp`, width: 900, height: cover.height, title: "课程方向图" },
    };
});

const appliedPosterHeights: Record<string, number> = { analytics: 1599, automation: 1350, ppt: 1200, writing: 1599, agents: 1599 };

export const appliedPosters = intermediateCourses.map((course) => ({
    title: course.title,
    href: `/${course.slug}`,
    poster: { src: `/images/intermediate-courses/wb-${course.key}.webp`, width: 900, height: appliedPosterHeights[course.key], title: "项目方向图" },
}));

const engineeringPosters = [
    { sku: "p1", file: "inference-optimization", height: 1599 },
    { sku: "p2", file: "production-inference", height: 1599 },
    { sku: "p3", file: "gpu-platform", height: 1599 },
    { sku: "p4", file: "distributed-training", height: 1200 },
    { sku: "u3", file: "portfolio-camp", height: 1200 },
    { sku: "u4", file: "engineering-research", height: 1599 },
];

export const professionalPosters = [
    ...engineeringPosters.map(({ sku, file, height }) => ({
        title: courseBySku(sku).title,
        href: courseHref(sku),
        poster: { src: `/images/professional-courses/${file}.webp`, width: 900, height, title: "工程课程图" },
    })),
    {
        title: "推理系统工程路线",
        href: "/courses?track=professional&layer=inference#course-directory",
        poster: { src: "/images/professional-courses/inference-systems.webp", width: 941, height: 1672, title: "推理系统路线图" },
    },
    {
        title: "AI Infra 全链路实战",
        href: "/curriculum",
        poster: { src: "/images/professional-courses/ai-infra-fullstack.webp", width: 941, height: 1672, title: "全链路工程路线图" },
    },
];
