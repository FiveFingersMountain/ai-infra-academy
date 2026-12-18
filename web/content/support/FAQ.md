# HoBel 数字客服标准问答

共 88 条问答，覆盖 24 个课程目录入口。答复由站内课程配置和已整理的客服知识生成。

课程内容、先修、公开样课和作品要求以当前课程页为依据。班期、席位、实付价、开票、退款资格、到账及账号权限需要核实具体班期或订单。

## 站内内容盘点

| 访客任务 | 站内依据 | 标准答复覆盖 |
| --- | --- | --- |
| 了解学院并选起点 | 首页、课程目录、专业工程地图、讲师页 | 按目标、已有基础和预期成果推荐起点 |
| 免费体验和岗位练习 | WorkBuddy、会议与周报练习、五门应用课 | 直接提供公开入口、课例和作品要求 |
| 学工程或跑实验 | RAG、推理、平台、训练课程及实战环境指南 | 列明先修、课程方向、环境入口和使用条件 |
| 参加训战营 | 五门训战营、班期咨询与购买说明 | 解释课程主题和报名流程，由运营确认实际班期 |
| 组织团队培训 | 团队试点、计划模板、验收表和成果示例 | 回答试点流程与交付物，引导需求登记 |
| 登录、付款、下载与售后 | 学习中心、订单确认、资料包说明和人工工单 | 提供自查步骤，按具体订单核实权益与退款 |

需要运营核实的三处口径

- 训战营页面展示培训方案和价格示例，已确认班期、城市、席位和实付价仍应查对应班期与订单。
- 部分训战营页展示开课前 48 小时的退款表述。客服按实际订单确认开课时间、适用条款和退款进度。
- 沙箱指南描述通用使用方式。GPU 卡型、额度、环境可用性和加购金额按课程配置与账户核对。

## 选课与入门

### HoBel AI Academy 主要教什么？

HoBel 从 AI 办公入门、岗位项目和专业 AI 工程三个层级组织课程。你可以先做与工作相关的样课，再按已有基础、目标成果和学习形式选课。

- 常见问法　你们是做什么的／学院主要教什么
- 页面入口　学院首页 `/`、课程目录 `/courses#course-directory`
- 站内依据　[app/page.tsx](../../app/page.tsx)、[lib/learning-paths.ts](../../lib/learning-paths.ts)

### 你们一共有多少课程？

目前共 19 门课程、5 个训战营和 1 份图解手册资料：1 门免费入门（WorkBuddy 办公入门）、5 门应用课（数据分析、自动化、PPT、写作、智能体）、13 门专业方向课（AI Infra 工程、推理与训练系统、进阶方向及企业培训等）。5 个训战营覆盖办公、内容、数据、代码和个人品牌，具体班期与费用以课程页和确认的班期为准。

- 常见问法　总共有几门课？／你们有几门课？／课程一共有多少门？／一共多少门课／学院有多少课程
- 页面入口　课程目录 `/courses#course-directory`、学习路线 `/curriculum`
- 站内依据　[content/academy.json](../../content/academy.json)、[content/beginner-camps.json](../../content/beginner-camps.json)、[content/course-names.json](../../content/course-names.json)

### 专业课怎么收费？

专业方向课按课程单独定价：入门与地图类 ¥99 起，应用与基础课约 ¥690–¥1980，进阶专业方向课约 ¥2980–¥6980；高阶训练与企业定制需咨询确认。价格以课程页和确认的方案为参考，实际费用以结算为准。

- 常见问法　专业方向课多少钱？／课程价格是多少？／学费多少？／每门课多少钱／哪个课程最便宜／最便宜的课程／哪个课最便宜／学费最便宜的是哪个／价格最便宜的课／最划算的课程／哪个课程最划算
- 页面入口　课程目录 `/courses#course-directory`、购买与服务说明 `/purchase-guide`
- 站内依据　[content/academy.json](../../content/academy.json)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

### 数据分析、自动化这些应用课都有哪些？

WorkBuddy 应用系列共 5 门：数据分析实战、自动化流程、汇报 PPT 进阶、公文写作、智能体搭建，均围绕真实办公任务练习，学完能产出一份可用的办公成果。

- 常见问法　应用课有哪些？／WorkBuddy 应用课学什么／数据分析和自动化课
- 页面入口　课程目录 `/courses#course-directory`、WorkBuddy 入门 `/workbuddy`
- 站内依据　[content/wb-analytics.json](../../content/wb-analytics.json)、[content/wb-automation.json](../../content/wb-automation.json)、[content/wb-ppt.json](../../content/wb-ppt.json)、[content/wb-writing.json](../../content/wb-writing.json)、[content/wb-agents.json](../../content/wb-agents.json)

### 零基础应该按什么顺序学？

建议顺序：先 WorkBuddy 办公入门熟悉 AI 办事，再按工作场景选 1–2 门应用课（数据分析、自动化、PPT、写作、智能体），需要体系化提升时再进训战营或专业方向课。完整路线见「学习路线」和课程目录。

- 常见问法　先学哪门？／学习顺序怎么安排？／从哪开始学
- 页面入口　学习路线 `/curriculum`、课程目录 `/courses#course-directory`
- 站内依据　[app/curriculum/page.tsx](../../app/curriculum/page.tsx)、[lib/learning-paths.ts](../../lib/learning-paths.ts)

### 有哪些课程是免费的？

WorkBuddy 办公入门免费学习，AI Infra 岗位地图（u1）为免费课；学院首页与课程目录可免费试看部分课节。训战营与专业方向课需按课程开通后学习。

- 常见问法　免费课有哪些？／不花钱能学什么？／有没有免费课程／有没有免费课／哪个课不要钱／哪些课程不要钱／免费学什么
- 页面入口　WorkBuddy 入门 `/workbuddy`、学习路线 `/curriculum`
- 站内依据　[content/academy.json](../../content/academy.json)、[content/beginner-camps.json](../../content/beginner-camps.json)

### AI Infra 图解手册多少钱？包含什么？

图解手册为 3 份共 277 页的 AI Infra 图文资料，价格 ¥99；购买后在「我的学习」或手册学习页查看下载。内容覆盖专业与方向地图、工程判断和阅读路径，适合入门定位与查阅。

- 常见问法　图解手册多少钱？／图解手册包含什么／资料包怎么买
- 页面入口　手册学习页 `/fieldguide#inside`、购买与服务说明 `/purchase-guide`
- 站内依据　[content/fieldguide.json](../../content/fieldguide.json)、[app/components/fieldguide-page.tsx](../../app/components/fieldguide-page.tsx)

### 入门、应用和专业三级怎么选？

如果需要先学会用 AI 做文档、表格和汇报，从入门开始。已有使用经验、想完成一个岗位作品，可选应用项目。要做知识库、模型推理或算力系统，可按工程先修进入专业课。已有相关基础时，可以直接选择对应层级。

- 常见问法　我应该先选哪门课／三级课程有什么区别／怎么选课程
- 页面入口　课程目录 `/courses#course-directory`、专业工程地图 `/curriculum`
- 站内依据　[lib/course-directory.ts](../../lib/course-directory.ts)、[app/courses/page.tsx](../../app/courses/page.tsx)

### 零基础怎么选课？

可以先学免费的 WorkBuddy 办公入门。用浏览器就能从一个真实的办公任务开始，先把要求说清，再核对 AI 输出。完成第一个跟练后，可以按自己最常做的文档、报表或汇报任务选下一门课。

