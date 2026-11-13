"""Offline contract tests; mock transport never validates Ascend hardware."""
import copy
import io
import json
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch
from environment import ROOT,read_json,validate_profile,command_plan,inventory,readiness,changed_fields,comparison_contract
from experiment import quality,collect,run,seal,verify,compare,dump_json
from lab import scenarios,write_jsonl
from mock_server import create_server


def bound_profile():
    p=read_json(ROOT/'profiles/ascend-a2.json')
    p['environment'].update(driver='test-driver',firmware='test-firmware',image_digest='sha256:'+'a'*64,device_memory_gib=64)
    p['model'].update(revision='test-commit',tokenizer_revision='test-tokenizer',local_path='/models/test')
    return p


def observed(p):
    return {'schema':'jinbei.inventory.v1','platform':'Linux','python':'3.12.1','packages':p['environment']['packages'],
            'runtime':{'npu_available':True,'device_count':1},'npu_smi':{'returncode':0},
            'declared_host':{k:p['environment'][k] for k in ['driver','firmware','cann','image_digest','device_count','device_memory_gib']}}


class EnvironmentTests(unittest.TestCase):
    def test_template_can_plan_but_cannot_pass_live_gate(self):
        p=read_json(ROOT/'profiles/ascend-a2.json')
        self.assertTrue(command_plan(p)['missing'])
        with self.assertRaises(ValueError):validate_profile(p,live=True)

    def test_service_origin_cannot_contain_credentials_or_v1_path(self):
        for url in ['http://secret:token@localhost:8000','http://localhost:8000/v1','file:///tmp/model','http://localhost?key=x']:
            p=bound_profile();p['protocol']['base_url']=url
            with self.assertRaises(ValueError):validate_profile(p)

    def test_one_version_change_is_detected(self):
        p=bound_profile();o=observed(p);o['packages']={**o['packages'],'torch-npu':'wrong-version'}
        self.assertIn('package version: torch-npu',readiness(p,o))

    def test_missing_npu_or_smi_does_not_silently_pass(self):
        p=bound_profile();o=observed(p);o['runtime']['npu_available']=False;o['npu_smi']=None
        self.assertIn('NPU runtime unavailable',readiness(p,o));self.assertIn('npu-smi missing or failed',readiness(p,o))

    def test_inventory_cannot_be_reused_for_changed_declared_stack(self):
        p=bound_profile();o=observed(p);p['environment']['cann']='different'
        self.assertTrue(readiness(p,o))

    def test_client_python_does_not_replace_service_python(self):
        p=bound_profile();o=observed(p);o['python']='3.13.0'
        self.assertIn('service Python outside selected release range',readiness(p,o))

    def test_new_adapter_does_not_modify_measurement_contract(self):
        p=bound_profile();b=copy.deepcopy(p);b['server']['parameters']['max_num_batched_tokens']=1024
        self.assertEqual(changed_fields(comparison_contract(p),comparison_contract(b)),['server.parameters.max_num_batched_tokens'])

    def test_command_is_quoted_and_never_executed(self):
        p=bound_profile();p['model']['local_path']='/models/my model; touch never'
        self.assertIn("'/models/my model; touch never'",command_plan(p)['linux_command'])

    def test_quality_rule_checks_format_value_and_unknown_separately(self):
        self.assertTrue(quality('{"answer":"42"}',{'answer':'42'}))
        self.assertFalse(quality('{"answer":"41"}',{'answer':'42'}))
        self.assertFalse(quality('42',{'answer':'42'}))
        self.assertFalse(quality('{"answer":42}',{'answer':'42'}))
        self.assertIsNone(quality('any output',None))

    def test_unready_host_cannot_create_a_live_experiment(self):
        p=bound_profile();o=observed(p);o['runtime']['npu_available']=False
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(ValueError):run(p,o,[{'case_id':'x','prompt':'x'}],{'schema':'jinbei.quality-rule.v1','cases':{'x':{'answer':'x'}}},Path(d)/'no-results')
            self.assertFalse((Path(d)/'no-results').exists())


