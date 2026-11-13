"""Freeze complete current main lectures into disclosed course compilations."""
import argparse,hashlib,json,re
from pathlib import Path
from commercial_fixtures_extended import inherited

ROOT=Path(__file__).resolve().parents[1];AUTHOR=ROOT/'courses/commercial'

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');args=parser.parse_args()
    pack=json.loads((ROOT/'server/content/academy.json').read_text(encoding='utf-8'));ledger=json.loads((AUTHOR/'manifest.json').read_text(encoding='utf-8'));replacements=json.loads((AUTHOR/'replacements.json').read_text(encoding='utf-8'));records=[]
    for row in ledger['chapters']:
        if row['role']!='handbook':continue
        uid=row['uid'];sku=row['courses'][0];course=next(c for c in pack['courses'] if c['sku']==sku);slug=course['slug']
        ids=[i for m in course['modules'] if m.get('kind')=='workflow' for i in m['units']]
        if sku=='p1':ids += [f'p1-lab-{n:02}' for n in range(1,9)]
        assert ids and len(ids)==len(set(ids))
        sections=['## 完整课程讲义汇编：'+course['title'],'本页将当前主线各章的完整正文、专属图示和实训说明集中，方便独立查阅。它是明确标注的汇编，不将重复内容计作新增原创课程。历史专题另有独立章节；P1保留已经批准的八节样板。','### 使用方式','先读目标地图，再按主线顺序完成；每章都有独立课包和三组案例。读完回到项目与复盘，提交原始证据、失败、迁移与决定。图片数字若为教学设定，应以对应实验的实际输入和字段定义为准。','### 本手册独立实验','下载本页课包运行 `python run_chapter.py`。它组合本课主线基线并检查字段门禁；故障改变阶段输入，迁移移除必要阶段。结果仅为方法验证，不能替代学员或真实环境验收。']
        sources=[]
        for i,chapter in enumerate(ids,1):
            path=ROOT/'server/content/lessons'/(chapter+'.md');text=path.read_text(encoding='utf-8');sources.append({'uid':chapter,'sha256':hashlib.sha256(text.encode()).hexdigest()})
            text=text.replace('<!-- commercial-depth:start -->','').replace('<!-- commercial-depth:end -->','')
            text=re.sub(r'^# (.+)$',r'## \1',text,flags=re.M)
            sections+=['---',f'## 课程单元 {i:02} · {pack["units"][chapter]["title"]}',text.strip()]
        sections+=['---','## 汇编后的最终验收','重画完整系统与业务流，选择一个未见输入，再现一个故障并给出决定。对每个关键结论引用原始字段、命令与版本；哈希核对一致性，不证明真实性。没有设备时明确列出待验项。专家审查、学员试学与真实昇腾结果不预填通过。',f'[回到本课项目](/learn/{slug}?unit=standard-{sku}-project) · [回到复盘](/learn/{slug}?unit=revised-{sku}-review)']
        body='\n\n'.join(sections)+'\n';path=AUTHOR/'chapters'/(uid+'.md')
        if args.check:assert path.read_text(encoding='utf-8')==body,uid+' compilation stale'
        else:path.write_text(body,encoding='utf-8');inherited(uid,f'standard-{sku}-project')
        replacements[uid]={'mode':'replace-theory','reason':'Complete current lectures replace disconnected raw handbook; historical author files remain in courses/.'};records.append({'uid':uid,'compiled_from':sources})
    receipt=json.dumps({'handbooks':records},ensure_ascii=False,indent=2)+'\n'
    if args.check:assert (AUTHOR/'handbook-sources.json').read_text(encoding='utf-8')==receipt
    else:(AUTHOR/'handbook-sources.json').write_text(receipt,encoding='utf-8');(AUTHOR/'replacements.json').write_text(json.dumps(replacements,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Complete lecture compilations:',len(records))

if __name__=='__main__':main()