- 常见问法　不会编程能学吗／零基础学AI／小白从哪开始／没基础能跟上吗／没基础能学会吗／零基础能跟上
- 页面入口　免费办公入门 `/workbuddy`、练习第一项 AI 任务 `/guided-practice/first-ai-task`
- 站内依据　[lib/course-directory.ts](../../lib/course-directory.ts)、[lib/learning-paths.ts](../../lib/learning-paths.ts)

### 会 Python，但没部署过服务，先学哪门？

建议先看「AI 工程入门」，从代码、实验、部署到项目验收补齐工程基础。页面列出了先修和公开样课，你可以先试读，再判断能否独立跟上。

- 常见问法　会Python怎么选课／初学部署学哪门
- 页面入口　工程入门 `/courses/u2-foundation-camp`、读免费样课 `/preview/u2-foundation-camp/revised-u2-overview`
- 站内依据　[lib/academy.ts](../../lib/academy.ts)、[content/academy.json](../../content/academy.json)、[content/course-names.json](../../content/course-names.json)

### 高中生或准大学生可以先看什么？

先看「AI 方向怎么选」了解 AI 方向。想实际动手做一个入门作品，可以再看「动手做第一个 AI 项目」及其样课。课程页面提供先修和预期成果。

- 常见问法　高中生适合哪门课／大一前怎么学AI／大学先修怎么选
- 页面入口　方向地图 `/courses/g1-major-map`、大学先修课 `/courses/g2-prep-camp`
- 站内依据　[lib/academy.ts](../../lib/academy.ts)、[content/academy.json](../../content/academy.json)、[content/course-names.json](../../content/course-names.json)

### 课程的天数和阅读时长怎么理解？

课程页的天数、周数或学时用于安排学习。阅读估时对应图文内容，做实验、写作品和复盘需要另外留时间。选课时可以先试做一节，根据自己的实际用时安排。

- 常见问法　课程学时怎么算／图文阅读时长／每周要学多久
- 页面入口　购买与服务说明 `/purchase-guide`、课程目录 `/courses#course-directory`
- 站内依据　[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)、[lib/academy.ts](../../lib/academy.ts)

### 谁来讲课？能拿到官方认证吗？

可先查看讲师团队和已公开的教学案例。具体班期由谁授课或评审，以班期说明为准。课程属于非学历教育，结业材料不属于职业资格认证。教学目标是积累可复查的作品与工程记录。

- 常见问法　具体讲师是谁／讲师是谁／讲师背景／讲师都是什么背景／授课老师背景／华为官方认证吗／有职业资格证书吗／能包就业吗
- 页面入口　讲师团队 `/instructors`、关于学院 `/about`、购买与服务说明 `/purchase-guide`
- 转人工　指定讲师、班期评审、认证或就业承诺的请求由运营核实。
- 站内依据　[app/instructors/page.tsx](../../app/instructors/page.tsx)、[app/about/page.tsx](../../app/about/page.tsx)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

### 你们是什么公司？

HoBel AI Academy 是宏贝智创科技有限公司旗下的 AI 工程教育品牌，面向希望构建、优化和运行 AI 系统的开发者，提供从 AI 办公入门到专业 AI 工程的课程与训战营。

- 常见问法　公司全称是什么／宏贝智创是什么公司／你们是谁办的
- 页面入口　关于学院 `/about`、学院首页 `/`
- 站内依据　[app/about/page.tsx](../../app/about/page.tsx)

### 你们和华为是什么关系？

团队具备华为昇腾生态使能经验，包含多名退休资深工程师与架构师；但团队经历不等同于华为官方授权、认证或合作关系，课程不以未经授权的官方合作、名校认证或客户案例作背书。

- 常见问法　是华为的培训机构吗／有没有华为官方认证／团队是华为授权的吗
- 页面入口　关于学院 `/about`、讲师团队 `/instructors`
- 站内依据　[app/about/page.tsx](../../app/about/page.tsx)、[content/instructor.json](../../content/instructor.json)

### 讲师为什么是匿名的？

主讲导师为华为退休资深专家，长期从事昇腾项目系统适配、性能分析与工程交付；页面为匿名介绍，姓名、照片与可公开项目由本人确认后补充。

- 常见问法　能介绍下主讲导师吗／导师怎么不带名字／为什么没有讲师照片
- 页面入口　讲师团队 `/instructors`、关于学院 `/about`
- 站内依据　[app/instructors/page.tsx](../../app/instructors/page.tsx)、[content/instructor.json](../../content/instructor.json)

### 课程里的案例是真实项目吗？

课程题材来自一线项目经验，再按学习目标进行脱敏、拆解和环境适配；昇腾项目的性能、兼容性与上线结论需在具体目标环境重新验收，相同接口不代表不同平台无需重新验收。

- 常见问法　案例是不是脱敏的／性能数据是真的吗／案例来源可靠吗
- 页面入口　关于学院 `/about`、专业工程地图 `/curriculum`
- 站内依据　[app/about/page.tsx](../../app/about/page.tsx)、[app/components/project-origin.tsx](../../app/components/project-origin.tsx)

### 为什么你们不承诺包就业或发证书？

课程属于非学历教育，结业材料不属于职业资格认证；不承诺就业、薪资、面试结果或固定性能提升，效果取决于基础、投入与实际环境，学习成果以公开验收标准衡量。

- 常见问法　学完有结业证吗／为什么不保证就业／结业材料算学历吗
- 页面入口　购买与服务说明 `/purchase-guide`、关于学院 `/about`
- 站内依据　[app/about/page.tsx](../../app/about/page.tsx)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

### 你们和其他 AI 课程机构有什么不同？

训战营以「提示词模板+验证清单+常见错误库」三件套交付可直接复用的工作资产而非笔记；工程课以公开验收标准和可复查的真实作品为评价方式；首页分 AI 办公与 AI 工程两条主线，覆盖零基础到工程师。

- 常见问法　你们有什么特色／为什么要选你们／和别的AI课比优势在哪
- 页面入口　学院首页 `/`、WorkBuddy 办公实战营 `/workbuddy-camp`
- 站内依据　[app/page.tsx](../../app/page.tsx)、[app/workbuddy-camp/page.tsx](../../app/workbuddy-camp/page.tsx)

### 你们的教学方法或课程设计原理是什么？

四步学习周期：目标与地图→核心工作流→实验与专题→验收与复盘；参考目标与评估对齐、Bloom 认知目标分类、提取练习、Udacity 项目式评审等公开来源；能力四级分层 L0 基础 / L1 系统 / L2 方向 / L3 交付。

- 常见问法　课程是怎么设计的／教学有什么方法论／四步学习周期是什么
- 页面入口　教学方法 `/methodology`、关于学院 `/about`
- 站内依据　[app/methodology/page.tsx](../../app/methodology/page.tsx)

### 练习是跟老师做还是自己做？

教学分三阶段、提示程度递减：跟着做（完整算例）→补一段（给约束与部分线索）→独立做（只给业务目标与验收条件）；每个阶段都有自检标准，正式考核依赖真实项目。

- 常见问法　上课是带做还是独立做／练习怎么递进／跟练和独立做的区别
- 页面入口　教学方法 `/methodology`、公开样课 `/courses#samples`
- 站内依据　[app/methodology/page.tsx](../../app/methodology/page.tsx)

### 为什么强调要在环境里验证结论？

同一个想法放进环境才知道是否成立——模型、依赖、设备和负载变化都会改变结果；实践路径为浏览器先体验→CPU 先跑通方法→目标设备（GPU/昇腾）再验收，实验保留原始记录。

