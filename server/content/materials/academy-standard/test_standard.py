"""Behavioral tests for teaching methods, boundaries and loopback HTTP."""
import copy
import hashlib
import json
from pathlib import Path
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from unittest.mock import patch
from lab_core import (chunks,retrieve,rrf,rag,inference,foundation,queue_trace,system,allocate,
                      platform,train_linear,training,topological,planning,research,enterprise,experiments,prefill_competition,
                      vector_retrieve,update_index)
from live_probe import missing,origin,probe

ROOT=Path(__file__).resolve().parent
def data():return json.loads((ROOT/'inputs.json').read_text(encoding='utf-8'))


class RetrievalTests(unittest.TestCase):
    def test_cosine_normalization_and_acl_before_vector_ranking(self):
        docs=[{'id':'a','tenant':'a','text':'alpha beta'},{'id':'secret','tenant':'b','text':'alpha'}]
        rows=vector_retrieve(docs,'alpha beta','a')
        self.assertEqual([r['id'] for r in rows],['a']);self.assertAlmostEqual(rows[0]['cosine'],1)
        self.assertEqual(vector_retrieve(docs,'unseen','a'),[])
    def test_incremental_replace_delete_and_tenant_boundary(self):
        docs=[{'id':'same','tenant':'a','text':'old'},{'id':'same','tenant':'b','text':'secret'},{'id':'remove','tenant':'a','text':'retired'}]
        after=update_index(docs,[{'id':'same','tenant':'a','text':'new'}],[('a','remove')])
        self.assertEqual({(d['tenant'],d['id']):d['text'] for d in after},{('a','same'):'new',('b','same'):'secret'})
        self.assertEqual(docs[0]['text'],'old')
    def test_chunk_offsets_cover_original_without_inventing_characters(self):
        text='abcdefghijklmnopqrstuvwxyz';rows=chunks(text,10,3)
        self.assertEqual({i for r in rows for i in range(r['start'],r['end'])},set(range(len(text))))
        self.assertTrue(all(r['text']==text[r['start']:r['end']] for r in rows))
    def test_bad_overlap_is_rejected(self):
        with self.assertRaises(ValueError):chunks('abc',3,3)
    def test_acl_is_applied_before_topk_even_when_private_doc_is_best(self):
        docs=[{'id':'private','tenant':'b','text':'needle needle needle'},{'id':'visible','tenant':'a','text':'needle'}]
        self.assertEqual([r['id'] for r in retrieve(docs,'needle','a',1)],['visible'])
    def test_archived_version_cannot_override_current(self):
        self.assertNotIn('a-old',[r['id'] for r in retrieve(data()['documents'],'年假','a')])
    def test_unknown_question_is_not_answered_with_a_nearby_fact(self):
        result=rag(data());row=next(q for q in result['evaluate']['requests'] if q['question_id']=='q5')
        self.assertEqual(row['answer'],'UNKNOWN');self.assertIsNone(row['citation'])
    def test_all_fixture_questions_and_refusal_denominators_are_retained(self):
        r=rag(data())['evaluate'];self.assertEqual(r['all_attempts'],6);self.assertEqual(r['relevant_question_denominator'],4)
        self.assertEqual(r['quality_passed'],6);self.assertEqual(r['unauthorized_results'],0)
    def test_rrf_uses_rank_not_unrelated_raw_scores(self):
        r=rrf([['a','b'],['b','a']],10);self.assertAlmostEqual(r[0]['score'],1/11+1/12)
        with self.assertRaises(ValueError):rrf([['a']],0)


class InferenceTests(unittest.TestCase):
    def test_kv_grows_with_length_and_inflight(self):
        a=data();b=copy.deepcopy(a);b['model']['inflight']*=2
        self.assertEqual(inference(b)['memory']['raw_kv_bytes'],2*inference(a)['memory']['raw_kv_bytes'])
    def test_page_tail_waste_is_not_free_capacity(self):
        p=inference(data())['pages'];self.assertEqual(p['allocated_tokens'],96);self.assertEqual(p['tail_waste_tokens'],45)
    def test_higher_model_throughput_can_increase_short_wait(self):
        small,large=prefill_competition(4),prefill_competition(16)
        self.assertGreater(large['work_units_s'],small['work_units_s'])
        self.assertGreater(large['short_wait_to_first_text_s'],small['short_wait_to_first_text_s'])
        self.assertEqual(sum(r['prefill_units'] for r in large['trace']),64)
    def test_prefix_identity_includes_tenant_and_exact_input(self):
        rows=inference(data())['prefix']['events'];self.assertEqual([r['hit'] for r in rows],[False,True,False,False])
    def test_quantization_arithmetic_does_not_mark_quality_passed(self):
        q=inference(data())['quant'];self.assertEqual(q['theoretical_weight_bytes']['4']*4,q['theoretical_weight_bytes']['16'])
        self.assertEqual(q['quality'],'not-evaluated')
    def test_speculation_has_a_slowdown_region(self):
        r=inference(data())['speculate']['variants'];self.assertLess(r[0]['expected_speedup'],1);self.assertGreater(r[1]['expected_speedup'],1)


