> 复用已有 RAG 教材 · 建议先复现代码，再记录检索、引用和拒答的失败样本。

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "rag-13"}
```

<!-- commercial-depth:end -->

# 11 · 延伸学习地图:课程之后去哪儿继续进化

>
> 本地图由课程编写时(2026-11)检索整理,精选**免费为主**的优质资源。原则:**宁缺毋滥**,每一条都值得你花时间。

---

## 11.1 系统化课程(学完本课后的进阶)

| 课程 | 形式/时长 | 亮点 | 链接 |
|---|---|---|---|
| **Stanford CS329Z: Engineering AI Agents** | 大学课程(2026 秋) | RAG 列为核心模块,从零手搓 RAG→工具→Agent,配套 DSPy;阅读清单即论文路线图 | [cs329z.stanford.edu](https://cs329z.stanford.edu/) |
| Stanford CS329T: Building and evaluating agentic systems | 项目制课程 | 评估主题延伸学习资料 | [课程页](https://explorecourses.stanford.edu/search?academicYear=20252026&q=CS%20329T) |
| **DeepLearning.AI: Retrieval Augmented Generation** | 26 小时 / 49 讲 | 系统全面,含生产部署与评估,2026-07 更新 | [deeplearning.ai/courses/retrieval-augmented-generation](https://www.deeplearning.ai/courses/retrieval-augmented-generation) |
| IBM RAG and Agentic AI(Professional Certificate) | Coursera 10 门课 | 要证书、要体系化的选它,含 LangGraph/MCP | [Coursera 搜索](https://www.coursera.org/courses?query=rag) |
| Hugging Face Agents Course | 免费 | 从零到 Agent 的免费实战课,含 Agentic RAG 用例 | [huggingface.co/agents-course](https://huggingface.co/agents-course) |
| LangChain Academy: LangGraph Essentials | 免费 | LangGraph 官方,学编排必修 | [langchain-ai.github.io/langgraph](https://langchain-ai.github.io/langgraph/) |

> 💡 **推荐路线**:本课 → Stanford CS329Z 大纲对照自学(论文按其 Reading List 读)→ DeepLearning.AI 补齐评估与生产细节。

## 11.2 YouTube 精选(碎片时间看)

| 频道/视频 | 内容 | 规模 |
|---|---|---|
| **KodeKloud《RAG Crash Course for Beginners》** | 58 分钟零基础通讲,入门第一站 | 34 万+播放 |
| **Krish Naik《Complete Agentic AI Course》(LangChain/LangGraph/RAG/Guardrails/Evals)** | 10 小时全家桶,印度头部 AI 教育频道 | 130 万+播放 |
| **Cole Medin《Every RAG Strategy Explained in 13 Minutes》** | 13 分钟速览所有 RAG 策略,查漏补缺首选 | 7.9 万播放 |
| **Harish Neel《RAG Tutorial 2025》(17 集全套)** | 从数据摄入到多模态,配套 GitHub 代码 | 系列课 |
| **Sunny Savita《Advanced RAG: All Retrieval & Reranking Techniques》** | 44 分钟覆盖所有检索器/重排器,与本课第 6 章互为印证 | 4.4 万播放 |
| **Alejandro AO《Advanced RAG with LlamaIndex》《Multimodal RAG》** | 元数据抽取、多模态 PDF 问答实战 | 3.6 万+播放 |
| **Tech With Tim《Production-Ready RAG AI Agent》** | 生产级链路+部署视角 | 18 万播放 |
| **IBM Technology《What is a Vector Database?》** | 概念动画讲解,给非算法同学看 | 74.6 万播放 |
| **Computerphile《Retrieval Augmented Generation》** | 经典概念科普(英国计算机科普名频道) | 长青 |

B 站同款内容:直接搜"RAG 实战""Agentic RAG""RAG 评估",头部 UP(Krish Naik 中文字幕组、跟李沐学 AI 等)搬运/翻译较全。

## 11.3 必读论文(按优先级)

| # | 论文 | 一句话 | 对应章节 |
|---|---|---|---|
| 1 | Lewis et al., *RAG*(NeurIPS 2020) | 开山之作,读摘要+架构图即可 | 第 1 章 |
| 2 | Anthropic, *Introducing Contextual Retrieval*(2024) | 上下文化检索,-67% 检索失败率,**必读博客** | 第 4 章 |
| 3 | Jina, *Late Chunking*(2024) | 长上下文先编码再切块 | 第 4 章 |
| 4 | *Self-RAG* / *CRAG*(2023-24) | 自反思与纠错式 RAG | 第 9 章 |
| 5 | *ColBERT* / *ColPali* | 晚交互重排/视觉文档检索 | 第 6/9 章 |
| 6 | *RAPTOR* / *HyDE* / *Adaptive Chunking*(LREC 2026) | 树状检索/假设文档/自适应分块前沿 | 第 4/9 章 |
| 7 | *Search-R1*(Stanford CS329Z 阅读) | 检索与推理交织的 Agentic 检索 | 第 9 章 |

## 11.4 工程博客与文档(持续追踪)

- [llmbestpractices.com](https://llmbestpractices.com/ai-agents/rag) — 观点鲜明的 LLM 工程规范合集(含 RAG 专章,2026 更新)
- [Unstructured: RAG Systems Best Practices](https://www.unstructured.io/insights/rag-systems-best-practices-unstructured-data-pipeline) — 生产链路全景(2026)
- [KGA Tech Blog: Raising RAG Retrieval Quality in 2026](https://kga-it.com/en/blog/vector-db-rag-quality-retrieval-strategies) — 五层检索优化实测数据
- [RAGAS 文档](https://docs.ragas.io/) · [LlamaIndex 文档](https://docs.llamaindex.ai/) · [LangChain 文档](https://python.langchain.com/)
- [Anthropic Engineering Blog](https://www.anthropic.com/engineering) · [OpenAI Cookbook](https://cookbook.openai.com/)

## 11.5 中文社区

- **DataWhale**(开源课程社区,LLM 系列课程质量高,免费)
- **阿里云/火山引擎技术博客**(国产模型+RAG 落地实践一手资料)
- 微信公众号:机器之心、量子位(跟踪前沿);各向量库官方公众号(Qdrant/Milvus/智谱)
- 知乎专栏搜"RAG 实战",筛选**带真实评测数据**的回答,警惕纯概念搬运

## 11.6 追踪前沿的三个习惯

1. **每月扫一次 arXiv cs.IR + cs.CL 精读标题**(工具:alphaXiv、Semantic Scholar 邮件推送)
2. **关注框架的 Release Notes 而不是概念文**:LangChain/LlamaIndex/Qdrant 的 changelog 比 90% 的"趋势文"信息密度高
3. **拿本课的评测集当"前沿技术试金石"**:任何新分块/新检索方法,先在你的 20 条 qrel 上跑分——**有数据,才信**

---

> 🎓 毕业寄语:RAG 这个领域的特点是"**入门一天,精通一年**"——因为评估和迭代没有终点。但方向已经给你了:混合检索、重排、评估驱动、引用溯源。剩下的,在你的项目里见真章。


---

## 本章实验的证据边界

示例数字、推荐搜索起点和外部论文结果不等于本课程实测。请记录数据、硬件、版本、命令、失败与统计窗口；未执行的部分标为推演。引用与权限应由系统校验，不能只靠提示词。

<!-- commercial-depth:start -->
## 延伸学习交付：从自己的失败走向原始资料

延伸学习不按视频播放量、证书数量或热点排名选择。先从当前项目写出一个具体未知项，再阅读原始论文、官方实现与对应版本文档，最后回到同一题集做一个最小对照。外部论文结果仅覆盖其数据、设置与评价，不能当作本课或你的项目已经获得的收益。

| 当前缺口 | 优先资料 | 阅读后要交付什么 |
| --- | --- | --- |
| 不理解检索与生成结合 | [原始RAG论文](https://arxiv.org/abs/2005.11401) | 重画两阶段链路，区分论文方案与本课实现 |
| 块失去文档上下文 | [Anthropic Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval) | 原文/上下文化候选的同题集对照与费用 |
| 向量与重排关系不清 | [Sentence Transformers](https://www.sbert.net/examples/sentence_transformer/applications/retrieve_rerank/README.html) | 候选覆盖、排序变化、延迟与失败 |
| 有多跳或全局查询 | [Microsoft GraphRAG](https://microsoft.github.io/graphrag/) | 关系来源、更新、权限和更简单替代方案 |
| 工具调用失控 | [OWASP GenAI Security](https://genai.owasp.org/) | 权限、预算、副作用与注入测试 |
| 课程组织与先修不清 | [Full Stack Deep Learning](https://fullstackdeeplearning.com/course/2022/) | 对照自己的能力缺口，设计一个实际任务 |

本表不声明上述资源免费、最新、固定课时或证书数量；访问与版本以原站为准。每次引用保存URL、查询日期、版本、主张、证据与不能外推的范围。无需一次读完所有资料，也不因资料来自名校就跳过验证。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

课包检查阅读→复现→对照→复盘的依赖计划。基线可安排；故障缺少必要的基线节点；迁移时间预算下降，要求减范围。程序不访问外网、不评价论文真伪、不保证研究成功。资料清单更新与课程实验适配分开，避免外部链接变化迫使整个课程重写。

独立作业：选择一个失败，阅读一份主要资料，写两条可检验主张和一条局限；只实现一个最小改动，提交正例、失败、成本与决定。若没有改善，保留负结果并解释下一步。昇腾环境更换后重新核对算子与框架兼容，不能把CUDA论文曲线直接搬作NPU结果。
<!-- commercial-depth:end -->