- 常见问法　为什么要动手做实验／CPU沙箱和GPU怎么配合／课程都要实操吗
- 页面入口　购买与服务说明 `/purchase-guide`、实战环境指南 `/workspaces/guide`
- 站内依据　[app/components/project-origin.tsx](../../app/components/project-origin.tsx)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

### 课程是视频课吗？

站内课程为图文讲义+实验步骤+自检题+项目验收标准；阅读估时是图文阅读时间，不是录播视频时长；直播、小班、作业批改、讲师答疑仅在对应班期明确列出时提供。

- 常见问法　上课是什么形式／有直播或视频吗／图文课怎么上
- 页面入口　购买与服务说明 `/purchase-guide`、公开样课 `/courses#samples`
- 站内依据　[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

### 免费能力测评是什么？

10 分钟 AI 工程能力测评：12 道题，免费、无需注册，答完立刻看到能力画像和补课建议；四维：工程底座、AI 通识、方向认知、项目与表达；报告给出缺口 Top3、对应课程或周次与免费试听入口。

- 常见问法　测评要钱吗／测评要注册吗／10分钟测评测什么
- 页面入口　免费能力测评 `/assessment`、公开样课 `/courses#samples`
- 站内依据　[app/assessment/page.tsx](../../app/assessment/page.tsx)

### 首页的 3 分钟自测和完整测评有什么区别？

首页是 3 分钟快速自测（6 题覆盖六层），先在心里说清依据再选答案；答错自动进入复习队列按 1/3/7/14 天回看；自测只用于选择学习起点，不替代项目与实验的能力验收。

- 常见问法　自测和测评哪个准／答错的题会怎样／首页自测是什么
- 页面入口　免费能力测评 `/assessment`、学习路线 `/curriculum`
- 站内依据　[app/components/quick-diagnosis.tsx](../../app/components/quick-diagnosis.tsx)、[app/assessment/page.tsx](../../app/assessment/page.tsx)

### 有新手学习指南吗？

学习指南有 3 篇：Agent（从模型调用到任务执行）、RAG（先建评测集再调检索）、AI Infra（让服务可观察），每篇给出实践方向与做法，并对应实战课程入口。

- 常见问法　新手先看什么文章／Agent怎么入门／RAG怎么入门／有学习指南吗／有哪些学习指南文章／新手学习指南／从哪篇文章开始读／有博客文章可以看吗
- 页面入口　学习指南 `/blog`、课程目录 `/courses`
- 站内依据　[app/blog/page.tsx](../../app/blog/page.tsx)

## 免费样课与岗位项目

### 可以免费试学哪些内容？

可以先做公开的第一项 AI 任务、会议行动清单或销售周报，也可以从课程目录进入标有公开样课的课节。公开样课可以直接浏览，正式课程和随课服务按对应课程与订单开通。

- 常见问法　有哪些免费样课／需要注册才能试学吗／先试学再买
- 页面入口　免费实战练习 `/practice`、公开样课 `/courses#samples`
- 站内依据　[lib/learning-paths.ts](../../lib/learning-paths.ts)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)、[app/courses/page.tsx](../../app/courses/page.tsx)

### 怎么试做会议纪要？

先做会议行动清单样课。你会用会议原话核对任务、负责人和截止时间，把缺少依据的项目标为待确认。首页核验练习完成后还可以下载示例清单。

- 常见问法　试做会议纪要／会议行动清单怎么做／会议纪要课例
- 页面入口　练习会议行动清单 `/guided-practice/meeting-actions`、首页核验与下载 `/#try-a-task`
- 站内依据　[lib/learning-paths.ts](../../lib/learning-paths.ts)、[app/components/meeting-work-sample.tsx](../../app/components/meeting-work-sample.tsx)

### 怎么试做销售周报？

可以做销售周报样课，用订单明细核对销售金额和统计口径。完成后继续做数据决策营的质量验证课例，练习抽样复算、核查逻辑和标记异常。

- 常见问法　想学做销售周报／销售周报练习／核对表格和销售金额
- 页面入口　练习销售周报 `/guided-practice/weekly-sales-report`、数据质量验证课例 `/data-decision-camp/lessons/data-quality`
- 站内依据　[lib/learning-paths.ts](../../lib/learning-paths.ts)、[app/data-decision-camp/page.tsx](../../app/data-decision-camp/page.tsx)

### 想做数据分析和报表，选哪门应用课？

可以看「数据分析实战」。作品要求是门店月度经营诊断，先从公开的第一章入手，再到课程页核对项目验收要求。

- 常见问法　岗位数据分析课程／数据报表应用课
- 页面入口　看应用课 `/workbuddy-analytics`、试读第一章 `/workbuddy-analytics/lessons/an-overview`
- 站内依据　[lib/intermediate-courses.ts](../../lib/intermediate-courses.ts)、[content/wb-analytics.json](../../content/wb-analytics.json)

### 想把重复工作自动化，选哪门应用课？

可以看「自动化工作流」。作品要求是周报草稿生成与人工签发，先从公开的第一章入手，再到课程页核对项目验收要求。

- 常见问法　工作流程自动化课程／文件批处理应用课
- 页面入口　看应用课 `/workbuddy-automation`、试读第一章 `/workbuddy-automation/lessons/au-overview`
- 站内依据　[lib/intermediate-courses.ts](../../lib/intermediate-courses.ts)、[content/wb-automation.json](../../content/wb-automation.json)

### 想用 AI 做汇报 PPT，选哪门应用课？

可以看「汇报 PPT 高手」。作品要求是试点扩围决策汇报，先从公开的第一章入手，再到课程页核对项目验收要求。

- 常见问法　想学AI做PPT／汇报演示应用课
- 页面入口　看应用课 `/workbuddy-ppt`、试读第一章 `/workbuddy-ppt/lessons/pt-overview`
- 站内依据　[lib/intermediate-courses.ts](../../lib/intermediate-courses.ts)、[content/wb-ppt.json](../../content/wb-ppt.json)

### 想写正式邮件和商务文档，选哪门应用课？

可以看「商务写作进阶」。作品要求是服务试点提案与沟通稿，先从公开的第一章入手，再到课程页核对项目验收要求。

- 常见问法　AI写商务邮件／职场文档写作课
- 页面入口　看应用课 `/workbuddy-writing`、试读第一章 `/workbuddy-writing/lessons/wr-overview`
- 站内依据　[lib/intermediate-courses.ts](../../lib/intermediate-courses.ts)、[content/wb-writing.json](../../content/wb-writing.json)

### 想做岗位智能体，选哪门应用课？

可以看「智能体搭建」。作品要求是带出处的办公制度问答助手，先从公开的第一章入手，再到课程页核对项目验收要求。

- 常见问法　做岗位智能体／Agent工作流应用课
- 页面入口　看应用课 `/workbuddy-agents`、试读第一章 `/workbuddy-agents/lessons/ag-overview`
- 站内依据　[lib/intermediate-courses.ts](../../lib/intermediate-courses.ts)、[content/wb-agents.json](../../content/wb-agents.json)

### 应用课毕业项目怎么算通过？

应用课毕业项目五项各 4 分、16/20 分通过；其中质量核验、风险与移交各至少 2 分；发现关键事实错误、越权或未授权发布时修正后重新验收。

