"""Print one persisted prompt or register a copied built-in ImageGen asset."""
import argparse
import hashlib
import json
import sys
from pathlib import Path

if hasattr(sys.stdout,'reconfigure'):sys.stdout.reconfigure(encoding='utf-8')

ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'courses/commercial/image-prompts.json'

def main():
    parser=argparse.ArgumentParser();parser.add_argument('uid');parser.add_argument('--source');parser.add_argument('--version',type=int,default=1);args=parser.parse_args()
    data=json.loads(P.read_text(encoding='utf-8'));item=next(r for r in data['images'] if r['uid']==args.uid)
    if not args.source:
        prompt=item['prompt']+'\n内部章节ID不要印在图面。原稿中的命令、版本、性能数字或截图文字只作方法素材，不能称为本章真实实测；不得预填实际版本。固定体积、数据规模和相似度阈值不得画成通用验收门槛。故障现象不直接证明根因，画出候选解释与区分检查。所有勾选只代表应满足的规则，不代表本环境已通过。独立包统一命令是 python run_chapter.py --case baseline，禁止凭空新增不存在的脚本文件名。'
        authored=ROOT/'courses/commercial/chapters'/(args.uid+'.md')
        fixture=ROOT/'courses/commercial/labs'/(args.uid+'.json')
        corrections=ROOT/'courses/commercial/replacements.json'
        if corrections.exists() and args.uid in json.loads(corrections.read_text(encoding='utf-8')):prompt=prompt.split('本章原文（内容依据，不要全量照抄）：')[0]+'\n旧稿存在已确认技术错误，以下修订正文为唯一内容依据。'
        if authored.is_file():prompt+='\n以下为本轮深入版本，优先采用其机制、边界与算例：\n'+authored.read_text(encoding='utf-8')[:7000]
        if fixture.is_file():prompt+='\n本章独立实验的实际教学输入与预期字段（只选一个小算例画出，不编造其他数字）：\n'+fixture.read_text(encoding='utf-8')[:4500]
        target=ROOT/'courses/commercial/prompts'/(args.uid+'.txt');target.parent.mkdir(parents=True,exist_ok=True);target.write_text(prompt,encoding='utf-8')
        print(json.dumps({'uid':item['uid'],'prompt':prompt,'output':item['output']},ensure_ascii=False));return
    output=item['output'].replace('-v1.png',f'-v{args.version}.png')
    path=ROOT/'web/public'/output.lstrip('/');source=Path(args.source)
    assert source.is_file() and source.suffix=='.png'
    path.parent.mkdir(parents=True,exist_ok=True)
    assert not path.exists(), 'Keep generated versions; do not overwrite'
    path.write_bytes(source.read_bytes());receipt={'uid':args.uid,'status':'generated-awaiting-visual-review','source':str(source),'output':output,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
    target=ROOT/'courses/commercial/assets'/(args.uid+'.json');target.parent.mkdir(parents=True,exist_ok=True)
    target.write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'uid':args.uid,'saved':str(path),'bytes':path.stat().st_size}))

if __name__=='__main__':main()
