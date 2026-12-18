import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const webRoot = new URL("../", import.meta.url);
const content = new URL("content/", webRoot);
const read = (path) => JSON.parse(readFileSync(new URL(path, content), "utf8"));
const academy = read("academy.json");
const names = read("course-names.json");
const camps = read("beginner-camps.json");
const guide = read("fieldguide.json");
const { groups, records } = read("support/faq-source.json");
const intermediate = ["analytics", "automation", "ppt", "writing", "agents"]
    .map((track) => read(`wb-${track}.json`));
const topics = new Set(["course", "enrollment", "team", "account", "payment", "refund", "other"]);
const normalize = (value) => value.normalize("NFKC").toLowerCase().replace(/[\s?!？。！]+/g, "");
const price = (cents) => `¥${(cents / 100).toLocaleString("zh-CN")}`;

const courseProfiles = [
    {
        slug: "workbuddy", title: "WorkBuddy 办公入门", level: "入门", status: "免费学习",
        href: "/workbuddy", sampleHref: "/guided-practice/first-ai-task",
    },
    ...Object.entries(camps).map(([slug, camp]) => ({
        slug, title: camp.title, level: "入门", status: "班期咨询",
        href: camp.href, sampleHref: camp.sample.href, prerequisite: camp.prerequisite, result: camp.result,
    })),
    ...intermediate.map((course) => ({
        slug: course.slug, title: course.title, level: "应用", status: "开放学习",
        href: `/${course.slug}`, sampleHref: course.lessons[0].route,
        prerequisite: course.prerequisite, result: course.project,
    })),
    ...academy.courses.map((course) => {
        const href = `/courses/${course.slug}`;
        const preview = course.modules.flatMap((module) => module.units)
            .map((id) => academy.units[id]).find((unit) => unit?.free);
        return {
            slug: course.slug,
            title: names[course.sku] ?? course.title,
            level: "专业",
            status: course.consultationOnly ? "咨询安排" :
                course.sku === "fieldguide" ? "资料包" : course.priceCents === 0 ? "免费学习" : "开放试读",
            href,
            sampleHref: course.sku === "fieldguide" ? "/fieldguide#inside" :
                preview ? `/preview/${course.slug}/${preview.id}` : href,
            prerequisite: course.prerequisite,
        };
    }),
];
const course = Object.fromEntries(courseProfiles.map((profile) => [profile.slug, profile]));
const facts = {
    course,
    guide: {
        pages: guide.files.reduce((sum, file) => sum + file.pages, 0),
        files: guide.files.length,
        price: price(guide.priceCents),
        sizeMb: Math.round(guide.archiveBytes / 1e6),
    },
};

if (guide.pages !== facts.guide.pages || academy.courses.find((item) => item.slug === guide.slug)?.priceCents !== guide.priceCents) {
    throw new Error("图解手册的页数或标价在课程资料中不一致");
}

function resolve(value) {
    return value.replace(/\{\{([a-zA-Z0-9.-]+)\}\}/g, (_, key) => {
        const value = key.split(".").reduce((item, field) => item && Object.hasOwn(item, field) ? item[field] : undefined, facts);
        if (typeof value !== "string" && typeof value !== "number") throw new Error(`未找到课程事实 ${key}`);
        return value;
    });
}

