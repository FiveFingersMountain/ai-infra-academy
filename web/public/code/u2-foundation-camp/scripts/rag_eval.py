# rag_eval.py —— 用 3 条小样本把评测口径算一遍
# 用法：python rag_eval.py
SAMPLE = [
    {"q": "年假有几天", "docs": ["政策：年假 5 天起", "制度：考勤"], "expected": ["年假 5 天起"]},
    {"q": "报销上限",   "docs": ["制度：考勤", "政策：报销上限 8000"], "expected": ["报销上限 8000"]},
    {"q": "怎么用打印机", "docs": ["政策：年假", "制度：考勤"], "expected": []},   # 不该答
]

def evaluate(items):
    hits = mrr = refusals = bad_answer = 0
    for it in items:
        expected = set(it["expected"])
        top = it["docs"][:1]
        if not expected and not top:            # 不该答且拒了 ✓
            refusals += 1
        elif expected and top and top[0] in expected:   # 该答且命中 ✓
            hits += 1; mrr += 1.0
        else:                                   # 该答没答对 / 不该答却答了 ✗
            bad_answer += 1
    n = len(items)
    print(f"Hit@1 = {hits/n:.0%}   MRR = {mrr/n:.2f}   正确拒答 = {refusals}/{n}")
    print("结论：分母是查询总数；‘不该答却答了’按坏样本单独记，不看检索分数")

if __name__ == "__main__":
    evaluate(SAMPLE)
