#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
03_hybrid_rerank.py —— 2026 标配两段式:混合检索(BM25+向量)+ RRF + 重排
================================================================
教学目标:复刻生产级检索的核心链路,一屏看清三个关键设计:

  ① BM25(关键词)与向量(语义)死穴互补:型号/编号 BM25 强,口语改写向量强
  ② RRF 融合:不比分数只比排名,双路都靠前者胜出
  ③ Cross-Encoder 重排:召回 Top-50(快)→ 精排 Top-5(准)的两段式

依赖:
  pip install rank-bm25 jieba numpy sentence-transformers
可选重排模型 bge-reranker-base(首次运行自动下载 ~500MB),用 --no-rerank 跳过。

运行:
  python code/03_hybrid_rerank.py "ZX-450B 怎么保修?"
  python code/03_hybrid_rerank.py --mode hybrid "报销流程是什么?"
  python code/03_hybrid_rerank.py --no-rerank "年假有几天?"
  python code/03_hybrid_rerank.py            # 三模式对比演示
"""
from __future__ import annotations

import argparse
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
# 可用环境变量换模型(离线/内网镜像或显存受限时很方便)
EMBED_MODEL = os.getenv("RAG_EMBED_MODEL", "BAAI/bge-small-zh-v1.5")
RERANK_MODEL = os.getenv("RAG_RERANK_MODEL", "BAAI/bge-reranker-base")

RECALL_TOPK = 20        # 第一段:每路召回候选数(生产常见 20~100)
FINAL_TOPK = 3          # 第二段:最终返回(生产常见 3~5)
RRF_K = 60             # RRF 平滑常数(经验值)

STOPWORDS = set(
    "的 了 是 在 我 你 他 她 它 什么 怎么 如何 可以 应该 需要 关于 对于 一个 没有 有 呢 吗 吧".split()
)


# ================================================================ 数据与分块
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
    return [w for w in jieba.cut(text) if w.strip() and w not in STOPWORDS]


# ================================================================ 第一段:双路召回
def bm25_search(query: str, chunks: list[dict]) -> list[tuple[int, float]]:
    """BM25 关键词检索(rank_bm25 实现),返回 [(索引, 分数)] 降序。

    BM25 直觉:稀有词权重高(IDF)、词频饱和防刷词、长度归一防长文档占便宜。
    只需分词不需模型 —— 也是向量库挂掉时的天然降级方案(第 9.5 节)。
    """
    from rank_bm25 import BM25Okapi
    corpus = [tokenize(c["text"]) for c in chunks]
    bm25 = BM25Okapi(corpus)
    scores = bm25.get_scores(tokenize(query))
    idx = np.argsort(scores)[::-1][:RECALL_TOPK]
    return [(int(i), float(scores[i])) for i in idx if scores[i] > 0]


def vector_search(query: str, chunks: list[dict], vecs: np.ndarray, model) -> list[tuple[int, float]]:
    """向量语义检索,返回 [(索引, 余弦分)] 降序。"""
    qv = model.encode([query], normalize_embeddings=True)[0]
    scores = vecs @ qv
    idx = np.argsort(scores)[::-1][:RECALL_TOPK]
    return [(int(i), float(scores[i])) for i in idx]


# ================================================================ RRF 融合
def rrf_fuse(*ranked_lists: list[tuple[int, float]], k: int = RRF_K) -> list[tuple[int, float]]:
    """RRF 融合:score(d) = Σ 1/(k + rank_i(d))。不比分数,只比排名。

    为什么不用加权平均?两路分数体系不同(余弦 0~1,BM25 十几分),直接加权是玄学。
    RRF 只看名次,"双路都进前列"的文档分最高 —— 正是"语义+关键词双重保险"。
    """
    rrf: dict[int, float] = {}
    for ranked in ranked_lists:
        for rank, (idx, _) in enumerate(ranked, start=1):
            rrf[idx] = rrf.get(idx, 0.0) + 1.0 / (k + rank)
    return sorted(rrf.items(), key=lambda x: -x[1])[:RECALL_TOPK]


# ================================================================ 第二段:Cross-Encoder 重排
def rerank(query: str, candidates: list[tuple[int, float]], chunks: list[dict]) -> list[tuple[int, float]]:
    """Cross-Encoder 精排:问题与块拼在一起过模型,逐对出相关性分。

    bi-encoder(召回)像"相亲看证件照",cross-encoder(精排)像"面对面聊 10 分钟":
    信息交互充分所以准,但每对都要过模型所以慢 —— 因此只喂 Top-20,不碰全库。
    """
    try:
        from sentence_transformers import CrossEncoder
        print(f"[重排] 加载 {RERANK_MODEL}(首次运行自动下载,大小视模型而定)…")
        ce = CrossEncoder(RERANK_MODEL)
        pairs = [(query, chunks[i]["text"]) for i, _ in candidates]
        scores = ce.predict(pairs)
        resorted = sorted(
            [(candidates[i][0], float(s)) for i, s in enumerate(scores)], key=lambda x: -x[1]
        )
        return resorted[:FINAL_TOPK]
    except Exception as e:                       # 模型缺失/下载失败/离线:降级为不做精排
        print(f"[提示] 重排不可用({type(e).__name__}),已跳过精排,返回召回结果。")
        print("       离线可加 --no-rerank;或设 RAG_RERANK_MODEL 指向本地/更小的模型。")
        return candidates[:FINAL_TOPK]


# ================================================================ 三模式统一入口
def run(query: str, mode: str, use_rerank: bool, chunks: list[dict], vecs=None, model=None) -> list[tuple[float, dict]]:
    bm = bm25_search(query, chunks)
    vec = vector_search(query, chunks, vecs, model) if (vecs is not None and model is not None) else []

    if mode == "vector":
        fused = vec[:RECALL_TOPK]
    elif mode == "bm25":
        fused = bm[:RECALL_TOPK]
    else:  # hybrid
        fused = rrf_fuse(vec, bm)[:RECALL_TOPK]

    if use_rerank and len(fused) > FINAL_TOPK:
        fused = rerank(query, fused, chunks)
    else:
        fused = fused[:FINAL_TOPK]

    return [(s, chunks[i]) for i, s in fused]


def print_hits(title: str, hits: list[tuple[float, dict]]) -> None:
    print(f"\n  {title}")
    for s, c in hits:
        print(f"    [{s:>8.3f}] {c['source']} | {c['text'][:42]}…")


def main() -> None:
    ap = argparse.ArgumentParser(description="混合检索+重排演示")
    ap.add_argument("query", nargs="*", help="查询语句")
    ap.add_argument("--mode", choices=["hybrid", "vector", "bm25"], default="hybrid")
    ap.add_argument("--no-rerank", action="store_true", help="跳过 Cross-Encoder 重排")
    args = ap.parse_args()
    query = " ".join(args.query).strip()

    chunks = load_chunks()
    # 只有"向量/混合检索"才需要 Embedding 模型;纯 BM25 模式零模型、纯离线可跑
    need_model = not query or args.mode != "bm25"
    model = vecs = None
    if need_model:
        from sentence_transformers import SentenceTransformer
        print(f"[模型] 加载 {EMBED_MODEL} …")
        model = SentenceTransformer(EMBED_MODEL)
        vecs = model.encode([c["text"] for c in chunks], normalize_embeddings=True, show_progress_bar=False)
        vecs = np.asarray(vecs, dtype=np.float32)
        print(f"[索引] {len(chunks)} 块就绪,向量维度 {vecs.shape[1]}")

    if not query:
        # 三模式对比演示:直观看到"型号查询纯向量翻车、混合检索救回来"
        print("\n" + "=" * 74)
        print("三模式对比演示(注意 ZX-450B 型号查询在纯向量模式下的表现)")
        print("=" * 74)
        for q in ["ZX-450B 怎么保修?", "报销上限是多少?"]:
            print(f"\nQ: {q}")
            for m, name in [("vector", "纯向量"), ("bm25", "纯BM25"), ("hybrid", "混合+RRF")]:
                hits = run(q, m, use_rerank=False, chunks=chunks, vecs=vecs, model=model)
                print_hits(f"{name}({m})", hits)
        print("\n💡 结论:纯向量分不清型号、纯 BM25 吃不懂改写;混合+RRF 双路保险。")
        print("   加 --no-rerank 之外再跑默认参数,可观察 Cross-Encoder 精排的排序变化。")
        return

    hits = run(query, args.mode, use_rerank=not args.no_rerank, chunks=chunks, vecs=vecs, model=model)
    print(f"\n[结果] mode={args.mode} rerank={'off' if args.no_rerank else 'on'} 「{query}」")
    for s, c in hits:
        print(f"  [{s:>8.3f}] {c['source']} | {c['text'][:52]}…")


if __name__ == "__main__":
    main()