- 常见问法　应用课作业及格线／毕业项目多少分过／应用课怎么验收
- 页面入口　公开样课 `/courses#samples`、作品验收标准 `/projects`
- 站内依据　[app/components/intermediate-course-page.tsx](../../app/components/intermediate-course-page.tsx)、[app/projects/page.tsx](../../app/projects/page.tsx)

### WorkBuddy 免费课要学多久？

WorkBuddy 免费入门共 12 章加附录，按每天 1–2 章、约 1.5–2 小时可读完；第 10 章用复盘清单+5 题自测收尾；应用课按各课标注的天数与章节安排。

- 常见问法　免费课每天学多久／WorkBuddy 学几天／入门课多长时间
- 页面入口　WorkBuddy 入门 `/workbuddy`、免费实战练习 `/practice`
- 站内依据　[app/workbuddy/page.tsx](../../app/workbuddy/page.tsx)、[content/wb-analytics.json](../../content/wb-analytics.json)

### 有哪些免费资料可以下载？

可下载三级课程地图、训战营宣传海报、应用项目海报、专业工程路线图（课程资料页）、各训战营实战工具包 zip、团队试点计划与验收表，以及工程实验起始包（含实验清单、报告结构、Runbook 和 3 个 CPU 可运行示例）。

- 常见问法　海报和地图在哪下载／实战工具包在哪／有实验起始包吗
- 页面入口　课程资料 `/course-materials`、团队试点资料 `/teams#team-materials`
- 站内依据　[app/course-materials/page.tsx](../../app/course-materials/page.tsx)、[app/projects/page.tsx](../../app/projects/page.tsx)

## 专业工程与实训

### 想做企业知识库问答，有什么课？

可以从「RAG 知识库实战」开始。先核对课程先修，再看公开样课和代码，了解如何搭建检索与问答、记录来源并评价结果。要用企业生产环境或自有数据时，可以先咨询团队试点。

- 常见问法　想学RAG／企业知识库课程／用文档做问答
- 页面入口　RAG 知识库课程 `/courses/rag-production`、试读知识库样课 `/preview/rag-production/revised-rag-overview`、团队培训 `/teams`
- 站内依据　[content/academy.json](../../content/academy.json)、[lib/academy.ts](../../lib/academy.ts)、[app/teams/page.tsx](../../app/teams/page.tsx)

### 大模型推理加速和服务上线怎么选？

遇到单模型服务速度、吞吐和容量问题，先看「大模型推理加速」。已有部署经验，想做多副本、路由、监控和可靠性，可看「大模型服务上线」。进入课程前核对先修与实验环境。

- 常见问法　推理加速和推理上线区别／vLLM部署好了下一步学什么／推理方向推荐
- 页面入口　推理加速 `/courses/p1-inference-specialty`、服务上线 `/courses/p2-inference-system`
- 站内依据　[content/academy.json](../../content/academy.json)、[lib/curriculum.ts](../../lib/curriculum.ts)

### 想学 GPU 算力调度或昇腾适配，选哪门？

可以看「GPU 与昇腾实战」。课程先修为Linux + Docker + Kubernetes 基础。先看平台部署和异构适配内容，再按设备、运行时、资源和验收要求检查自己的环境。

- 常见问法　想学GPU平台／Kubernetes GPU调度／昇腾适配课
- 页面入口　GPU 与昇腾课程 `/courses/p3-platform-system`、专业工程地图 `/curriculum`
- 站内依据　[content/academy.json](../../content/academy.json)、[lib/curriculum.ts](../../lib/curriculum.ts)、[app/about/page.tsx](../../app/about/page.tsx)

### 想学分布式训练或 RL Infra，能直接选吗？

「大模型训练实战」需要 PyTorch 训练和多卡基础，并有技术评估。建议先看训练样课和项目要求，再提交已有训练经验、能投入的时间以及设备环境供运营核对。

- 常见问法　分布式训练先修／RL Infra 技术评估／训练实战有没有门槛
- 页面入口　训练课程与先修 `/courses/p4-training-rl-infra`、咨询先修 `/support?topic=course&course=p4-training-rl-infra#request`
- 转人工　评估是否符合先修、实际班期或用卡计划时转人工。
- 站内依据　[content/academy.json](../../content/academy.json)、[lib/curriculum.ts](../../lib/curriculum.ts)

### 模型基础、PyTorch 基础或 Agent 系统课能报名吗？

这些独立课程可以先看规划页上的目标、先修和现有学习建议。若计划近期开始学习，可先从课程目录筛选已经开放的相关内容，具体上架时间以课程页更新为准。

- 常见问法　模型基础课何时上线／Agent系统课能报名吗／PyTorch基础独立课上线了吗
- 页面入口　专业工程地图 `/curriculum`、模型基础规划 `/courses/model-foundations`、PyTorch 基础规划 `/courses/pytorch-training-basics`、Agent 系统规划 `/courses/agent-systems`
- 转人工　询问具体上线时间或候补安排时转人工。
- 站内依据　[lib/curriculum.ts](../../lib/curriculum.ts)、[app/courses/[slug]/page.tsx](../../app/courses/[slug]/page.tsx)

### 没 GPU 能学吗？CPU 和 GPU 沙箱怎么选？

可先阅读样课、做方案推演和 CPU 示例。课程页标有免费 CPU 沙箱时可按该课说明使用。需要 GPU 的实验，请在对应课程「实战环境」区块核对卡型、额度和使用条件，按实验任务选环境。

- 常见问法　需要自己购买GPU吗／没有显卡能学吗／CPU沙箱免费吗
- 页面入口　购买与服务说明 `/purchase-guide`、实战环境指南 `/workspaces/guide`、我的实战环境 `/workspaces`
- 转人工　设备兼容性、可用卡型、预约和额度以具体课程及账号为准。
- 站内依据　[lib/academy.ts](../../lib/academy.ts)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)、[app/workspaces/guide/page.tsx](../../app/workspaces/guide/page.tsx)

### 实战环境怎么启动？

登录后进入「我的实战环境」，按课程选择启动。环境就绪后点击「打开环境」，在浏览器版 VS Code 中按讲义运行预置代码。需要随课额度的环境会按对应权限开通。

- 常见问法　怎么开实验环境／打开云上VS Code／实验代码在哪里
- 页面入口　我的实战环境 `/workspaces`、实战环境指南 `/workspaces/guide`
- 站内依据　[app/workspaces/guide/page.tsx](../../app/workspaces/guide/page.tsx)、[app/workspaces/page.tsx](../../app/workspaces/page.tsx)

### 实战环境排队、停了或打不开怎么办？

请先在「我的实战环境」检查状态、剩余额度和错误提示。排队时等待系统补位，已挂起时按页面提示恢复。重置会恢复课程预置状态，请先下载自己的作品。仍打不开或需要补额度时，可以提交课程、状态和错误摘要供人工核查。

- 常见问法　GPU排队怎么办／实验环境打不开／GPU额度用完了
- 页面入口　查看环境状态 `/workspaces`、实战环境指南 `/workspaces/guide`、人工工单 `/support#request`
- 转人工　涉及额度、扣费、实例数据或错误持续时转人工核实。
- 站内依据　[app/workspaces/guide/page.tsx](../../app/workspaces/guide/page.tsx)、[app/workspaces/page.tsx](../../app/workspaces/page.tsx)

### 工程课的项目怎样算通过？

先查对应课的作品要求。工程项目通常要保留输入、代码版本、复现步骤、测试数据和方案取舍。可以对照公开验收标准自检，课程总成绩或人工评审按对应课程和班期安排。

