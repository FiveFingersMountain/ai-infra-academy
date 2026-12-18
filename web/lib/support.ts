import knowledge from "@/content/support/knowledge.generated.json";

export const supportTopics = {
    course: "选课与试学",
    enrollment: "训战营报名",
    team: "企业培训",
    account: "登录与课程访问",
    payment: "付款与交付",
    refund: "退款与售后",
    other: "其他问题",
} as const;

export type SupportTopic = keyof typeof supportTopics;

export function supportHref(topic: SupportTopic, course?: string, audience?: "personal" | "team") {
    const params = new URLSearchParams({ topic });
    if (course) params.set("course", course);
    if (audience) params.set("audience", audience);
    return `/support?${params.toString()}#request`;
}

const legacyCamps = {
    "camp-personal": ["workbuddy-camp", "personal"],
    "camp-team": ["workbuddy-camp", "team"],
    "data-camp-personal": ["data-decision-camp", "personal"],
    "data-camp-team": ["data-decision-camp", "team"],
    "content-camp-personal": ["content-creator-camp", "personal"],
    "content-camp-team": ["content-creator-camp", "team"],
} as const;

export const legacyCampSlugs = Object.keys(legacyCamps);

export function legacyCampSupportHref(slug: string) {
    if (!Object.hasOwn(legacyCamps, slug)) return;
    const [course, audience] = legacyCamps[slug as keyof typeof legacyCamps];
    return supportHref(audience === "team" ? "team" : "enrollment", course, audience);
}

type Reply = {
    keywords: RegExp;
    answer: string;
    links: { label: string; href: string }[];
    topic: SupportTopic;
};

const replies: Reply[] = [
    {
        keywords: /退款|退费|退课|售后|发票|对账|refund/i,
        answer: "退款、顺延和访问期限以购买时确认的条款为准。已有订单可以提交工单，请填写订单号和遇到的问题。运营核实后回复，实际到账可查看原支付渠道的记录。",
        links: [{ label: "购买与售后说明", href: "/purchase-guide" }], topic: "refund",
    },
    {
        keywords: /短信|验证码|登录|注册|账号|sign[ -]?in|log[ -]?in/i,
        answer: "登录使用中国大陆手机号。如果收不到验证码，请核对号码、检查短信拦截，再等待 60 秒重试。已付款的学员请用下单手机号进入「我的学习」。",
        links: [{ label: "登录 / 注册", href: "/login" }, { label: "我的学习", href: "/learn" }], topic: "account",
    },
    {
        keywords: /资料包|手册|pdf|付款|支付|扣款|下单|订单|(?<!\d)(?:¥|￥)?99(?:\b|元)/i,
        answer: "AI Infra 图解资料包包含 277 页、3 份 PDF，可在资料页先看内页。系统确认付款后，从「我的学习」打开相应课程下载。付款后仍看不到课程时，可用订单号提交工单。",
        links: [{ label: "查看手册与内页", href: "/fieldguide" }, { label: "我的学习", href: "/learn" }], topic: "payment",
    },
    {
        keywords: /企业|内训|团队|试点|对公|报价/i,
        answer: "团队试点可以选业务应用或 AI 工程。发起咨询时请说明人数、想验证的任务和期望时间，便于确认环境、范围和验收标准。",
        links: [{ label: "团队方案与验收表", href: "/teams#team-materials" }], topic: "team",
    },
    {
        keywords: /报名|班期|开班|地点|线下|价格|学费|多少钱/i,
        answer: "训战营可先了解课程样例，再咨询实际班期、地点和费用。提交咨询时可以选课程和个人或团队。",
        links: [{ label: "看入门训战营", href: "/courses?track=beginner&format=camp#course-directory" }], topic: "enrollment",
    },
    {
        keywords: /会议|行动清单|纪要|meeting/i,
        answer: "可以先做免费的会议行动清单样课。练习用会议原话核验负责人和截止日期，核验完成后可下载清单。",
        links: [{ label: "练习会议行动清单", href: "/guided-practice/meeting-actions" }, { label: "看办公实战营", href: "/workbuddy-camp" }], topic: "course",
    },
    {
        keywords: /销售|周报|表格|excel|数据分析|数据质量/i,
        answer: "先试做销售周报，用订单明细核对金额和统计口径。想继续练习数据整理和异常复核，可以看数据决策营的公开课例。",
        links: [{ label: "练习销售周报", href: "/guided-practice/weekly-sales-report" }, { label: "看数据质量课例", href: "/data-decision-camp/lessons/data-quality" }], topic: "course",
    },
    {
        keywords: /rag|知识库|推理|昇腾|训练|infra|工程|cuda|gpu/i,
        answer: "专业工程课按知识库、推理、平台和训练分方向。建议先查课程的先修和设备要求，再体验公开样课。",
        links: [{ label: "筛选工程课程", href: "/courses?track=professional#course-directory" }, { label: "看六层工程地图", href: "/curriculum" }], topic: "course",
    },
    {
        keywords: /试学|样课|选课|零基础|入门|工作流|推荐|学什么|怎么学|学习路线/i,
        answer: "零基础可以从 WorkBuddy 办公入门开始。有明确岗位任务时，可以按岗位挑应用课，先看样课和作品要求。",
        links: [{ label: "免费办公入门", href: "/workbuddy" }, { label: "按任务查找课程", href: "/courses#course-directory" }], topic: "course",
    },
];

export const supportPrompts = ["零基础怎么选课", "试做会议纪要", "怎么报名", "团队培训", "收不到验证码", "付款后怎么下载", "如何申请退款"];

function normalizeQuestion(value: string) {
    return value.normalize("NFKC").toLowerCase().replace(/[\s?!？。！]+/g, "");
}

const standardAnswers = new Map(knowledge.answers.flatMap((record) =>
    [record.question, ...record.aliases].map((question) => [normalizeQuestion(question), record] as const),
));

export type SupportAnswer = Pick<Reply, "answer" | "links" | "topic">;

export function standardSupportAnswer(question: string): SupportAnswer | undefined {
    const standard = standardAnswers.get(normalizeQuestion(question));
    if (standard && Object.hasOwn(supportTopics, standard.topic)) {
        return { answer: standard.answer, links: standard.links, topic: standard.topic as SupportTopic };
    }
}

export function answerSupport(question: string): SupportAnswer {
    const standard = standardSupportAnswer(question);
    if (standard) return standard;
    return replies.find(({ keywords }) => keywords.test(question)) ?? {
        answer: "这条问题需要再确认。可以换个关键词，比如班期、知识库、验证码或退款，也可以提交工单让运营跟进。",
        links: [],
        topic: "other" as const,
    };
}

