# RAG 配套代码

本目录结构完整，包含 5 份 Python 脚本、4 份教学知识文本和依赖清单。数据只用于教学，不代表真实公司政策或法律建议。

## 先跑离线基线

进入本目录，用独立 Python 3.11 虚拟环境运行：

```sh
python -m pip install -r requirements-basic.txt
python 01_minimal_rag.py "年假有几天"
python 05_eval_rag.py
```

01 为 TF-IDF 检索与 Prompt 拼装，不调用 LLM。05 在未安装 sentence-transformers 时运行 TF-IDF / BM25 基线。已安装该包时会尝试加载模型，首次下载需网络。

## 其余脚本

02 需要本地 Embedding 模型；03 增加 BM25、融合与可选重排；04 使用 LangChain / Chroma 和第三方 API 生成回答。`requirements.txt` 是继承原稿的功能依赖清单，不是已锁定并全量验证的环境。

API 与模型下载版需按实际依赖、模型许可及硬件确认，未在本次交付中进行联网模型推理。04 是学习原型，不包含生产级身份鉴别、租户隔离、引用验证或提示注入防护。不要使用真实敏感文档。

指标说明：05 的 qrel 使用文件前缀标注，是文件级 hit@k / MRR，不等于精确 chunk 级 Recall@k。更严格的精确 ID 评测和无答案样本处理见资料包 common/rag_eval.py。