- 常见问法　项目验收标准／怎么证明我学会了／可以做作品集吗
- 页面入口　作品验收标准 `/projects`、课程目录 `/courses#course-directory`
- 站内依据　[app/projects/page.tsx](../../app/projects/page.tsx)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

### 六层 AI 工程地图是什么？

六层：底层硬件→算子→推理框架→训练框架→Agent 平台→应用；每层列有对应技术与课程，可分层按需学习；训练与推理是两条相关路径，入门有三种起点（零基础、会写代码、准备工程实践）。

- 常见问法　学习路线图是什么／工程课怎么分层／六层是哪六层
- 页面入口　学习路线 `/curriculum`、课程目录 `/courses`
- 站内依据　[app/curriculum/page.tsx](../../app/curriculum/page.tsx)、[lib/architecture.ts](../../lib/architecture.ts)

### 工程项目按什么标准验收？

通用 rubric 五维各 20%：可复现、有基线、有数据、有取舍、有表达；实验没有提升也可形成有效结论，关键是证据与推理正确；作业、项目、答辩的总成绩权重按对应课程考核规则。

- 常见问法　项目怎么打分／什么算合格的作品／实验没提升会不过吗
- 页面入口　作品验收标准 `/projects`、购买与服务说明 `/purchase-guide`
- 站内依据　[app/projects/page.tsx](../../app/projects/page.tsx)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

### 专业方向课一般要学多久？

建议路径示例：大学先修营约 4 周、AI 工程底座约 8 周、AI Infra 作品集实战营约 12 周；RAG 课为 4 周建议路径、13 节图文加 5 份配套代码；周数为建议学习安排，阅读估时不是录播时长。

- 常见问法　工程课周期多长／大学先修课学几周／作品集营要学多久
- 页面入口　免费能力测评 `/assessment`、专业工程地图 `/curriculum`
- 站内依据　[app/assessment/page.tsx](../../app/assessment/page.tsx)、[content/academy.json](../../content/academy.json)

### 实战环境会被回收吗？我的数据会丢吗？

闲置 15 分钟自动挂起、停止计费；每日 07:00 强制回收过夜环境（数据卷按镜像说明保留）；重置会恢复课程预置状态并覆盖环境内改动，自己的新文件请先复制到 /home/coder/workspace 之外或及时下载；教学沙箱不能用于生产部署。

- 常见问法　环境每天会被回收吗／挂起后数据还在吗／重置会丢我写的文件吗
- 页面入口　实战环境指南 `/workspaces/guide`、我的实战环境 `/workspaces`
- 站内依据　[app/workspaces/guide/page.tsx](../../app/workspaces/guide/page.tsx)

### 独立工程实训是什么？

课程地图下提供 4 个独立工程实训：模型与数据基础、PyTorch 单机训练基础、CUDA 与 Triton 算子编写、Agent 平台与状态恢复；每个实验含先修与环境、原理、步骤（含命令）、验收要求与实验文件下载，可在 CPU 环境完成。

- 常见问法　工程实验室是什么／能单独做实验吗／有实验代码可以下载吗
- 页面入口　专业工程地图 `/curriculum`、课程目录 `/courses`
- 站内依据　[lib/engineering-labs.ts](../../lib/engineering-labs.ts)

## 训战营与班期

### 训战营都有哪些？

共 5 个训战营：WorkBuddy 办公实战营、AI 内容创作训战营、AI 数据决策训战营、AI 代码入门训战营、AI 个人品牌训战营。每个围绕一个可交付成果，3 天全实战集训，具体班期与费用以当期咨询为准。

- 常见问法　有哪几个训战营？／训战营有哪些方向？／5 个训战营都是什么
- 页面入口　入门与训战营 `/courses#beginner`、班期咨询 `/support?topic=enrollment#request`
- 站内依据　[content/beginner-camps.json](../../content/beginner-camps.json)

### 训战营和普通课程有什么区别？

训战营是班期制的 3 天全实战集训，围绕一个真实任务带练出作品；普通课程是自由节奏的图文与实验学习。想短期集中产出成果选训战营，想系统学习选专业方向课。

- 常见问法　训战营和课不一样吗？／为什么要上训战营
- 页面入口　入门与训战营 `/courses#beginner`、课程目录 `/courses#course-directory`
- 站内依据　[content/beginner-camps.json](../../content/beginner-camps.json)

### 训战营一期学多久？

训战营以 3 天全实战集训为主，配合课后练习与答疑；实际排期、每天时长与线上/线下形式以当期班期咨询确认的为准。

- 常见问法　训战营几天？／训战营要学多久／一个营多长时间
- 页面入口　入门与训战营 `/courses#beginner`、班期咨询 `/support?topic=enrollment#request`
- 站内依据　[content/beginner-camps.json](../../content/beginner-camps.json)

### 开课后还能转让名额吗？

训战营开课前 48 小时可全额退款；开课后是否可改期或转让名额，按当期班期和订单协议处理，需提交工单由运营核对。

- 常见问法　能改期吗？／名额可以转给别人吗
- 页面入口　退款与售后工单 `/support?topic=refund#request`、购买与服务说明 `/purchase-guide`
- 转人工　改期与转让涉及具体订单，转人工确认班期与协议。
- 站内依据　[app/content-creator-camp/page.tsx](../../app/content-creator-camp/page.tsx)、[app/code-starter-camp/page.tsx](../../app/code-starter-camp/page.tsx)

### WorkBuddy 办公实战营学什么？

这门训战营面向希望完成实际任务的学习者。开始前建议具备的条件是「会复制粘贴文字即可，无需编程基础。」课程成果包括周报、会议行动清单与可复用的办公流程。可以先体验公开课例，再确认个人或团队班期。

- 常见问法　WorkBuddy实战营适合谁／办公训战营学什么
- 页面入口　课程详情 `/workbuddy-camp`、公开课例 `/guided-practice/meeting-actions`
- 转人工　询问实际班期、费用、场地和席位时，转相应课程的报名咨询。
- 站内依据　[content/beginner-camps.json](../../content/beginner-camps.json)、[app/workbuddy-camp/page.tsx](../../app/workbuddy-camp/page.tsx)

### AI 内容创作训战营学什么？

这门训战营面向希望完成实际任务的学习者。开始前建议具备的条件是「无需 AI 或剪辑经验，带一个希望创作的主题即可。」课程成果包括选题库、文案、短视频脚本和内容发布流程。可以先体验公开课例，再确认个人或团队班期。

- 常见问法　内容创作训练营适合谁／短视频内容创作班
- 页面入口　课程详情 `/content-creator-camp`、公开课例 `/content-creator-camp#samples`
- 转人工　询问实际班期、费用、场地和席位时，转相应课程的报名咨询。
- 站内依据　[content/beginner-camps.json](../../content/beginner-camps.json)、[app/content-creator-camp/page.tsx](../../app/content-creator-camp/page.tsx)

### AI 数据决策训战营学什么？

这门训战营面向希望完成实际任务的学习者。开始前建议具备的条件是「能读懂简单表格即可，无需编程基础。」课程成果包括口径清楚、结果可复核的数据分析与决策汇报。可以先体验公开课例，再确认个人或团队班期。

- 常见问法　数据决策营适合谁／不懂编程学数据决策
- 页面入口　课程详情 `/data-decision-camp`、公开课例 `/data-decision-camp#samples`
- 转人工　询问实际班期、费用、场地和席位时，转相应课程的报名咨询。
- 站内依据　[content/beginner-camps.json](../../content/beginner-camps.json)、[app/data-decision-camp/page.tsx](../../app/data-decision-camp/page.tsx)

