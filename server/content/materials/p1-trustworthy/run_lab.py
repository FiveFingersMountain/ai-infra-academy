"""One command: verify tools, collect HTTP/SSE locally, replay teaching cases, export report."""
import argparse
import hashlib
import html
import json
import platform
import sys
import threading
import unittest
from pathlib import Path
from lab import benchmark,scenarios,summarize,write_jsonl
from mock_server import create_server


def run(out):
    root=Path(__file__).resolve().parent
    suite=unittest.defaultTestLoader.discover(str(root),pattern='test_lab.py')
    result=unittest.TextTestRunner(verbosity=1).run(suite)
    if not result.wasSuccessful():return 1
    out.mkdir(parents=True,exist_ok=True)
    server=create_server(0);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    try:rows=benchmark(f'http://127.0.0.1:{server.server_port}','lab-model',source='protocol-simulation')
    finally:server.shutdown();server.server_close();thread.join()
    if not all(r['metric_complete'] for r in rows):raise RuntimeError('Incomplete live protocol records')
    write_jsonl(out/'protocol-requests.jsonl',rows)
    teaching=scenarios();summaries={}
    for name in ['baseline','candidate','balanced']:
        subset=[r for r in teaching if r['scenario']==name]
        write_jsonl(out/f'{name}.jsonl',subset);summaries[name]=summarize(subset)
    (out/'summary.json').write_text(json.dumps(summaries,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    manifest=dict(source='CPU HTTP protocol execution + synthetic teaching records; no GPU results',
                  python=sys.version,platform=platform.platform(),schema_version=1,
                  files={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(out.glob('*.json*'))})
    (out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    table=''.join(f'<tr><th>{name}</th><td>{s["success_output_tok_s"]:.2f}</td><td>{s["quality_and_latency_goodput_req_s"]:.2f}</td><td>{s["ttft_p95_s"]*1000:.1f}</td><td>{s["avg_tpot_p95_s"]*1000:.1f}</td><td>{s["failures"]}/{s["requests"]}</td></tr>' for name,s in summaries.items())
    (out/'report.html').write_text('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>可信压测实验报告</title><style>body{font:16px/1.8 system-ui;background:#0c1c26;color:#e3ece7;max-width:1050px;margin:50px auto;padding:20px}table{border-collapse:collapse;width:100%}td,th{padding:13px;border:1px solid #496269;text-align:left}h1{color:#e9b77e}aside{background:#193a40;padding:20px}a{color:#8bc8b5}</style><h1>可信压测：实验回放报告</h1><aside>本报告的性能记录为合成教学数据，不代表 vLLM、SGLang 或 GPU 的实测性能。本机 HTTP 协议执行记录另存 protocol-requests.jsonl。费用使用课堂假设 12 元/资源小时，不是市场报价。</aside><h2>同一口径下的比较</h2><table><tr><th>配置</th><th>成功输出 tok/s</th><th>质量与时延达标 req/s</th><th>P95 TTFT ms</th><th>P95 平均 TPOT ms</th><th>失败/总请求</th></tr>'+table+'</table><p>阈值：逐请求 TTFT ≤ 1s、平均 TPOT ≤ 50ms；质量标签为教学预设。平均 TPOT 不是逐 token ITL 分布。</p><h2>你的独立决定</h2><p>哪一项改动应该拒绝？请引用至少两个原始字段，说明代价、未验证项和下一步。</p><p>交付环境清单、命令、JSONL、汇总、失败记录与一页决策。数据校验见 manifest.json。</p></html>',encoding='utf-8')
    print(f'PASS: {result.testsRun} tests; {len(rows)} local HTTP requests; {len(teaching)} synthetic teaching records.')
    print(f'Open {out.resolve()/"report.html"}; copy report-template.md before writing your decision.')
    return 0


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--out',type=Path,default=Path('outputs'));args=parser.parse_args();raise SystemExit(run(args.out))
