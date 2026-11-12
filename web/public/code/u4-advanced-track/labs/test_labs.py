"""Semantic checks for numerical examples and fixture isolation (stdlib unittest)."""
import unittest
from rag_eval import evaluate, SAMPLE
from memory_budget import kv_bytes
from cost_report import cost_per_million
from qa_service import retrieve
from rl_pipeline import simulate


class LabChecks(unittest.TestCase):
    def test_retrieval_denominators(self):
        result=evaluate(SAMPLE)
        self.assertEqual(result["retrieval_denominator"],2)
        self.assertEqual(result["hit_at_k"],1)
        self.assertEqual(result["recall_at_k"],.75)
        self.assertEqual(result["mrr_at_k"],.75)
        self.assertEqual(result["refusal_confusion"]["answerable_refused"],1)

    def test_no_answer_questions_do_not_make_up_retrieval_score(self):
        result=evaluate([SAMPLE[2]])
        self.assertIsNone(result["hit_at_k"])
        self.assertEqual(result["refusal_confusion"]["unanswerable_refused"],1)

    def test_duplicate_ranking_is_rejected(self):
        with self.assertRaises(ValueError):evaluate([{**SAMPLE[0],"retrieved":["a","a"]}])

    def test_kv_uses_kv_heads_and_binary_units(self):
        self.assertEqual(kv_bytes(32,8,128,2,4096,16),8*2**30)

    def test_measured_cost_is_not_double_discounted(self):
        self.assertEqual(cost_per_million(12,2400000),5)
        self.assertAlmostEqual(cost_per_million(12,2400000,.7),7.14285714)
        with self.assertRaises(ValueError):cost_per_million(12,0)

    def test_fixture_never_returns_another_tenant_document(self):
        self.assertTrue(retrieve("deployment schedule","a")["refused"])
        self.assertEqual(retrieve("deployment schedule","b")["citations"],["b-1"])
        self.assertEqual(retrieve("GPU","a")["citations"],["a-1"])

    def test_bounded_simulation_exposes_backpressure(self):
        result=simulate(ticks=40,capacity=2,learn_every=4)
        self.assertLessEqual(result["pending"],2)
        self.assertGreater(result["producer_backpressure"],0)


if __name__=="__main__":unittest.main()
