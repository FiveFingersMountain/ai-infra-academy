"""Offline retrieval evaluation. No API key, network or third-party dependencies.

JSON schema: [{"id":"q1", "relevant":["a","b"], "retrieved":["x","a"],
               "answerable":true, "refused":false}]
No-answer questions are evaluated separately from retrieval metrics.
"""
import argparse
import json
from pathlib import Path

SAMPLE = [
    {"id": "q1", "relevant": ["a", "b"], "retrieved": ["x", "a", "z"], "answerable": True, "refused": False},
    {"id": "q2", "relevant": ["c"], "retrieved": ["c", "x"], "answerable": True, "refused": True},
    {"id": "q3", "relevant": [], "retrieved": ["x"], "answerable": False, "refused": True},
]


def evaluate(rows, k=3):
    if k < 1 or not rows:
        raise ValueError("Provide non-empty rows and k >= 1")
    seen, hits, recalls, reciprocal, details = set(), [], [], [], []
    confusion = {"answerable_answered": 0, "answerable_refused": 0,
                 "unanswerable_answered": 0, "unanswerable_refused": 0}
    for row in rows:
        if row["id"] in seen:
            raise ValueError("Duplicate query id")
        seen.add(row["id"])
        if not isinstance(row["answerable"], bool) or not isinstance(row["refused"], bool):
            raise ValueError("answerable/refused must be booleans")
        relevant = set(row["relevant"])
        retrieved = row["retrieved"]
        if len(set(retrieved)) != len(retrieved):
            raise ValueError("Retrieved IDs must be unique")
        if row["answerable"] != bool(relevant):
            raise ValueError("Answerable questions need relevance labels; no-answer questions need none")
        key = ("answerable" if row["answerable"] else "unanswerable") + ("_refused" if row["refused"] else "_answered")
        confusion[key] += 1
        detail = {"id": row["id"], "refusal_category": key}
        if relevant:
            top = retrieved[:k]
            found = len(relevant.intersection(top))
            rank = next((i for i, doc in enumerate(top, 1) if doc in relevant), None)
            hit, recall, rr = int(found > 0), found / len(relevant), 1 / rank if rank else 0
            hits.append(hit); recalls.append(recall); reciprocal.append(rr)
            detail.update(hit=hit, recall=recall, reciprocal_rank=rr)
        details.append(detail)
    mean = lambda values: sum(values) / len(values) if values else None
    return {"k": k, "queries": len(rows), "retrieval_denominator": len(hits),
            "hit_at_k": mean(hits), "recall_at_k": mean(recalls), "mrr_at_k": mean(reciprocal),
            "refusal_confusion": confusion, "per_query": details,
            "note": "Demonstration data only. Retrieval success does not prove answer correctness."}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path)
    parser.add_argument("--k", type=int, default=3)
    args = parser.parse_args()
    rows = json.loads(args.input.read_text(encoding="utf-8")) if args.input else SAMPLE
    print(json.dumps(evaluate(rows, args.k), ensure_ascii=False, indent=2))
