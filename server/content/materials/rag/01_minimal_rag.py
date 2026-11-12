#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
01_minimal_rag.py —— 你的第一个 RAG(纯离线,零 API 依赖)
================================================================
教学目标:用 150 行代码跑通 RAG 的"检索侧心脏",看懂三件事:
  ① 文档如何被切成块(chunk)
  ② 块如何被编码成向量并按相似度排序(TF-IDF + 余弦,概念与 Embedding 一致)
  ③ 检索结果如何被拼装成给 LLM 的 Prompt

为什么用 TF-IDF 而不是神经网络模型?
  —— 共享向量表示与相似度计算的流程，但 TF-IDF 不具备相同语义能力(文本→向量→相似度),但零下载、毫秒级,先把骨架看透,
     第 02 号代码再把 TF-IDF 换成真正的语义 Embedding,你会直观感受到升级。

运行:python code/01_minimal_rag.py "年假有几天?"
     python code/01_minimal_rag.py            # 不带参数进入交互模式
依赖: pip install jieba numpy
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

# Windows 控制台默认 GBK,直接输出 emoji 会抛 UnicodeEncodeError 让脚本崩溃;
# 统一把 stdout/stderr 切到 UTF-8(不支持时保持原样,不影响 mac/Linux)。
for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

import jieba
import numpy as np

# ---------------------------------------------------------------- 配置
KNOWLEDGE_DIR = Path(__file__).parent / "data" / "knowledge"
TOP_K = 3                 # 检索返回前 3 块(生产常见 3~5)
MIN_SCORE = 0.05          # 相似度阈值:低于它视为"没找到",触发拒答(第 7 章概念提前预习)

# 中文停用词:这些词人人都有、没有信息量,过滤掉让"报销""年假"等关键词更突出
STOPWORDS = set(
    "的 了 是 在 我 你 他 她 它 我们 你们 他们 以及 或者 如果 因为 所以 但是 而且 "
    "什么 怎么 如何 哪些 哪个 可以 应该 需要 进行 关于 对于 一个 一直 已经 没有".split()
)


# ================================================================ ① 加载与分块
def load_documents() -> list[dict]:
    """加载 data/knowledge/ 下所有 .txt,返回 [{id, text, source, section}]。

    工程要点(第 4 章会展开):
    - 真实项目里这一步叫"解析":PDF/Word → 纯文本
    - 每个块必须带元数据(来源/章节),否则第 7 章的"引用溯源"无从谈起
    """
    docs = []
    for fp in sorted(KNOWLEDGE_DIR.glob("*.txt")):
        text = fp.read_text(encoding="utf-8")
        # 教学简化:按空行(段落边界)切块。真实项目用递归字符切分/语义切分(第 4 章)
        for i, para in enumerate(p.strip() for p in text.split("\n\n")):
            if len(para) < 10:      # 太短的残段(标题行等)跳过
                continue
            docs.append({
                "id": f"{fp.stem}#{i}",
                "text": para,
                "source": fp.name,          # 元数据:文件来源
                "section": para[:12],       # 元数据:首行当章节名(教学简化)
            })
    return docs


# ================================================================ ② 向量化(TF-IDF)
def tokenize(text: str) -> list[str]:
    """中文分词 + 去停用词。BM25/TF-IDF 这类词袋模型的第一步都是分词。"""
    return [w for w in jieba.cut(text) if w.strip() and w not in STOPWORDS]


def build_tfidf(docs: list[dict]) -> tuple[np.ndarray, list[str]]:
    """把所有块编成 TF-IDF 矩阵。

    TF-IDF 直觉(和 Embedding 同构,只是"语义"换成"词频统计"):
      - 一个词在这块里出现越多(TF 高)→ 越代表这块的主题
      - 一个词在所有块里越少见(IDF 高)→ 区分度越高("的"没用,"报销"有用)
    """
    # 词表:所有块出现过的词
    vocab = sorted({w for d in docs for w in tokenize(d["text"])})
    w2i = {w: i for i, w in enumerate(vocab)}
    N = len(docs)

    # DF:包含该词的文档数,用于 IDF
    df = np.zeros(len(vocab))
    token_lists = [tokenize(d["text"]) for d in docs]
    for toks in token_lists:
        for w in set(toks):
            df[w2i[w]] += 1
    idf = np.log((N + 1) / (df + 1)) + 1          # 平滑 IDF

    # TF-IDF 矩阵(N 块 × V 词),每行做 L2 归一化 → 余弦相似度 = 点积
    mat = np.zeros((N, len(vocab)))
    for r, toks in enumerate(token_lists):
        for w in toks:
            mat[r, w2i[w]] += 1
    mat = mat * idf
    norms = np.linalg.norm(mat, axis=1, keepdims=True)
    norms[norms == 0] = 1e-9
    return mat / norms, vocab