const ids = new Set();
const questions = new Map();
const answers = records.map((record) => {
    if (ids.has(record.id) || !/^[a-z-]+$/.test(record.id) || !Object.hasOwn(groups, record.section) || !topics.has(record.topic)) {
        throw new Error(`客服条目编号、分组或主题有误 ${record.id}`);
    }
    ids.add(record.id);
    for (const utterance of [record.question, ...record.aliases]) {
        const key = normalize(utterance);
        if (!key || (questions.has(key) && questions.get(key) !== record.id)) {
            throw new Error(`问法跨条目重复 ${utterance}`);
        }
        questions.set(key, record.id);
    }
    for (const path of record.sources) {
        // The web Docker build has a web-only context.
        if (!path.startsWith("server/") && !existsSync(new URL(path, webRoot))) throw new Error(`找不到站内依据 ${path}`);
    }
    const links = record.links.map(({ label, href: template }) => {
        const href = resolve(template);
        if (!/^\/(?:[a-z0-9/-]*)(?:\?[^\s#<>]*)?(?:#[a-z0-9-]+)?$/.test(href) || href.startsWith("//")) {
            throw new Error(`客服页面入口无效 ${href}`);
        }
        return { label, href };
    });
    return { ...record, answer: resolve(record.answer), links };
});

const markdown = [
    "# HoBel 数字客服标准问答",
    "",
    `共 ${answers.length} 条问答，覆盖 ${courseProfiles.length} 个课程目录入口。答复由站内课程配置和已整理的客服知识生成。`,
    "",
    "课程内容、先修、公开样课和作品要求以当前课程页为依据。班期、席位、实付价、开票、退款资格、到账及账号权限需要核实具体班期或订单。",
    "",
    "## 站内内容盘点",
    "",
    "| 访客任务 | 站内依据 | 标准答复覆盖 |",
    "| --- | --- | --- |",
    "| 了解学院并选起点 | 首页、课程目录、专业工程地图、讲师页 | 按目标、已有基础和预期成果推荐起点 |",
    "| 免费体验和岗位练习 | WorkBuddy、会议与周报练习、五门应用课 | 直接提供公开入口、课例和作品要求 |",
    "| 学工程或跑实验 | RAG、推理、平台、训练课程及实战环境指南 | 列明先修、课程方向、环境入口和使用条件 |",
    "| 参加训战营 | 五门训战营、班期咨询与购买说明 | 解释课程主题和报名流程，由运营确认实际班期 |",
    "| 组织团队培训 | 团队试点、计划模板、验收表和成果示例 | 回答试点流程与交付物，引导需求登记 |",
    "| 登录、付款、下载与售后 | 学习中心、订单确认、资料包说明和人工工单 | 提供自查步骤，按具体订单核实权益与退款 |",
    "",
    "需要运营核实的三处口径",
    "",
    "- 训战营页面展示培训方案和价格示例，已确认班期、城市、席位和实付价仍应查对应班期与订单。",
    "- 部分训战营页展示开课前 48 小时的退款表述。客服按实际订单确认开课时间、适用条款和退款进度。",
    "- 沙箱指南描述通用使用方式。GPU 卡型、额度、环境可用性和加购金额按课程配置与账户核对。",
    "",
    ...Object.entries(groups).flatMap(([section, title]) => [
        `## ${title}`, "",
        ...answers.filter((record) => record.section === section).flatMap((record) => [
            `### ${record.question}`, "",
            record.answer, "",
            `- 常见问法　${record.aliases.join("／")}`,
            `- 页面入口　${record.links.map(({ label, href }) => `${label} \`${href}\``).join("、")}`,
            ...(record.handoff ? [`- 转人工　${record.handoff}`] : []),
            `- 站内依据　${record.sources.map((path) => `[${path}](${path.startsWith("server/") ? "../../../" : "../../"}${path})`).join("、")}`,
            "",
        ]),
    ]),
    "## 课程目录索引",
    "",
    "| 层级 | 课程或服务 | 状态 | 入口 |",
    "| --- | --- | --- | --- |",
    ...courseProfiles.map((entry) => `| ${entry.level} | ${entry.title} | ${entry.status} | \`${entry.href}\` |`),
    "",
    "维护问答和交接条件时编辑 [faq-source.json](faq-source.json)。课程名称、先修、样课与资料包事实从对应的站内配置同步。前端构建会重新生成本文及 JSON。",
    "",
].join("\n");

const outputs = [
    ["support/knowledge.generated.json", JSON.stringify({ schemaVersion: 1, groups, courseProfiles, answers }, null, 2) + "\n"],
    ["support/FAQ.md", markdown],
];
const serverContent = new URL("../server/content/", webRoot);
if (existsSync(serverContent)) {
    const publicAnswers = answers.map(({ id, question, aliases, answer, links, topic }) =>
        ({ id, question, aliases, answer, links, topic }));
    outputs.push([new URL("support-knowledge.generated.json", serverContent), JSON.stringify(publicAnswers, null, 2) + "\n"]);
}
const check = process.argv.includes("--check");
for (const [path, value] of outputs) {
    const target = fileURLToPath(new URL(path, content));
    if (existsSync(target) && readFileSync(target, "utf8").replace(/\r\n/g, "\n") === value) continue;
    if (check) throw new Error(`客服知识库需要重新生成 ${path}`);
    writeFileSync(target, value, "utf8");
}
console.log(`HoBel 客服知识库 · ${answers.length} 条问答 · ${courseProfiles.length} 个目录入口`);
