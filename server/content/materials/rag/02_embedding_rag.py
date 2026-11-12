#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
02_embedding_rag.py —— 语义检索版 RAG(01 号的正式升级)
================================================================
教学目标:看清 01 → 02 的本质变化 —— 把"词频统计(TF-IDF)"换成"语义向量(Embedding)":

  01 号(关键词匹配):"报销"和"差旅费用"词不重叠 → 召回失败
  02 号(语义向量)  :"报销"和"差旅费用"意思相近 → 向量距离近 → 召回成功

本脚本用同一份知识库、同一个 Prompt 模板,只换"编码方式",
你可以在同一批查询上直观对比两代系统的差异。

依赖:
  pip install sentence-transformers numpy jieba
首次运行会自动下载中文模型 bge-small-zh-v1.5(~100MB),之后离线可用。
国内下载慢:设置环境变量 HF_ENDPOINT=https://hf-mirror.com

运行:python code/02_embedding_rag.py "报销上限是多少?"
     python code/02_embedding_rag.py            # 不带参数进入演示模式(自动跑对比查询)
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
MODEL_NAME = os.getenv("RAG_EMBED_MODEL", "BAAI/bge-small-zh-v1.5")    # 轻量中文模型,CPU 即可跑;生产推荐 bge-m3(见第 5 章)
TOP_K = 3
MIN_SCORE = 0.35                          # 语义相似度阈值:低于它触发拒答(第 7 章)

# 演示查询:前两条故意用"词不重叠"的问法,验证语义检索对 TF-IDF 的碾压
DEMO_QUERIES = [
    "报销上限是多少?",        # 文档里写的是"差旅费用标准",没有"上限"二字
    "请假要走什么流程?",      # 文档里是"休假申请",词几乎不重叠
    "ZX-450B 怎么保修?",      # 型号类查询:向量的弱项,第 6 章混合检索的动机
]


def load_chunks() -> list[dict]:
    """加载知识库并按段落分块(与 01 号完全一致,保证对比公平)。"""
    chunks = []
    for fp in sorted(KNOWLEDGE_DIR.glob("*.txt")):
        for i, para in enumerate(p.strip() for p in fp.read_text(encoding="utf-8").split("\n\n")):
            if len(para) < 10:
                continue
            chunks.append({"id": f"{fp.stem}#{i}", "text": para, "source": fp.name})
    return chunks


def get_model():
    """加载中文 Embedding 模型(懒加载:不用到就不下载)。"""
    from sentence_transformers import SentenceTransformer
    print(f"[模型] 正在加载 {MODEL_NAME}(首次运行自动下载 ~100MB)…")
    return SentenceTransformer(MODEL_NAME)


def encode(model, texts: list[str]) -> np.ndarray:
    """批量编码成向量并 L2 归一化。

    纪律(第 5 章):文档向量和查询向量必须同一模型、同样归一化,
    否则余弦相似度无意义 —— "换模型后召回暴跌"多半栽在这里。
    """
    vecs = model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
    return np.asarray(vecs, dtype=np.float32)


def search(question: str, chunk_vecs: np.ndarray, chunks: list[dict], model) -> list[tuple[float, dict]]:
    """余弦相似度检索(归一化后 = 点积)。10 万块以内暴力扫描完全够用(第 5.4 节)。"""
    qv = encode(model, [question])[0]
    scores = chunk_vecs @ qv
    ranked = sorted(zip(scores.tolist(), chunks), key=lambda x: -x[0])
    return ranked[:TOP_K]


def build_prompt(question: str, hits: list[tuple[float, dict]]) -> str:
    """与 01 号一致的四件套 Prompt:角色/强约束/资料注入/输出格式。"""
    context = "\n".join(f"[{i+1}] (来源:{d['source']}) {d['text']}" for i, (s, d) in enumerate(hits))
    return f"""你是公司制度问答助手。请严格依据下方【资料】回答;
资料中未找到的信息,回答"资料中未提及",绝不编造;
每个论断后标注来源编号,如[1]。

【资料】
{context}

【问题】{question}"""


def demo(question: str) -> None:
    chunks = load_chunks()
    model = get_model()

    print(f"\n[索引] 编码 {len(chunks)} 个块 …")
    chunk_vecs = encode(model, [c["text"] for c in chunks])
    print(f"[索引] 向量维度 {chunk_vecs.shape[1]},矩阵形状 {chunk_vecs.shape}")

    print(f"\n[检索] 「{question}」")
    hits = search(question, chunk_vecs, chunks, model)
    for score, c in hits:
        flag = "✅" if score >= MIN_SCORE else "⚠️ 低于阈值(拒答候选)"
        print(f"  [{score:.3f}] {flag} {c['source']} | {c['text'][:44]}…")

    print("\n[Prompt] 组装结果:")
    print("-" * 62)
    if hits and hits[0][0] >= MIN_SCORE:
        print(build_prompt(question, hits))
    else:
        print("⚠️ 所有候选低于阈值 → 生产系统直接返回『资料中未提及』,不进 LLM。")
    print("-" * 62)


def compare_mode() -> None:
    """演示模式:同一批查询,对比 TF-IDF(01)与语义向量(02)的 Top-1。"""
    from jieba import cut as jcut

    chunks = load_chunks()
    model = get_model()
    chunk_vecs = encode(model, [c["text"] for c in chunks])

    # 轻量 TF-IDF 对照组(为对比临时实现,与 01 号原理一致)
    vocab = sorted({w for c in chunks for w in jcut(c["text"]) if w.strip()})
    w2i = {w: i for i, w in enumerate(vocab)}
    mat = np.zeros((len(chunks), len(vocab)))
    for r, c in enumerate(chunks):
        for w in jcut(c["text"]):
            if w in w2i:
                mat[r, w2i[w]] += 1
    norms = np.linalg.norm(mat, axis=1, keepdims=True); norms[norms == 0] = 1e-9
    mat = mat / norms

    print("\n" + "=" * 74)
    print("对比实验:同一查询,TF-IDF(01 号)vs 语义向量(02 号)的 Top-1 命中")
    print("=" * 74)
    for q in DEMO_QUERIES:
        # 语义
        sem = search(q, chunk_vecs, chunks, model)[0]
        # TF-IDF
        qv = np.zeros(len(vocab))
        for w in jcut(q):
            if w in w2i:
                qv[w2i[w]] += 1
        n = np.linalg.norm(qv);  qv = qv / n if n > 0 else qv
        kw_scores = mat @ qv
        kw_idx = int(np.argmax(kw_scores))
        kw = (float(kw_scores[kw_idx]), chunks[kw_idx])

        print(f"\nQ: {q}")
        print(f"  关键词(TF-IDF): [{kw[0]:.3f}] {kw[1]['text'][:44]}…")
        print(f"  语义向量(Embed): [{sem[0]:.3f}] {sem[1]['text'][:44]}…")
    print("\n💡 观察:问法与文档用词不重叠时,关键词路线分低且容易错;语义路线稳。")
    print("   但『ZX-450B』这种型号查询是向量的弱项 —— 这正是第 6 章混合检索的动机。")


if __name__ == "__main__":
    args = " ".join(sys.argv[1:]).strip()
    if args:
        demo(args)
    else:
        print("未指定查询,进入对比演示模式(共 3 条查询)…")
        compare_mode()
        print("\n也可以指定查询: python code/02_embedding_rag.py \"年假有几天?\"")
