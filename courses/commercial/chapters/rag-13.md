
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
