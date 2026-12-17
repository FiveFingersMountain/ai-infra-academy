#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
05_eval_rag.py —— 评估驱动优化:给 RAG 做"分层体检"(全课程最值钱的脚本)
================================================================
教学目标:回答那个决定项目生死的问题 —— "答错了,先修哪一层?"

  ① 准备 qrel(查询-金标准块对,本脚本内置 12 条示例,照样子扩到 20+)
  ② 计算检索层指标:hit@k / Recall@k / MRR(定义见第 8.2 节)
  ③ 同一批查询跑 TF-IDF vs 纯向量 vs 混合检索,输出对比表 ——
     用相同查询比较不同检索方案，不预设混合检索一定获胜

不调用任何 LLM,零成本,秒级出结果 —— 所以每次改参数都应该跑它。

依赖: pip install jieba numpy rank-bm25 sentence-transformers
运行: python code/05_eval_rag.py
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

# Windows 控制台默认 GBK,直接输出 emoji 会抛 UnicodeEncodeError 让脚本崩溃;
# 统一把 stdout/stderr 切到 UTF-8(不支持时保持原样,不影响 mac/Linux)。
for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

import numpy as np

KNOWLEDGE_DIR = Path(__file__).parent / "data" / "knowledge"
EMBED_MODEL = os.getenv("RAG_EMBED_MODEL", "BAAI/bge-small-zh-v1.5")
K_VALUES = (1, 3, 5)

# ================================================================ qrel 评测集
# 格式:{"query": 查询, "relevant": [应命中的块 id 前缀...]}
# 块 id = 文件名stem#段落序号;"file#" 前缀表示该文件任一块命中即算命中。
# ⚠️ 上线前请按第 8.2 节自己扩到 20 条以上,并加 3 条"应答未提及"的反例!
QREL = [
    {"query": "年假有几天?",                      "relevant": ["leave_policy#"]},
    {"query": "入职员工年假天数是怎么规定的?",     "relevant": ["leave_policy#"]},
    {"query": "病假可以请多少天?",                "relevant": ["leave_policy#"]},
    {"query": "报销流程是什么?",                  "relevant": ["expense_policy#"]},
    {"query": "出差住宿报销上限是多少?",           "relevant": ["expense_policy#"]},
    {"query": "差旅费用标准是怎样的?",             "relevant": ["expense_policy#"]},
    {"query": "市内交通费能报多少?",              "relevant": ["expense_policy#"]},
    {"query": "ZX-450B 怎么保修?",               "relevant": ["product_faq#"]},
    {"query": "ZX-450B 的保修期是多久?",          "relevant": ["product_faq#"]},
    {"query": "ZX-450B 开机没反应怎么办?",        "relevant": ["product_faq#"]},
    {"query": "代码里命名应该怎么写?",             "relevant": ["python_style#"]},
    {"query": "函数命名有什么规范?",              "relevant": ["python_style#"]},
]


# ================================================================ 检索器
def load_chunks() -> list[dict]:
    chunks = []
    for fp in sorted(KNOWLEDGE_DIR.glob("*.txt")):
        for i, para in enumerate(p.strip() for p in fp.read_text(encoding="utf-8").split("\n\n")):
            if len(para) < 10:
                continue
            chunks.append({"id": f"{fp.stem}#{i}", "text": para, "source": fp.name})
    return chunks


def tokenize(text: str) -> list[str]:
    import jieba
    return [w for w in jieba.cut(text) if w.strip()]


def tfidf_retriever(chunks: list[dict]):
    """基线 1:TF-IDF 关键词检索(对应 01 号代码,代表 Naive 起点)。"""
    vocab = sorted({w for c in chunks for w in tokenize(c["text"])})
    w2i = {w: i for i, w in enumerate(vocab)}
    mat = np.zeros((len(chunks), len(vocab)))
    for r, c in enumerate(chunks):
        for w in tokenize(c["text"]):
            if w in w2i:
                mat[r, w2i[w]] += 1
    n = np.linalg.norm(mat, axis=1, keepdims=True); n[n == 0] = 1e-9
    mat = mat / n

    def retrieve(q: str) -> list[str]:
        qv = np.zeros(len(vocab))
        for w in tokenize(q):
            if w in w2i:
                qv[w2i[w]] += 1
        nq = np.linalg.norm(qv)
        if nq > 0:
            qv = qv / nq
        idx = np.argsort(mat @ qv)[::-1][:10]
        return [chunks[i]["id"] for i in idx]

    return retrieve


def make_vector_retriever(chunks: list[dict], model):
    """基线 2:纯向量语义检索(对应 02 号代码)。"""
    vecs = model.encode([c["text"] for c in chunks], normalize_embeddings=True,
                        show_progress_bar=False)
    vecs = np.asarray(vecs, dtype=np.float32)

    def retrieve(q: str) -> list[str]:
        qv = model.encode([q], normalize_embeddings=True)[0]
        idx = np.argsort(vecs @ qv)[::-1][:10]
        return [chunks[i]["id"] for i in idx]

    return retrieve


