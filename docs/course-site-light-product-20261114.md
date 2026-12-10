# 课程网站产品与浅色体验优化

2026-11-14，在六层课程体系基础上继续完善课程发现、购买前判断和长篇阅读。原始课件、价格、SKU、学习权限和支付接口不变。

## 设计与产品判断

参考 [Educative AI 目录](https://www.educative.io/catalog/artificial-intelligence) 的搜索、课程与路径组织，以及 [Coursera AI for Everyone](https://www.coursera.org/learn/ai-for-everyone) 对难度、先修、模块和学习安排的清晰呈现。沿用本站内容与品牌，以米白、白色、深蓝正文和蓝绿色强调建立统一浅色主题；不复制他站口碑、评分或报名数字。

首页依次回答：可以学到什么 → 六层知识地图 → 免费开始 → 课程成果 → 适合自己的起点 → 如何完成学习。保留 WorkBuddy 免费课程入口。

## 课程产品

- 统一课程卡片展示所属层、难度、建议周期、图文数量、最终成果和参考价格。
- 按六层、关键词与难度筛选，按推荐、价格或阅读估时排序。URL 保存筛选状态，支持分享和刷新恢复。
- 最多三门课程对比，明确先修、周期、价格和最终成果。咨询类服务仍按需求确认报价。
- 根据目标和现有基础给出学习建议。刚入门者先做小项目；有工程经验者再进入高阶专项。建议不替代实际能力评估。
- 课程详情增加购买前摘要与章节锚点，提供模块和章节阅读估时。估时不含实验，不将建议周期包装成实际开班承诺。
- Agent 平台与算子编写的独立实训缺口继续明确标示。

## 学习体验

学习页支持章节搜索、标准 / 大字号、专注阅读。字号保存在当前浏览器；正式学习进度仍由已有接口管理。保留阅读、图解、代码包、自测、故障分析与项目验收材料。

Mermaid 图表、免费课、实训目录、课程详情和实战环境同步适配浅色主题。代码块保持独立的终端配色。原课程插图继续复用，不对图片反色。

## 实现与验收

- `web/lib/course-product.ts`：课程产品信息与起点建议。
- `web/app/light-theme.css`：公共页面、学习页及实战环境的浅色设计系统。
- `scripts/light_course_site_qa.cjs`：推荐、筛选恢复、价格排序、对比上限、阅读设置、搜索、登录购买及九类页面的三种宽度验收。
- `scripts/six_layer_curriculum_qa.cjs`：六层、13 个原有入口、18 个章节映射、课程标识和价格回归。
- Next.js 生产构建通过；截图与浏览器结果存放于 `_internal/qa/light-site/`。本次在现有本地服务预览，未更改线上部署配置。

## 增量：诊断、跟练、3D 与教师介绍（2026-11-15）

在原浅色版基础上补齐「诊断 → 跟练 → 复习」闭环，并强化实战环境与讲师来源。原有课件、价格、SKU、购买接口不变。

- **动态 AI 背景**：`web/app/ai-ambient.css` 提供固定覆盖层（网格、光斑、缓动浮球），`z-index:-1`，body 背景仍为 `#fbfcfd`；`prefers-reduced-motion` 时停用动画。
- **六层 3D 能力塔**：`web/app/components/architecture-3d.tsx` + CSS，挂载于 `/curriculum` 顶部。倾斜升起的玻璃层叠卡，鼠标跟随微倾斜，移动端自动扁平化。
- **跟练四步与复习阶梯**：`web/app/components/guided-path.tsx`，融合 for宣 的「先回想 → 分步示范 → 撤提示练习 → 解释与迁移」，并公开判定规则（看过解析/用提示不推进、当天复做只算巩固、跨日独立做对才前进）与 1/3/7/14 天复习阶梯。
- **3 分钟自测 + 复习队列**：`quick-diagnosis.tsx` / `review-queue.tsx`，纯客户端、不依赖 API。6 道六层判断题即时判分并给解释，作答写入 `journey-store`（间隔复习）；复习队列按 `practiceSchedule` 显示到期与轮次。首页 `#quick-diagnosis` 挂载，保留原 `.lp-advisor`。
- **教师介绍**：新增 `/instructors` 页面，读取 `content/instructor.json`（华为退休资深专家、昇腾实际项目），导航与页脚加入「讲师团队」；课程详情接入 `ProjectOrigin`（本课项目主线 + 一线项目来源说明）。
- **实战环境强调**：首页新增 `practice-band.tsx`（CPU 沙箱免费 / 云 GPU 实战 / 昇腾适配 + 终端示例）；课程卡新增「来自一线项目 / 云 GPU 实战 / 昇腾适配 / CPU 沙箱免费」徽标。
- **诚实边界**：自测不替代项目验收；完成跟练流程不等于掌握；姓名与照片经本人确认后补充；不承诺就业、薪资或固定性能收益。

验证：`npx tsc --noEmit` 与 `npm run build` 通过；`light_course_site_qa.cjs`（7 项断言、27 组宽度布局）与 `six_layer_curriculum_qa.cjs` 均 `errors: []`；390px 下 `/`、`/curriculum`、`/instructors`、`/courses` 无横向溢出。