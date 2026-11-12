# RAG 从入门到生产 · 代码包

RAG 五件套：最小检索原型、Embedding 检索、混合检索+重排、LangChain 编排与评测。先 pip install -r requirements-basic.txt 再跑 01 / 05 离线基线；02~04 需要 Embedding 模型或第三方 API。

## 一键运行

需要 Python 3.11+（标准库为主）。在本目录执行：

```bash
python run_all.py
```

Windows 也可双击 `run.ps1`，macOS/Linux 可执行 `sh run.sh`（等价调用 run_all.py）。

## 本次会自动运行（CPU 可跑）

- `python 01_minimal_rag.py "年假有几天"` — 最小 TF-IDF 检索（不调 LLM）
- `python 05_eval_rag.py` — TF-IDF / BM25 基线评测

## 通用起步实验 labs/

六个 CPU 实验覆盖检索评测、显存预算、成本核算、RL 数据流模拟、检索问答服务与全量单测。

`qa_service.py` 是长驻进程（`python labs/qa_service.py --port 8000`），另开终端访问 `http://localhost:8000/healthz` 与 `/ask?q=GPU&tenant=a`。


## RAG 配套代码 rag/

```bash
cd rag
python -m pip install -r requirements-basic.txt
python 01_minimal_rag.py "年假有几天"
python 05_eval_rag.py
```
02/03/04 需要本地 Embedding 模型、可选重排或第三方 API，按各自 README 安装。


## 参考资料（可在课程代码页点击）

- [RAG 配套代码说明（materials/rag）](https://github.com/ai-infra-academy/materials)
- [LangChain 文档](https://python.langchain.com/)
- [Chroma 文档](https://docs.trychroma.com/)
- [sentence-transformers](https://www.sbert.net/)

## 合规说明

脚本用于教学复现与工程练习，不构成性能保证；GPU 实验结果需在锁定的驱动、框架、模型与硬件环境中验证。不要提交真实账号、密钥或客户敏感数据。