class ServiceTests(unittest.TestCase):
    def test_real_readiness_failure_does_not_imply_dead_process(self):
        r=foundation(data());self.assertEqual([x['status'] for x in r['probes']['responses']],[200,503,200])
        self.assertEqual(r['rollback']['candidate']['status'],503);self.assertEqual(r['rollback']['rolled_back']['status'],200)
        self.assertEqual(len(r['observe']['logs']),6)
    def test_queue_keeps_rejections_in_all_attempts(self):
        r=queue_trace([0,.01,.02,.03],service_s=1,max_inflight=2)
        self.assertEqual(len(r),4);self.assertEqual(sum(x['status']=='rejected' for x in r),2)
    def test_gateway_budget_and_bounded_attempts(self):
        r=system(data())['gateway']['requests'];self.assertEqual([x['attempts'] for x in r],[1,2,0])
        d=data();d['gateway_requests'][1]['deadline_ms']=15
        row=system(d)['gateway']['requests'][1];self.assertEqual(row['attempts'],1);self.assertEqual(row['reason'],'total deadline')
    def test_quota_is_distinct_from_available_capacity(self):
        r=allocate(data()['jobs'],2,{'a':1,'b':2})
        self.assertEqual([x['status'] for x in r],['allocated','quota-rejected','allocated','pending'])
        self.assertTrue(all(x['available_after']>=0 for x in r))
    def test_resource_time_does_not_invent_a_cloud_price(self):
        r=platform(data())['cost'];self.assertEqual(r['allocated_device_seconds'],180);self.assertIsNone(r['price'])


class TrainingTests(unittest.TestCase):
    def test_uneven_shards_need_sample_weighting(self):
        r=training(data())['gradient'];self.assertAlmostEqual(r['weighted_mean'],r['full_batch_mean']);self.assertNotEqual(r['weighted_mean'],r['unweighted_rank_mean'])
    def test_cpu_resume_matches_continuous_and_does_not_claim_gpu_determinism(self):
        r=training(data())['checkpoint'];self.assertTrue(r['exact_match']);self.assertFalse(r['gpu_determinism_proven'])
    def test_changed_data_cannot_reuse_checkpoint(self):
        state=train_linear([(1.,3.)],3)
        with self.assertRaises(ValueError):train_linear([(1.,4.)],3,state)
    def test_large_logits_stay_finite(self):
        r=training(data())['precision'];self.assertAlmostEqual(sum(r['stable_softmax']),1);self.assertFalse(r['npu_precision_support_verified'])
    def test_zero_variance_and_stale_policy_are_rejected(self):
        groups=training(data())['rollout']['groups'];self.assertEqual([g['accepted'] for g in groups],[False,True,False]);self.assertIsNone(groups[0]['advantages'])


class EvidenceTests(unittest.TestCase):
    def test_missing_prerequisite_and_cycles_are_not_a_valid_plan(self):
        with self.assertRaises(ValueError):topological([{'id':'a','requires':['b']},{'id':'b','requires':['a']}])
        with self.assertRaises(ValueError):topological([{'id':'a','requires':['missing']}])
    def test_timebox_and_dependency_order(self):
        p=planning(data());self.assertTrue(all(w['hours']<=6 for w in p['plan']['weeks']))
        order=p['plan']['order'];self.assertLess(order.index('python'),order.index('project'))
    def test_infeasible_large_task_must_be_split(self):
        d=data();d['learning_tasks'][0]['hours']=10
        with self.assertRaises(ValueError):planning(d)
    def test_evidence_completeness_does_not_certify_ability(self):
        r=planning(data())['evidence'];self.assertFalse(r['human_ability_certified']);self.assertTrue(r['missing'])
    def test_paired_analysis_is_reproducible_not_hardware_evidence(self):
        a=research(data());b=research(data());self.assertEqual(a['milestone'],b['milestone']);self.assertIsNone(a['hypothesis']['hardware_claim'])
    def test_enterprise_gate_cannot_approve_missing_evidence(self):
        r=enterprise(data())['acceptance'];self.assertFalse(r['approved']);self.assertTrue(all(g['missing'] for g in r['gates']))
    def test_all_course_dispatches_are_distinct_and_complete(self):
        expected={'rag':8,'u2':7,'p1':9,'p2':7,'p3':7,'p4':7,'g2':4,'u3':7,'g1':5,'u1':5,'u4':4,'fieldguide':10,'b1':3}
        for sku,count in expected.items():self.assertEqual(len(experiments(sku,data())),count,sku)


class LiveBoundaryTests(unittest.TestCase):
    def test_unbound_profile_never_executes(self):
        r=probe({'kind':'chat','base_url':'REPLACE'},False)
        self.assertFalse(r['executed']);self.assertFalse(r['hardware_verified']);self.assertTrue(r['missing'])
    def test_plan_does_not_make_network_calls(self):
        p={'kind':'http','base_url':'http://127.0.0.1:1'}
        with patch('urllib.request.build_opener',side_effect=AssertionError('network call')):
            self.assertEqual(probe(p,False)['status'],'ready-to-probe')
    def test_embedded_credentials_and_v1_path_are_rejected(self):
        for url in ['http://secret:key@localhost','http://localhost/v1','file:///tmp/a']:
            with self.assertRaises(ValueError):origin({'base_url':url})
    def test_real_http_capability_probe_and_redirect_are_not_hardware_acceptance(self):
        class Handler(BaseHTTPRequestHandler):
            def log_message(self,*args):pass
            def do_GET(self):
                if self.path=='/healthz':self.send_response(302);self.send_header('Location','http://127.0.0.1:1/leak')
                else:self.send_response(503)
                self.end_headers()
        server=ThreadingHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            r=probe({'kind':'http','base_url':f'http://127.0.0.1:{server.server_port}'},True)
            self.assertEqual([x['status'] for x in r['requests']],[302,503]);self.assertFalse(r['deployment_or_hardware_validated'])
        finally:server.shutdown();server.server_close();thread.join()


if __name__=='__main__':unittest.main()
