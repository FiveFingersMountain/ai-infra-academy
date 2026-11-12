"""Check the artifacts learners actually download, including fixtures and CPU runs."""
import ast
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from zipfile import ZipFile

ROOT=Path(__file__).resolve().parents[1]

def verify(item):
    slug,pack=item
    public=ROOT/'web/public'
    with ZipFile(public/pack['zip'].lstrip('/')) as archive:
        actual={name[len(slug)+1:]:archive.read(name) for name in archive.namelist() if name.startswith(slug+'/') and not name.endswith('/')}
        expected={item['name']:item for item in pack['files']}
        assert set(actual)==set(expected),f'{slug}: archive inventory differs from page'
        for name,body in actual.items():
            assert len(body)==expected[name]['bytes'],f'{slug}/{name}: wrong size'
            assert body==(public/'code'/slug/name).read_bytes(),f'{slug}/{name}: stale archive'
            if name.endswith('.py'):ast.parse(body.decode('utf-8-sig'),filename=f'{slug}/{name}')
            if name.endswith('.json'):json.loads(body)
        qa=ROOT/'_internal/qa';qa.mkdir(parents=True,exist_ok=True)
        with tempfile.TemporaryDirectory(prefix='pack-check-',dir=qa) as workdir:
            work=Path(workdir).resolve();assert work.is_relative_to(qa.resolve())
            for name in archive.namelist():assert (work/name).resolve().is_relative_to(work),f'Unsafe ZIP entry: {name}'
            archive.extractall(work)
            env={**os.environ,'PYTHONUTF8':'1','PYTHONDONTWRITEBYTECODE':'1'}
            result=subprocess.run([sys.executable,'run_all.py'],cwd=work/slug,env=env,capture_output=True,text=True,encoding='utf-8',errors='replace',timeout=60)
            assert result.returncode==0,result.stdout+'\n'+result.stderr
            assert 'Traceback' not in result.stderr,result.stderr
            summary=next(line for line in reversed(result.stdout.splitlines()) if line.startswith('完成：'))
            return {'slug':slug,'files':len(actual),'cpu':summary,'dependencyPrompts':result.stdout.count('[需依赖]'),'sha256':hashlib.sha256((public/pack['zip'].lstrip('/')).read_bytes()).hexdigest()}

def main():
    manifest=json.loads((ROOT/'web/content/code-packs.json').read_text(encoding='utf-8'))
    with ThreadPoolExecutor(max_workers=3) as pool:results=list(pool.map(verify,manifest['packs'].items()))
    (ROOT/'_internal/qa/verified-code-packs.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f"Verified {len(results)} ZIPs / {sum(r['files'] for r in results)} files: inventory, JSON/Python syntax, checksums and CPU execution.")
    if any(r['dependencyPrompts'] for r in results):print('Optional-dependency steps were prompted; see the verification report for skipped dependencies.')

if __name__=='__main__':main()
