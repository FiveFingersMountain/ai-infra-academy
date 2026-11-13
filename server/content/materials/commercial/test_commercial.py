"""Meaningful numerical, transport, isolation and evidence boundary checks."""
import copy,json,subprocess,sys,tempfile,unittest
from pathlib import Path
from operations import run,register

class CommercialBoundaries(unittest.TestCase):
    def test_partial_recall_is_not_hit_rate(self):
        r=run('evaluate',{'questions':[{'id':'q','relevant':['a','b'],'retrieved':['a'],'allowed':['a','b'],'answer':'yes','expected':'yes'}]})
        self.assertEqual(r['recall'],.5);self.assertEqual(r['hit_rate'],1);self.assertEqual(r['mrr'],1)

    def test_refusal_cases_not_added_to_retrieval_denominator(self):
        r=run('evaluate',{'questions':[{'id':'q','relevant':[],'retrieved':[],'allowed':[],'answer':'UNKNOWN','expected':'UNKNOWN'}]})
        self.assertIsNone(r['recall']);self.assertEqual(r['all_attempts'],1);self.assertEqual(r['quality_passed'],1)

    def test_timeout_cannot_be_quality_pass(self):
        r=run('evaluate',{'questions':[{'id':'q','relevant':['a'],'retrieved':['a'],'allowed':['a'],'answer':'yes','expected':'yes','status':'timeout'}]})
        self.assertEqual(r['quality_passed'],0);self.assertEqual(r['failures'],1)

    def test_acl_applied_before_top_k(self):
        r=run('vector',{'tenant':'a','query':'secret policy','tokenizer':'words','k':1,'documents':[{'id':'private','tenant':'b','text':'secret policy'},{'id':'public','tenant':'public','text':'policy'}]})
        self.assertEqual(r['visible_ids'],['public']);self.assertEqual(r['ids'],['public'])

    def test_zero_query_does_not_produce_false_retrieval(self):
        r=run('vector',{'tenant':'a','query':'unseen','tokenizer':'words','documents':[{'id':'d','tenant':'a','text':'policy'}]})
        self.assertEqual(r['query_norm'],0);self.assertEqual(r['ids'],[])

    def test_citation_existence_not_support(self):
        r=run('grounded',{'tenant':'a','citation':'d','field':'limit','proposed':20,'documents':[{'id':'d','tenant':'a','facts':{'limit':10}}]})
        self.assertFalse(r['supported']);self.assertIsNone(r['answer'])

    def test_prefix_partial_and_tenant_separation(self):
        r={'id':'a','tenant':'a','model':'m','template':'t','tokens':[1,2,3,4]}
        result=run('cache',{'block':2,'requests':[r,{**r,'id':'b','tokens':[1,2,9,4]},{**r,'id':'c','tenant':'b'}]})
        self.assertEqual([x['reused_tokens'] for x in result['requests']],[0,2,0]);self.assertFalse(result['radix_tree_executed'])

    def test_sampling_rejects_nonfinite_and_empty(self):
        for logits in [[],[float('nan')],[float('inf')]]:
            with self.assertRaises(ValueError):run('sampling',{'logits':logits,'temperature':1})

    def test_invalid_scheduler_cannot_loop(self):
        for values in [{'decode_units':-1},{'prefill_units':-1},{'budget':0}]:
            with self.assertRaises(ValueError):run('batch',{'budget':4,'unit_seconds':.01,'round_overhead':0,**values})
        r=run('batch',{'budget':4,'prefill_units':0,'decode_units':1,'short_arrival':1,'unit_seconds':.01,'round_overhead':0});self.assertAlmostEqual(r['short_wait_s'],.01)

    def test_decode_counts_toward_budget(self):
        r=run('batch',{'budget':4,'unit_seconds':.01,'round_overhead':.005,'short_arrival':0})
        self.assertTrue(all(t['decode']+t['prefill']<=4 for t in r['trace']))

    def test_invalid_page_shape_rejected(self):
        for p in [{'block':0,'lengths':[1]},{'block':16,'lengths':[-1]}]:
            with self.assertRaises(ValueError):run('pages',p)

    def test_queue_rejects_unsorted_or_negative_work(self):
        for jobs in [[{'id':'a','arrival':1,'duration':1},{'id':'b','arrival':0,'duration':1}],[{'id':'a','arrival':0,'duration':-1}]]:
            with self.assertRaises(ValueError):run('queue',{'jobs':jobs,'max_inflight':2})

    def test_unknown_duration_is_not_zero_cost(self):
        r=run('resources',{'nodes':[1],'quotas':{'a':1},'jobs':[{'id':'j','tenant':'a','devices':1}]})
        self.assertFalse(r['resource_time_complete']);self.assertEqual(r['missing_duration_ids'],['j']);self.assertIsNone(r['price'])

    def test_negative_device_demand_rejected(self):
        with self.assertRaises(ValueError):run('resources',{'nodes':[2],'quotas':{'a':2},'jobs':[{'id':'j','tenant':'a','devices':-1}]})

    def test_known_window_weight_and_counter_reset(self):
        r=run('observe',{'windows':[{'duration':9,'utilization':10,'completed':0},{'duration':1,'utilization':90,'completed':2}],'counter_before':100,'counter_after':5})
        self.assertEqual(r['weighted_utilization'],18);self.assertEqual(r['unweighted_utilization'],50);self.assertIsNone(r['counter_delta']);self.assertFalse(r['bottleneck_proven'])

    def test_fp16_subnormals_and_bf16_precision(self):
        r=run('formats',{'values':[1e-7,1e-8]});self.assertFalse(r['rows'][0]['half_is_zero']);self.assertTrue(r['rows'][1]['half_is_zero'])
        r=run('formats',{'values':[1.001,1.002]});self.assertFalse(r['half_pair_equal']);self.assertTrue(r['bfloat16_pair_equal'])

    def test_collective_dtype_and_missing_rank(self):
        rows=[{'rank':0,'sequence':0,'operation':'all-reduce','shape':[2],'dtype':'float32'},{'rank':1,'sequence':0,'operation':'all-reduce','shape':[2],'dtype':'float16'}]
        self.assertEqual(run('collectives',{'ranks':[0,1],'rows':rows})['first_divergence'],0)
        self.assertEqual(run('collectives',{'ranks':[0,1],'rows':rows[:1]})['divergence'][0]['missing'],[1])

    def test_collective_duplicate_not_silently_overwritten(self):
        row={'rank':0,'sequence':0,'operation':'all-reduce'}
        with self.assertRaises(ValueError):run('collectives',{'ranks':[0],'rows':[row,row]})

    def test_actual_file_corruption_detected(self):
        self.assertFalse(run('storage',{'bytes':128,'corrupt':True})['matches']);self.assertFalse(run('storage',{'bytes':128})['power_loss_durability_verified'])

    def test_actual_socket_truncation_detected(self):
        r=run('network',{'bytes':8192,'send_bytes':2048});self.assertFalse(r['matches']);self.assertEqual(r['received_bytes'],2048);self.assertFalse(r['rdma_tested'])

    def test_evidence_paths_cannot_escape(self):
        for name in ['../outside','..\\outside','C:outside']:
            with self.assertRaises(ValueError):run('evidence',{'files':{name:'text'}})
        with self.assertRaises(ValueError):run('evidence',{'files':{'safe':'text'},'remove':'../outside'})

    def test_tool_approval_and_budget_are_independent(self):
        r=run('tools',{'allowed':['write'],'budget':1,'calls':[{'tool':'write','side_effect':True,'approved':False},{'tool':'write','side_effect':True,'approved':True},{'tool':'write','approved':True}]})
        self.assertEqual([x['reason'] for x in r['calls']],['approval-required',None,'budget-exhausted']);self.assertFalse(r['external_calls_made'])

    def test_graph_requires_source_and_visible_nodes(self):
        r=run('graph',{'tenant':'a','start':'a','nodes':[{'id':'a','tenant':'a'},{'id':'b','tenant':'a'},{'id':'c','tenant':'b'}],'edges':[{'from':'a','to':'b'},{'from':'a','to':'c','source':'d'}]})
        self.assertEqual(r['reachable'],['a']);self.assertEqual(len(r['unsupported_edges']),1)

    def test_role_and_usage_are_not_first_text(self):
        r=run('timeline',{'start':0,'end':2,'completion_tokens':4,'events':[{'time':.1,'role':'assistant'},{'time':1,'text':'abcd'}]})
        self.assertEqual(r['ttft_s'],1);self.assertIsNone(r['estimated_mean_tpot_s']);self.assertFalse(r['per_token_itl_observed'])

    def test_event_gaps_not_token_gaps(self):
        common={'start':0,'end':4,'completion_tokens':6}
        two=run('timeline',{**common,'events':[{'time':1,'text':'abc'},{'time':3,'text':'def'}]});three=run('timeline',{**common,'events':[{'time':1,'text':'ab'},{'time':2,'text':'cd'},{'time':3,'text':'ef'}]})
        self.assertEqual(two['estimated_mean_tpot_s'],three['estimated_mean_tpot_s']);self.assertNotEqual(two['mean_text_event_gap_s'],three['mean_text_event_gap_s'])

    def test_plan_missing_dependencies_not_success(self):
        r=run('plan',{'nodes':[{'id':'review','hours':1,'depends':['undefined']}],'budget_hours':5})
        self.assertFalse(r['schedulable']);self.assertIsNone(r['critical_path_hours'])

    def test_empty_journey_cannot_vacuously_pass(self):
        self.assertFalse(run('journey',{'stages':[],'required':[]})['method_gate_passed'])

    def test_operation_registration_cannot_overwrite(self):
        with self.assertRaises(ValueError):register({'pipeline':lambda _:None})

    def test_failed_runner_preserves_raw_error(self):
        with tempfile.TemporaryDirectory(prefix='academy-runner-test-') as folder:
            root=Path(folder);spec={'uid':'invalid-case','operation':'timeline','cases':[{'id':'fault','input':{'start':1,'end':0,'events':[]},'checks':[{'path':'empty_output','equals':True}]}]};(root/'chapter.json').write_text(json.dumps(spec))
            result=subprocess.run([sys.executable,str(Path(__file__).with_name('run_chapter.py')),'--spec',str(root/'chapter.json'),'--out',str(root/'evidence')],capture_output=True,text=True,timeout=20)
            self.assertEqual(result.returncode,1);record=json.loads((root/'evidence/fault.json').read_text());self.assertEqual(record['error']['type'],'ValueError');self.assertFalse(json.loads((root/'evidence/manifest.json').read_text())['checks_passed']);self.assertTrue((root/'evidence/report.html').is_file())

if __name__=='__main__':unittest.main()