### AI 编程入门训战营学什么？

这门训战营面向希望完成实际任务的学习者。开始前建议具备的条件是「会使用电脑和浏览器即可，无需编程基础。」课程成果包括个人网站、自动化脚本与一个可运行的小工具。可以先体验公开课例，再确认个人或团队班期。

- 常见问法　零基础编程训战营／AI编程班适合谁
- 页面入口　课程详情 `/code-starter-camp`、公开课例 `/code-starter-camp#samples`
- 转人工　询问实际班期、费用、场地和席位时，转相应课程的报名咨询。
- 站内依据　[content/beginner-camps.json](../../content/beginner-camps.json)、[app/code-starter-camp/page.tsx](../../app/code-starter-camp/page.tsx)

### AI 个人品牌训战营学什么？

这门训战营面向希望完成实际任务的学习者。开始前建议具备的条件是「准备一个想长期经营的专业方向或业务场景。」课程成果包括个人定位、内容矩阵与一套可复查的运营方案。可以先体验公开课例，再确认个人或团队班期。

- 常见问法　个人品牌训练营适合谁／做IP和内容矩阵有哪些课
- 页面入口　课程详情 `/personal-brand-camp`、公开课例 `/personal-brand-camp#samples`
- 转人工　询问实际班期、费用、场地和席位时，转相应课程的报名咨询。
- 站内依据　[content/beginner-camps.json](../../content/beginner-camps.json)、[app/personal-brand-camp/page.tsx](../../app/personal-brand-camp/page.tsx)

### 训战营是线上还是线下？

训战营页面展示三天集中实战的学习安排，围绕指定任务跟练、复核与验收。实际开课形式、每日安排、授课地点和出勤要求请在报名咨询时核对。想先自行体验的同学可以从公开样课开始。

- 常见问法　训战营怎么上课／三天班怎么安排／线下集训时长
- 页面入口　入门与训战营 `/courses#beginner`、个人班期咨询 `/support?topic=enrollment#request`
- 转人工　具体开课形式、日期、地点和出勤条件转人工确认。
- 站内依据　[app/workbuddy-camp/page.tsx](../../app/workbuddy-camp/page.tsx)、[app/code-starter-camp/page.tsx](../../app/code-starter-camp/page.tsx)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

### 怎么报名？下一期什么时候开？

在对应训战营页面点「咨询个人班期」或「咨询团队版」，表单会带上课程和咨询对象。请写明意向城市、可参加时间和学习目标，便于确认实际开班与席位。提交工单可拿到编号。

- 常见问法　怎么报名／下个月有班吗／武汉什么时候开班／班期地点和剩余名额
- 页面入口　入门与训战营 `/courses#beginner`、班期工单 `/support?topic=enrollment#request`
- 转人工　实际日期、城市、剩余席位和报名成功状态均由运营核实。
- 站内依据　[app/workbuddy-camp/page.tsx](../../app/workbuddy-camp/page.tsx)、[app/support/page.tsx](../../app/support/page.tsx)、[app/support/request-form.tsx](../../app/support/request-form.tsx)

### 训战营多少钱？有早鸟价吗？

课程页价格用于选课参考。个人班实际费用、优惠和服务请以确认的班期及结算说明为准。团队培训还需要按人数、交付范围和技术环境确定方案。

- 常见问法　个人班费用／有早鸟优惠吗／训战营价目表
- 页面入口　入门与训战营 `/courses#beginner`、购买与服务说明 `/purchase-guide`、咨询价格与班期 `/support?topic=enrollment#request`
- 转人工　询问实付价、优惠有效期、正式报价或加购金额时转人工。
- 站内依据　[app/workbuddy-camp/page.tsx](../../app/workbuddy-camp/page.tsx)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)、[app/teams/page.tsx](../../app/teams/page.tsx)

### 训战营每天怎么安排？强度大吗？

训战营为线下全封闭、连续 3 天、每天约 10 小时（共约 30 小时）、9 个核心模块；流程为讲师拆解→学员跟练→当场验收；每个营有 Day1–Day3 的明确路径。

- 常见问法　训战营一天学多久／是不是全封闭／3天能学完吗
- 页面入口　入门与训战营 `/courses#beginner`、WorkBuddy 办公实战营 `/workbuddy-camp`
- 站内依据　[app/workbuddy-camp/page.tsx](../../app/workbuddy-camp/page.tsx)、[app/content-creator-camp/page.tsx](../../app/content-creator-camp/page.tsx)

### 报名训战营后课程会更新吗？有社群吗？

训战营购买后 6 个月内免费获取新增场景模板和案例更新，并加入校友答疑社群继续交流；各营交付 15 个可复用模板+10 份验证清单+常见错误库（30+ 条）。

- 常见问法　买了课以后有新模板吗／训战营更新多久／有校友群吗
- 页面入口　WorkBuddy 办公实战营 `/workbuddy-camp`、AI 内容创作训战营 `/content-creator-camp`
- 站内依据　[app/workbuddy-camp/page.tsx](../../app/workbuddy-camp/page.tsx)、[app/content-creator-camp/page.tsx](../../app/content-creator-camp/page.tsx)

### 训战营个人版和团队版有什么区别？

个人版约 ¥2,980（原价 ¥3,980）：3 天全封闭、15 模板、10 清单、错误库、作业批改、6 个月更新、校友社群；团队版 ¥15,000 / 10 人：另含团队复制指南、1 次定制场景沟通、1 小时团队答疑、团队进度看板与 6 个月更新。

- 常见问法　个人班和团队班差在哪／团队版包含什么／团队版一个人多少钱
- 页面入口　WorkBuddy 办公实战营 `/workbuddy-camp`、团队培训 `/teams`
- 站内依据　[app/workbuddy-camp/page.tsx](../../app/workbuddy-camp/page.tsx)、[app/teams/page.tsx](../../app/teams/page.tsx)

### 开课后能换课或转让名额吗？

训战营开课前 48 小时可全额退款；开课后不支持退款，但可将名额转让给其他人；改期或顺延按当期班期与订单协议处理，需提交工单由运营核对；图文课退款、顺延、重读依购买协议及平台规则。

- 常见问法　开课后能转让吗／能不能改期／买错课能换吗
- 页面入口　退款与售后工单 `/support?topic=refund#request`、购买与服务说明 `/purchase-guide`
- 站内依据　[app/workbuddy-camp/page.tsx](../../app/workbuddy-camp/page.tsx)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

## 企业培训

### 企业培训怎么对接？

先通过「团队培训」提交咨询，说明目标、学员规模、数据和实验环境；可以先做小范围试点（真实项目或知识库问答），确认范围后再定制课程与交付方案。

- 常见问法　公司培训怎么合作？／企业合作流程／团队培训怎么开始
- 页面入口　团队培训 `/teams`、提交团队咨询 `/support?topic=team&audience=team#request`
- 站内依据　[app/teams/page.tsx](../../app/teams/page.tsx)

### 企业培训怎么报价？

企业培训按学员规模、内容范围和交付物定制，不套用个人课价格；提交团队咨询后由运营按确认的方案报价，企业定制课以最终方案与协议为准。

- 常见问法　企业培训多少钱？／公司培训费用／企业课怎么收费
- 页面入口　团队培训 `/teams`、提交团队咨询 `/support?topic=team&audience=team#request`
- 转人工　企业报价与合同条款转人工确认。
- 站内依据　[app/teams/page.tsx](../../app/teams/page.tsx)、[content/academy.json](../../content/academy.json)