def embed_query(query: str, vocab: list[str]) -> np.ndarray:
    """把查询编成与文档同一空间的向量(同一把尺子,第 5 章纪律)。"""
    w2i = {w: i for i, w in enumerate(vocab)}
    v = np.zeros(len(vocab))
    for w in tokenize(query):
        if w in w2i:
            v[w2i[w]] += 1
    n = np.linalg.norm(v)
    return v / n if n > 0 else v


# ================================================================ ③ 检索
def search(question: str, mat: np.ndarray, docs: list[dict], vocab: list[str]) -> list[tuple[float, dict]]:
    """余弦相似度打分 → 降序取 Top-K。这 5 行就是整个"向量检索"。"""
    q = embed_query(question, vocab)
    scores = mat @ q                      # 归一化后,点积 == 余弦相似度
    ranked = sorted(zip(scores, docs), key=lambda x: -x[0])
    return ranked[:TOP_K]


# ================================================================ ④ 组装 Prompt
def build_prompt(question: str, hits: list[tuple[float, dict]]) -> str:
    """把检索块拼进 Prompt —— RAG 的"Augmented"一步。

    注意四件套(第 7 章):角色、强约束(禁止编造/不足则说未提及)、资料注入、输出格式。
    """
    context = "\n".join(
        f"[{i+1}] (来源:{d['source']}) {d['text']}" for i, (s, d) in enumerate(hits)
    )
    return f"""你是公司制度问答助手。请严格依据下方【资料】回答;
资料中未找到的信息,回答"资料中未提及",绝不编造;
每个论断后标注来源编号,如[1]。

【资料】
{context}

【问题】{question}"""


# ================================================================ 主流程
def demo(question: str) -> None:
    print("=" * 62)
    print("STEP 1  加载并分块知识库")
    docs = load_documents()
    print(f"  共加载 {len(docs)} 个文档块:")
    for d in docs[:4]:
        print(f"    - {d['id']}: {d['text'][:28]}…")
    if len(docs) > 4:
        print(f"    …(共 {len(docs)} 块)")

    print("\nSTEP 2  TF-IDF 向量化")
    mat, vocab = build_tfidf(docs)
    print(f"  词表大小 {len(vocab)} 词,矩阵形状 {mat.shape}(块数 × 词数)")

    print(f"\nSTEP 3  检索:「{question}」")
    hits = search(question, mat, docs, vocab)
    for score, d in hits:
        flag = "✅ 命中" if score >= MIN_SCORE else "⚠️ 得分低(可能没找到)"
        print(f"  [{score:.3f}] {flag}  {d['source']} | {d['text'][:40]}…")

    print("\nSTEP 4  组装 Prompt(这就是发给 LLM 的最终输入)")
    print("-" * 62)
    if hits and hits[0][0] >= MIN_SCORE:
        print(build_prompt(question, hits))
        print("-" * 62)
        print("💡 把上面这段 Prompt 丢给任何 LLM,它就会基于资料作答并标注来源。")
        print("   第 02 号代码把 TF-IDF 换成语义模型;第 04 号代码接上真正的 LLM。")
    else:
        print("⚠️ 检索得分全部过低 —— 这就是第 7 章要讲的『拒答场景』:")
        print("   生产系统此时应返回『资料中未提及』,而不是让 LLM 硬答(防幻觉)。")


if __name__ == "__main__":
    q = " ".join(sys.argv[1:]) if len(sys.argv) > 1 else None
    if not q:
        print("用法: python code/01_minimal_rag.py \"你的问题\"\n")
        q = input("或直接输入问题 > ").strip()
    if q:
        demo(q)
