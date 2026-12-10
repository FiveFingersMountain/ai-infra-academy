# 六层课程体系与网站改版

2026-11-14。本次调整课程发现和展示，不创建新的收费 SKU。底层硬件 → 算子 → 推理框架 → 训练框架 → Agent 平台 → 应用为课程地图主线，入门、选课指导、资料和企业服务独立呈现。

## 课程复用

| 架构层 | 课程与已有专题 | 当前边界 |
| --- | --- | --- |
| 底层硬件 | GPU 与昇腾实战；设备栈、网络互联、异构部署 | 原课程中的硬件与平台实训 |
| 算子 | AI 性能研究；复用训练性能剖析、推理 PagedAttention、混合精度章节 | 算子机制和性能分析专题；独立 CUDA / Triton 编写实训待补齐 |
| 推理框架 | 大模型推理加速、大模型服务上线 | 复用 vLLM / SGLang、批调度、量化与网关专题 |
| 训练框架 | 大模型训练实战 | 复用 DDP / FSDP / ZeRO、通信、恢复与 RL 内容；保留进阶先修要求 |
| Agent 平台 | 复用 AI 工程入门的 Agent 边界，以及 RAG 高阶专题 | 平台部署、状态持久化和多 Agent 完整实训待补齐；不提供虚构的新课购买入口 |
| 应用 | RAG 知识库实战、AI 项目实战 | 复用知识库、引用、评测与项目交付内容 |

六层共提供 18 个现有课件入口，按原课程权限打开。同一课程可关联多个层，全部课程目录只显示一次。入门与选课包括 AI 工程入门、动手做第一个 AI 项目、AI 方向怎么选、找到你的 AI 学习路线；资料与企业服务包括 AI 工程图解手册、企业 AI 实战培训。WorkBuddy 免费课程保留。

2026-12-10 在课程地图新增四个独立实训入口。模型与数据基础提供语言模型训练和验证，PyTorch 实训覆盖单机训练与断点恢复，CUDA / Triton 实训提供两种实现与目标 GPU 验收步骤，Agent 实训覆盖本地部署、双角色交接、持久化和人工回退。

## 名称与数据

`web/lib/course-names.ts` 统一展示名称，供静态课程、SSR API、浏览器 API 和实训目录使用。课程 slug、SKU、章节 UID、价格、访问控制及原始讲义保持原值，既有链接与学习记录继续使用。

`web/lib/architecture.ts` 中的 `architectureLayers` 维护六层映射，`resolveLesson` 校验章节所属课程。旧系统插图依赖的导出保留；首页不再加载复杂 3D 场景。

## 设计参考

参考美国付费教育网站 Educative 的课程发现方式，采用直接的目标说明、简洁课程卡片、搜索与分类筛选，以及路径到具体章节的连接。沿用本站深色与暖金配色，不复制品牌或课程内容，也不改变本站收费模式。

- [Educative AI 课程目录](https://www.educative.io/catalog/artificial-intelligence)：搜索与课程类型分离。
- [Educative LLM Engineer 学习路径](https://www.educative.io/path/become-an-llm-engineer)：从目标连接模块内容。
- [Educative 付费计划](https://www.educative.io/unlimited)：确认付费教育平台定位。
- [Educative 官方地点](https://www.educative.io/careers)：包括美国 Bellevue, WA。

## 验收

执行 `node scripts/six_layer_curriculum_qa.cjs`：六层顺序、13 个入口覆盖且不重复、18 个章节归属、价格和原始模块不变、六层筛选、搜索与空结果恢复、详情和学习页名称，以及 390 / 820 / 1440 像素布局。结果与截图位于 `_internal/qa/architecture/`。

执行 `npm run build`：Next.js 生产构建与 TypeScript 检查。使用独立输出目录避免影响现有开发服务。