class EvidenceTests(unittest.TestCase):
    def fixture(self,root,budget=1024):
        root.mkdir();p=bound_profile();p['server']['parameters']['max_num_batched_tokens']=budget
        cases=[{'case_id':'x','prompt':'x'}];rules={'x':'y'}
        dump_json(root/'workload.json',cases);dump_json(root/'quality-rules.json',rules)
        from experiment import digest
        rows=scenarios(3)[:3]
        for r in rows:r['source']='live-service' # contract fixture, not hardware evidence
        (root/'run-01').mkdir();write_jsonl(root/'run-01/requests.jsonl',rows)
        manifest={'schema':'jinbei.experiment.v1','source':'live-service','contract':comparison_contract(p),
                  'measurement':{'repeat':1,'requests':3,'ttft_s':1,'avg_tpot_ms':50,'hourly_cost':12},
                  'workload_sha256':digest(root/'workload.json'),'quality_rules_sha256':digest(root/'quality-rules.json'),'script_sha256':{'fixture':'test-only'}}
        seal(root,manifest)

    def test_raw_change_is_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)/'a';self.fixture(root)
            (root/'run-01/requests.jsonl').write_text('{}\n',encoding='utf-8')
            with self.assertRaises(ValueError):verify(root)

    def test_comparison_recalculates_and_never_auto_approves(self):
        with tempfile.TemporaryDirectory() as d:
            a=Path(d)/'a';b=Path(d)/'b';self.fixture(a);self.fixture(b,2048)
            result=compare(a,b,'max_num_batched_tokens')
            self.assertEqual(result['status'],'human-review-required');self.assertEqual(len(result['baseline']['goodput_each_run']),1)

    def test_changed_model_is_not_a_single_parameter_experiment(self):
        with tempfile.TemporaryDirectory() as d:
            a=Path(d)/'a';b=Path(d)/'b';self.fixture(a);self.fixture(b,2048)
            m=read_json(b/'manifest.json');m['contract']['model']['revision']='another';dump_json(b/'manifest.json',m)
            with self.assertRaises(ValueError):compare(a,b,'max_num_batched_tokens')

    def test_changed_threshold_is_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            a=Path(d)/'a';b=Path(d)/'b';self.fixture(a);self.fixture(b,2048)
            m=read_json(b/'manifest.json');m['measurement']['ttft_s']=5;dump_json(b/'manifest.json',m)
            with self.assertRaises(ValueError):compare(a,b,'max_num_batched_tokens')

    def test_protocol_records_cannot_be_called_live_evidence(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)/'a';self.fixture(root)
            rows=scenarios(3)[:3];write_jsonl(root/'run-01/requests.jsonl',rows);seal(root,read_json(root/'manifest.json'))
            with self.assertRaises(ValueError):verify(root)


class ProfileHttpTests(unittest.TestCase):
    def test_workflow_exports_repeats_separate_warmup_and_unpriced_cost(self):
        server=create_server(0);t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
        try:
            p=bound_profile();p['adapter']='openai-compatible';p['protocol']['base_url']=f'http://127.0.0.1:{server.server_port}'
            rules={'schema':'jinbei.quality-rule.v1','scope':'test fixture only','cases':{'x':{'answer':'x'}}}
            with tempfile.TemporaryDirectory() as d:
                out=Path(d)/'experiment'
                # Transport/export test only: inventory readiness is tested separately above.
                with patch('experiment.readiness',return_value=[]),patch('sys.stdout',new=io.StringIO()):
                    result=run(p,{},[{'case_id':'x','prompt':'x'}],rules,out,requests=2,repeat=2,warmup=1)
                self.assertEqual(len(result),2);self.assertIsNone(result[0]['window_cost'])
                self.assertEqual(len((out/'run-01/warmup.jsonl').read_text().splitlines()),1)
                manifest,summaries=verify(out)
                self.assertEqual(len(summaries),2);self.assertEqual(summaries[0]['quality_and_latency_goodput_req_s'],0)
                self.assertEqual(manifest['contract']['adapter'],'openai-compatible')
                self.assertTrue(result[0]['metrics_before']['available'])
                self.assertIn('未定价',(out/'report.html').read_text(encoding='utf-8'))
        finally:server.shutdown();server.server_close();t.join()

    def test_profile_collector_uses_real_http_and_preserves_failed_quality(self):
        server=create_server(0);t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
        try:
            p=bound_profile();p['protocol']['base_url']=f'http://127.0.0.1:{server.server_port}'
            rows=collect(p,[{'case_id':'x','prompt':'answer x'}],4,2,2,32,{'x':{'answer':'x'}},source='protocol-simulation')
            self.assertEqual(len(rows),4);self.assertTrue(all(r['metric_complete'] for r in rows))
            self.assertTrue(all(r['quality_pass'] is False for r in rows));self.assertTrue(all(r['input_tokens']==8 for r in rows))
        finally:server.shutdown();server.server_close();t.join()


if __name__=='__main__':unittest.main()