### 企业课个人能报名吗？

企业培训课面向企业和团队按方案交付；个人建议选择专业方向课与应用课。如需系统学习 AI 工程能力，可先咨询确认合适的学习路径。

- 常见问法　个人能买企业课程吗？／企业课程个人能学吗
- 页面入口　团队培训 `/teams`、课程目录 `/courses#course-directory`
- 站内依据　[content/academy.json](../../content/academy.json)

### 可以给公司做团队培训吗？

可以按团队的真实任务设计小范围试点。业务团队可以从销售周报和复核流程入手，技术团队可以从可检验的知识库问答入手。先确认目标、参与者、工具环境和验收人，再讨论课程与交付安排。

- 常见问法　企业内训怎么做／团队培训／公司培训方案
- 页面入口　团队培训 `/teams`、团队试点资料 `/teams#team-materials`、提交团队试点 `/support?topic=team&audience=team#request`
- 转人工　人数、方案范围、环境约束、报价和排期由运营确认。
- 站内依据　[app/teams/page.tsx](../../app/teams/page.tsx)、[app/support/request-form.tsx](../../app/support/request-form.tsx)

### 团队试点交付什么？怎样验收？

团队页展示的试点方案包含一份作品、一张验收表和一套交接材料。训练前记录起点，训练中做作品并评审，结课核对证据，课后按约定换材料复测。具体轮次和交付深度以该次方案为准。

- 常见问法　团队培训产出／企业项目怎么验收／课后有没有复测
- 页面入口　团队培训 `/teams`、团队试点资料 `/teams#team-materials`
- 站内依据　[app/teams/page.tsx](../../app/teams/page.tsx)、[public/downloads/team-pilot-plan.txt](../../public/downloads/team-pilot-plan.txt)

### 团队试点资料有哪些？可以先下载吗？

团队培训页提供试点计划、成果验收表和填写示例，可先下载用于内部讨论。填写示例使用演示材料，便于参考写法和证据录入方式。

- 常见问法　怎么下载团队验收表／试点计划模板／企业培训成果示例
- 页面入口　团队试点资料 `/teams#team-materials`
- 站内依据　[app/teams/page.tsx](../../app/teams/page.tsx)、[public/downloads/team-pilot-example.txt](../../public/downloads/team-pilot-example.txt)、[public/downloads/team-pilot-review.csv](../../public/downloads/team-pilot-review.csv)

### 提交企业需求需要准备什么？

可以准备试点任务、参与人数、工具或算力环境、预计时间和验收人。企业材料请先确认授权并脱敏。详细报价、数据权限和是否能使用真实系统由双方沟通确认。

- 常见问法　企业咨询填什么／企业项目怎么报价／可以用我们公司的材料吗
- 页面入口　发起团队试点 `/support?topic=team&audience=team#request`、团队试点资料 `/teams#team-materials`
- 转人工　真实客户数据、受限环境要求、对公合同和正式报价转人工。
- 站内依据　[app/teams/page.tsx](../../app/teams/page.tsx)、[app/support/request-form.tsx](../../app/support/request-form.tsx)

## 登录、购买与售后

### 支持哪些支付方式？

下单后在支付页选择微信支付或支付宝，扫码完成付款；支付成功返回页面即开通对应课程访问。已购课程在「我的学习」查看，订单与支付状态可在订单工单中查询。

- 常见问法　怎么支付？／可以用微信或支付宝吗？／付款方式有哪些
- 页面入口　课程目录 `/courses#course-directory`、我的学习 `/learn`
- 站内依据　[app/checkout/[slug]/checkout-client.tsx](../../app/checkout/[slug]/checkout-client.tsx)、[app/learn/page.tsx](../../app/learn/page.tsx)

### 开课前多久可以全额退款？

训战营开课前 48 小时可全额退款；开课后按当期班期与订单协议处理，部分情况可协商改期或转让名额。专业课与资料包的退款以订单和购买与服务说明为准，涉及具体订单时提交退款工单核对。

- 常见问法　开课前能退吗？／训战营退款规则／能全额退款吗
- 页面入口　购买与服务说明 `/purchase-guide`、退款与售后工单 `/support?topic=refund#request`
- 转人工　已开课、已交付或涉及具体订单的退款，转人工核对班期与协议。
- 站内依据　[app/content-creator-camp/page.tsx](../../app/content-creator-camp/page.tsx)、[app/code-starter-camp/page.tsx](../../app/code-starter-camp/page.tsx)

### 没有账号，怎么注册和登录？

在登录页输入中国大陆手机号并获取短信验证码，首次登录会自动注册。已购买课程时，请用下单手机号进入「我的学习」。公开样课可以直接浏览。

- 常见问法　如何注册账号／登录要邮箱吗／怎么登录
- 页面入口　登录 / 注册 `/login`、我的学习 `/learn`
- 站内依据　[app/login/page.tsx](../../app/login/page.tsx)、[server/app/routers/auth.py](../../../server/app/routers/auth.py)

### 收不到验证码怎么办？

请核对手机号，检查系统或运营商的短信拦截，等待 60 秒后再尝试发送。如果仍失败，可以提交工单说明错误提示和发生时间。请妥善保管你的短信验证码。

- 常见问法　验证码收不到／短信不来／登录验证码失败
- 页面入口　登录 / 注册 `/login`、登录问题工单 `/support?topic=account#request`
- 转人工　再次尝试仍收不到，或提示服务暂不可用时转人工。
- 站内依据　[app/login/page.tsx](../../app/login/page.tsx)、[server/app/services/sms.py](../../../server/app/services/sms.py)

### 付费后去哪里学习？

用下单手机号登录后进入「我的学习」，选择对应课程。付款确认后会开通订单所含的课程权限。若付款渠道已显示成功但课程未出现，请提交课程名和订单号核对。

- 常见问法　买了课怎么看／付费课程入口／我的课在哪里
- 页面入口　我的学习 `/learn`、课程访问工单 `/support?topic=account#request`
- 转人工　已扣款但无权限、账号切换或多账号购买时转人工。
- 站内依据　[app/learn/page.tsx](../../app/learn/page.tsx)、[server/app/services/entitlements.py](../../../server/app/services/entitlements.py)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

### 买的是直播、录播，还是图文？

课程页面提供图文讲义、实验、自检和作品验收说明。直播、回放、讲师答疑、作业批改、访问期限和随课环境，以具体课程和订单列出的交付范围为准。付款前请核对需要的服务。

- 常见问法　买到的是图文课还是录播／有老师答疑和作业批改吗／课可以一直看吗
- 页面入口　购买与服务说明 `/purchase-guide`、课程目录 `/courses#course-directory`
- 转人工　涉及人工服务次数、访问期限和续期时转相关课程运营。
- 站内依据　[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)、[lib/academy.ts](../../lib/academy.ts)

### AI 工程图解手册包含什么？

图解资料包有 3 份 PDF，共 277 页，资料页标价 ¥99，适合个人离线自学。可以先看公开内页。视频、人工答疑与 GPU 服务需按对应课程另行确认。

- 常见问法　99元资料包／资料包多少页／手册有哪些PDF
- 页面入口　资料包与内页 `/fieldguide#inside`、购买与服务说明 `/purchase-guide`
- 站内依据　[content/fieldguide.json](../../content/fieldguide.json)、[app/components/fieldguide-page.tsx](../../app/components/fieldguide-page.tsx)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