def make_bm25_only_retriever(chunks: list[dict]):
    """离线兜底:纯 BM25 关键词检索(无需 sentence-transformers)。"""
    from rank_bm25 import BM25Okapi
    bm25 = BM25Okapi([tokenize(c["text"]) for c in chunks])

    def retrieve(q: str) -> list[str]:
        scores = bm25.get_scores(tokenize(q))
        idx = np.argsort(scores)[::-1][:10]
        return [chunks[i]["id"] for i in idx]

    return retrieve


def make_hybrid_retriever(chunks: list[dict], model):
    """方案 3:混合检索 BM25 + 向量 + RRF 融合(对应 03 号代码,2026 标配)。"""
    from rank_bm25 import BM25Okapi
    bm25 = BM25Okapi([tokenize(c["text"]) for c in chunks])
    vecs = model.encode([c["text"] for c in chunks], normalize_embeddings=True,
                        show_progress_bar=False)
    vecs = np.asarray(vecs, dtype=np.float32)

    def retrieve(q: str) -> list[str]:
        bm_scores = bm25.get_scores(tokenize(q))
        bm_rank = [int(i) for i in np.argsort(bm_scores)[::-1][:20] if bm_scores[i] > 0]
        qv = model.encode([q], normalize_embeddings=True)[0]
        vec_rank = [int(i) for i in np.argsort(vecs @ qv)[::-1][:20]]
        # RRF:k=60,只比排名
        rrf: dict[int, float] = {}
        for rank_list in (vec_rank, bm_rank):
            for rank, idx in enumerate(rank_list, start=1):
                rrf[idx] = rrf.get(idx, 0.0) + 1.0 / (60 + rank)
        top = sorted(rrf, key=lambda i: -rrf[i])[:10]
        return [chunks[i]["id"] for i in top]

    return retrieve


# ================================================================ 指标计算
def is_hit(ranked_ids: list[str], relevant: list[str]) -> bool:
    return any(rid.startswith(rep) for rid in ranked_ids for rep in relevant)


def eval_retriever(name: str, retrieve, qrel: list[dict]) -> dict:
    """计算 hit@k、Recall@k(近似:命中任一金标准文件)、MRR。"""
    hits = {k: 0 for k in K_VALUES}
    rr_sum = 0.0
    for item in qrel:
        ranked = retrieve(item["query"])
        for k in K_VALUES:
            if is_hit(ranked[:k], item["relevant"]):
                hits[k] += 1
        # MRR:第一个命中位置的倒数
        for rank, rid in enumerate(ranked, start=1):
            if any(rid.startswith(rep) for rep in item["relevant"]):
                rr_sum += 1.0 / rank
                break
    n = len(qrel)
    return {
        "name": name,
        **{f"hit@{k}": hits[k] / n for k in K_VALUES},
        "MRR": rr_sum / n,
    }


def main() -> None:
    chunks = load_chunks()
    print(f"[数据] {len(chunks)} 个块 | {len(QREL)} 条 qrel(示例集,建议自扩到 20+ 并加拒答反例)\n")

    retrievers = [("TF-IDF 基线(Naive)", tfidf_retriever(chunks))]

    try:
        from sentence_transformers import SentenceTransformer
        print(f"[模型] 加载 {EMBED_MODEL} …")
        model = SentenceTransformer(EMBED_MODEL)
        retrievers.append(("纯向量(Basic)", make_vector_retriever(chunks, model)))
        retrievers.append(("混合 BM25+向量+RRF(Advanced)", make_hybrid_retriever(chunks, model)))
    except ImportError:
        print("[提示] 未安装 sentence-transformers,跳过向量/混合两行;")
        print("       纯离线基线照跑,装好后可看完整三方案对比:")
        print("       pip install sentence-transformers\n")
        retrievers.append(("BM25 纯关键词(离线基线)", make_bm25_only_retriever(chunks)))

    results = [eval_retriever(name, fn, QREL) for name, fn in retrievers]

    # 输出对比表
    cols = ["name"] + [f"hit@{k}" for k in K_VALUES] + ["MRR"]
    header = f"{'检索方案':<34}" + "".join(f"{c:>9}" for c in cols[1:])
    print("\n" + "=" * len(header))
    print("检索层评估对比表(hit@k / MRR,越高越好)")
    print("=" * len(header))
    print(header)
    print("-" * len(header))
    for r in results:
        row = f"{r['name']:<34}" + "".join(f"{r[c]:>9.3f}" for c in cols[1:])
        print(row)
    print("-" * len(header))

    # 结论解读
    tfidf, best = results[0], results[-1]
    diff = best["hit@3"] - tfidf["hit@3"]
    print("\n📖 解读:")
    print(f"  • {best['name']} 相对 TF-IDF 基线 hit@3 {'提升' if diff >= 0 else '变化'} {diff:+.3f}")
    print("  • 本表仅描述当前示例集；不代表生产收益。按失败类型决定下一步。")
    print("  • 某条查询没命中?沿 Bad Case 分类树(8.3)诊断:先查检索层,再查生成层")
    print("\n✅ 下一步:把 QREL 换成你自己场景的 20 条,这就是你简历上的『评估报告』雏形。")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit("\n已中断")
