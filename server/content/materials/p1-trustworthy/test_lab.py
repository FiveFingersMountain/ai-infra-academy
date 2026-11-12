"""Contract tests run offline and against our real loopback HTTP simulator."""
import io
import json
import math
import threading
import unittest
import urllib.request
from lab import (sse_events,record_stream,measure,benchmark,parse_metrics,metric_value,
                 counter_delta,percentile,summarize,scenarios)
from mock_server import create_server


class ProtocolTests(unittest.TestCase):
    def events(self,groups=3,tokens=12):
        result=[(.2+i*.1,{'choices':[{'delta':{'content':f'group-{i}'}}]}) for i in range(groups)]
        result+=[(1.0,{'choices':[{'delta':{},'finish_reason':'stop'}]}),(1.2,{'choices':[],'usage':{'completion_tokens':tokens}}),(1.3,{'_stream_done':True})]
        return result

    def test_token_count_is_not_chunk_count(self):
        for groups in [3,6,12]:
            row=record_stream(self.events(groups),0,2)
            self.assertEqual(row['output_tokens'],12);self.assertEqual(row['text_chunks'],groups)

    def test_usage_only_event_and_finish_tail(self):
        row=record_stream(self.events(),0,9)
        self.assertAlmostEqual(row['avg_tpot_s'],.2/11)
        self.assertEqual(row['finished_s'],9)

    def test_empty_output_is_not_zero_latency(self):
        row=record_stream([(1,{'choices':[],'usage':{'completion_tokens':0}})],0,2)
        self.assertIsNone(row['ttft_s']);self.assertFalse(row['metric_complete'])

    def test_one_output_token_has_undefined_tpot(self):
        row=record_stream(self.events(1,1),0,2)
        self.assertIsNone(row['avg_tpot_s']);self.assertIn('single_token_tpot_undefined',row['issues'])

    def test_missing_usage_cannot_be_guessed_from_chunks(self):
        row=record_stream(self.events()[:-2],0,2)
        self.assertIsNone(row['output_tokens']);self.assertFalse(row['metric_complete'])

    def test_one_buffered_text_event_cannot_measure_generation_span(self):
        row=record_stream(self.events(1,12),0,2)
        self.assertEqual(row['output_tokens'],12);self.assertIsNone(row['avg_tpot_s'])
        self.assertIn('single_text_event_timing_undefined',row['issues'])

    def test_raw_event_times_are_preserved_for_review(self):
        row=record_stream(self.events(),0,2)
        self.assertEqual(len(row['stream_events']),len(self.events()))
        self.assertEqual(row['stream_events'][0]['client_elapsed_s'],.2)

    def test_sse_comments_blank_and_done(self):
        rows=list(sse_events(io.BytesIO(b': heartbeat\n\nevent: message\ndata: {"choices":[]}\n\ndata: [DONE]\n\n')))
        self.assertEqual(rows,[{'choices':[]},{'_stream_done':True}])

    def test_truncated_stream_is_not_complete(self):
        self.assertIn('missing_done_marker',record_stream(self.events()[:-1],0,2)['issues'])

    def test_bad_json_is_a_protocol_error(self):
        with self.assertRaises(ValueError):list(sse_events(['data: {bad}\n','\n']))

    def test_metric_labels_and_versions(self):
        samples=parse_metrics('vllm:kv_cache_usage_perc{engine="0",model_name="lab"} 4e-1\nvllm:num_requests_running 2\n')
        self.assertEqual(metric_value(samples,['vllm:kv_cache_usage_perc'],{'model_name':'lab','engine':'0'}),.4)
        with self.assertRaises(ValueError):metric_value(samples,['vllm:gpu_cache_usage_perc'],{'model_name':'lab','engine':'0'})

    def test_do_not_merge_tenants_or_engines(self):
        rows=parse_metrics('queue{engine="0"} 2\nqueue{engine="1"} 5\n')
        self.assertEqual(metric_value(rows,['queue'],{'engine':'1'}),5)
        with self.assertRaises(ValueError):metric_value(rows,['queue'],{})

    def test_counter_history_and_reset(self):
        self.assertEqual(counter_delta(9,9),{'delta':0,'reset':False})
        self.assertEqual(counter_delta(9,12)['delta'],3)
        self.assertTrue(counter_delta(9,1)['reset'])

    def test_percentile_is_explicit_and_empty_undefined(self):
        self.assertAlmostEqual(percentile([1,2,3,4],.95),3.85)
        self.assertIsNone(percentile([], .95))

    def test_known_error_remains_in_denominator(self):
        rows=[r for r in scenarios() if r['scenario']=='baseline'];s=summarize(rows)
        self.assertEqual(s['requests'],100);self.assertEqual(s['failures'],1);self.assertEqual(s['error_rate'],.01)

    def test_higher_throughput_can_have_lower_goodput(self):
        all_rows=scenarios();a=summarize([r for r in all_rows if r['scenario']=='baseline']);b=summarize([r for r in all_rows if r['scenario']=='candidate'])
        self.assertGreater(b['success_output_tok_s'],a['success_output_tok_s'])
        self.assertLess(b['quality_and_latency_goodput_req_s'],a['quality_and_latency_goodput_req_s'])

    def test_cost_uses_same_window_without_extra_utilization(self):
        s=summarize([r for r in scenarios() if r['scenario']=='baseline'])
        self.assertAlmostEqual(s['cost_per_million_qualified_output_tokens'],s['window_cost']/s['qualified_output_tokens']*1e6)

    def test_no_qualified_output_has_no_fabricated_unit_cost(self):
        s=summarize([r for r in scenarios() if r['scenario']=='baseline'],ttft_limit=.01)
        self.assertIsNone(s['cost_per_million_qualified_output_tokens'])

    def test_never_combine_simulated_and_real_data(self):
        rows=scenarios()[:2];rows[1]={**rows[1],'source':'live-service'}
        with self.assertRaises(ValueError):summarize(rows)

    def test_live_quality_is_unknown_not_implicitly_passed(self):
        row=record_stream(self.events(),0,2);s=summarize([row])
        self.assertEqual(s['qualified_requests'],0);self.assertIn('quality_not_fully_evaluated',s['warnings'])

    def test_negative_latency_is_rejected(self):
        rows=scenarios()[:2];rows[0]['ttft_s']=-1
        with self.assertRaises(ValueError):summarize(rows)

    def test_invalid_token_count_is_rejected(self):
        rows=scenarios()[:2];rows[0]['output_tokens']=-1
        with self.assertRaises(ValueError):summarize(rows)

    def test_bad_clock_and_nan_cost_are_rejected(self):
        rows=scenarios()[:2];rows[0]['finished_s']=-1
        with self.assertRaises(ValueError):summarize(rows)
        with self.assertRaises(ValueError):summarize(scenarios()[:2],hourly_cost=float('nan'))


class HttpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=create_server(0);cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True);cls.thread.start();cls.url=f'http://127.0.0.1:{cls.server.server_port}'
    @classmethod
    def tearDownClass(cls):cls.server.shutdown();cls.server.server_close();cls.thread.join()

    def test_real_http_chunk_invariance(self):
        for group in [1,4,12]:
            row=measure(self.url,'lab-model','case',source='protocol-simulation',chunk_group=group)
            self.assertEqual(row['status'],'ok');self.assertEqual(row['output_tokens'],12)
            self.assertEqual(row['text_chunks'],12//group)
            self.assertEqual(row['metric_complete'],group!=12)

    def test_http_404_is_recorded_not_silently_dropped(self):
        row=measure(self.url+'/missing','lab-model','case');self.assertEqual(row['status'],'http_error');self.assertEqual(row['http_status'],404)

    def test_http_503_is_a_retained_failure(self):
        row=measure(self.url,'lab-model','case',source='protocol-simulation',simulation_mode='http_error')
        self.assertEqual(row['status'],'http_error');self.assertEqual(row['http_status'],503)

    def test_timeout_is_a_retained_failure(self):
        row=measure(self.url,'lab-model','case',timeout=.02,source='protocol-simulation',simulation_mode='timeout')
        self.assertEqual(row['status'],'timeout')

    def test_http_success_without_usage_is_incomplete(self):
        row=measure(self.url,'lab-model','case',source='protocol-simulation',simulation_mode='missing_usage')
        self.assertEqual(row['status'],'ok');self.assertFalse(row['metric_complete']);self.assertIsNone(row['output_tokens'])

    def test_parallel_collection_keeps_every_attempt(self):
        rows=benchmark(self.url,'lab-model',requests=12,concurrency=3,source='protocol-simulation')
        self.assertEqual(len(rows),12);self.assertEqual(len({r['request_id'] for r in rows}),12)
        self.assertTrue(all(r['output_tokens']==12 for r in rows))

    def test_real_metrics_can_be_parsed(self):
        text=urllib.request.urlopen(self.url+'/metrics').read().decode();rows=parse_metrics(text)
        self.assertEqual(len(rows),4);self.assertEqual(metric_value(rows,['vllm:kv_cache_usage_perc'],{'engine':'0','model_name':'lab-model'}),.4)


if __name__=='__main__':unittest.main(verbosity=2)