### 付款后怎么下载资料包？

用购买时的手机号登录，到「我的学习」打开图解手册下载。资料包约 447 MB，建议在电脑或稳定的 Wi-Fi 下操作。系统显示已付款却无法下载时，请提交课程名称、订单号和错误提示。

- 常见问法　付款后怎么下载／购买手册后在哪下载／PDF下载不动
- 页面入口　进入手册学习页 `/learn/ai-infra-fieldguide`、下载问题工单 `/support?topic=payment&course=ai-infra-fieldguide#request`
- 转人工　下载权限或持续下载失败时转人工。
- 站内依据　[content/fieldguide.json](../../content/fieldguide.json)、[app/components/fieldguide-page.tsx](../../app/components/fieldguide-page.tsx)、[app/learn/[slug]/learn-player.tsx](../../app/learn/[slug]/learn-player.tsx)

### 怎么付款？已经扣款还显示待付款怎么办？

请在课程确认页核对实际金额、交付范围和服务说明，按页面显示的渠道付款。已经扣款但订单状态未更新时，先核对原支付渠道的记录，再提交订单号和错误提示供运营核查。确认原订单前请保留支付记录。

- 常见问法　怎么下单／付款成功但没有课程／重复扣款／订单还是未支付／订单状态查不到／查不到我的订单／订单没显示
- 页面入口　购买与服务说明 `/purchase-guide`、支付问题工单 `/support?topic=payment#request`
- 转人工　涉及扣款、重复支付、金额差异或到期订单必须核对实际交易。
- 站内依据　[app/checkout/[slug]/checkout-client.tsx](../../app/checkout/[slug]/checkout-client.tsx)、[server/app/routers/payments.py](../../../server/app/routers/payments.py)、[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

### 如何申请退款？

请在人工工单选择「退款与售后」，填写订单号、课程和诉求。退款、转让和顺延按购买时确认的订单或服务协议核实，运营会回复可选方案。

- 常见问法　退费怎么申请／买错课想退／开课前能退款吗／能顺延或转让吗
- 页面入口　购买与服务说明 `/purchase-guide`、退款与售后工单 `/support?topic=refund#request`
- 转人工　订单退款资格、退款金额、转让与顺延均需核对对应订单条款。
- 站内依据　[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)、[app/workbuddy-camp/page.tsx](../../app/workbuddy-camp/page.tsx)、[server/app/routers/admin.py](../../../server/app/routers/admin.py)

### 退款多久到账？怎么查退款进度？

可在原支付渠道查看退款记录。需要学院协助核实的，请提交订单号和现象。退款是否成功和实际到账时间以渠道记录为准。

- 常见问法　退款还没到账／什么时候退回／查询退款进度
- 页面入口　退款进度工单 `/support?topic=refund#request`、购买与服务说明 `/purchase-guide`
- 转人工　任何具体退款状态或到账时间交由人工查证。
- 站内依据　[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)、[server/app/routers/admin.py](../../../server/app/routers/admin.py)

### 能开发票或对公付款吗？

可以向运营咨询开票或对公办理方式。已有订单请在工单填写订单号并说明需求，先确认适用的购买渠道和所需资料，再通过运营给出的渠道办理。

- 常见问法　怎么开发票／需要公司抬头／支持对公打款么
- 页面入口　订单及开票咨询 `/support?topic=payment#request`、企业培训咨询 `/support?topic=team&audience=team#request`
- 转人工　开票主体、税务信息、账户、办理期限及企业合同转人工。
- 站内依据　[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)、[app/support/request-form.tsx](../../app/support/request-form.tsx)、[app/teams/page.tsx](../../app/teams/page.tsx)

### 怎样联系人工客服？

在「客服与课程咨询」选择问题类型，填写可回访的邮箱或中国大陆手机号及问题。页面显示「工单已收到」并生成编号后，运营可以在后台查看，再通过所留渠道联系你。请妥善保管验证码和支付密码。

- 常见问法　转人工／联系运营／提交工单后怎么知道成功
- 页面入口　人工工单 `/support#request`
- 转人工　没有生成回执时请保留表单内容，稍后重试或使用页面列出的联系渠道。
- 站内依据　[app/support/page.tsx](../../app/support/page.tsx)、[app/support/request-form.tsx](../../app/support/request-form.tsx)、[server/app/routers/support.py](../../../server/app/routers/support.py)

### 样课笔记和学习记录会上传吗？

公开样课无需登录；样课笔记与已读状态保存在当前浏览器、不上传服务器；登录、下单和正式课程进度使用账号系统处理；不要在笔记、作业或日志中提交真实密钥及未授权数据。

- 常见问法　我的学习记录安全吗／样课数据存在哪／学习数据会不会泄露
- 页面入口　购买与服务说明 `/purchase-guide`、关于学院 `/about`
- 站内依据　[app/purchase-guide/page.tsx](../../app/purchase-guide/page.tsx)

## 课程目录索引

| 层级 | 课程或服务 | 状态 | 入口 |
| --- | --- | --- | --- |
| 入门 | WorkBuddy 办公入门 | 免费学习 | `/workbuddy` |
| 入门 | WorkBuddy 办公实战营 | 班期咨询 | `/workbuddy-camp` |
| 入门 | AI 内容创作训战营 | 班期咨询 | `/content-creator-camp` |
| 入门 | AI 数据决策训战营 | 班期咨询 | `/data-decision-camp` |
| 入门 | AI 编程入门训战营 | 班期咨询 | `/code-starter-camp` |
| 入门 | AI 个人品牌训战营 | 班期咨询 | `/personal-brand-camp` |
| 应用 | 数据分析实战 | 开放学习 | `/workbuddy-analytics` |
| 应用 | 自动化工作流 | 开放学习 | `/workbuddy-automation` |
| 应用 | 汇报 PPT 高手 | 开放学习 | `/workbuddy-ppt` |
| 应用 | 商务写作进阶 | 开放学习 | `/workbuddy-writing` |
| 应用 | 智能体搭建 | 开放学习 | `/workbuddy-agents` |
| 专业 | AI 工程图解手册 | 资料包 | `/courses/ai-infra-fieldguide` |
| 专业 | RAG 知识库实战 | 开放试读 | `/courses/rag-production` |
| 专业 | AI 工程入门 | 开放试读 | `/courses/u2-foundation-camp` |
| 专业 | 大模型推理加速 | 开放试读 | `/courses/p1-inference-specialty` |
| 专业 | GPU 与昇腾实战 | 开放试读 | `/courses/p3-platform-system` |
| 专业 | AI 项目实战 | 开放试读 | `/courses/u3-employment-camp` |
| 专业 | 大模型服务上线 | 开放试读 | `/courses/p2-inference-system` |
| 专业 | AI 性能研究 | 开放试读 | `/courses/u4-advanced-track` |
| 专业 | 大模型训练实战 | 咨询安排 | `/courses/p4-training-rl-infra` |
| 专业 | AI 方向怎么选 | 开放试读 | `/courses/g1-major-map` |
| 专业 | 动手做第一个 AI 项目 | 开放试读 | `/courses/g2-prep-camp` |
| 专业 | 找到你的 AI 学习路线 | 免费学习 | `/courses/u1-job-map` |
| 专业 | 企业 AI 实战培训 | 咨询安排 | `/courses/b1-enterprise` |

维护问答和交接条件时编辑 [faq-source.json](faq-source.json)。课程名称、先修、样课与资料包事实从对应的站内配置同步。前端构建会重新生成本文及 JSON。
