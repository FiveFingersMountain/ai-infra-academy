# mini_rag.py —— 最小 RAG：分块 + 关键词检索 + 引用 + 拒答
# 用法：python mini_rag.py；改 DOCS 为你的资料即可
import re

DOCS = [
    {"page": "p3", "text": "年假：入职满一年起每年 5 天，满三年 10 天；具体几天以人力答复为准。"},
    {"page": "p5", "text": "报销：差旅报销上限 8000 元/月，需附发票。"},
    {"page": "p7", "text": "考勤：每月迟到累计 3 次需书面说明。"},
]

def tokenize(t):
    # 中文按单字切、英文数字按词切；入门版够用，生产用 BM25 / Embedding
    return re.findall(r"[\u4e00-\u9fff]|[a-zA-Z0-9]+", t.lower())

def score(query, doc):
    q = set(tokenize(query)); d = set(tokenize(doc))
    hits = len(q & d)
    return hits / (len(q) or 1)  # 命中率：0~1

def ask(query, topk=1, threshold=0.3):
    scored = sorted(((score(query, c["text"]), c) for c in DOCS),
                    key=lambda x: x[0], reverse=True)  # 只按分数排序，同分保持原顺序
    best, doc = scored[0]
    if best < threshold:
        return "这个问题资料里没有相关内容。", []
    return doc["text"], [doc["page"]]

if __name__ == "__main__":
    for q in ["年假有几天", "报销上限", "食堂在哪"]:
        ans, refs = ask(q)
        print(f"Q: {q}\nA: {ans}\n引用: {refs}\n")
