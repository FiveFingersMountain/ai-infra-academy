"""Package the owner's three PDFs privately and publish three selected sample pages.

The source PDFs are never modified. Run locally; the paid ZIP is not a web asset.
"""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED
import pymupdf

ROOT=Path(__file__).resolve().parents[1]
SLUG="ai-infra-fieldguide"


def main():
    source=Path("D:/tool")
    paths=[next(source.glob(pattern)) for pattern in ["大模型*.pdf","系统推理*.pdf","38参数*.pdf"]]
    content=ROOT/"server/content"
    private=ROOT/"server/storage/products"
    public=ROOT/"web/public/images/fieldguide"
    private.mkdir(parents=True,exist_ok=True);public.mkdir(parents=True,exist_ok=True)
    records=[]
    for path in paths:
        with pymupdf.open(path) as doc:
            records.append(dict(name=path.name,pages=len(doc),bytes=path.stat().st_size,sha256=hashlib.file_digest(path.open("rb"),"sha256").hexdigest()))
    # Actual interior pages, not AI reconstructions. Full PDFs stay private.
    samples=[(0,7,"business-choice","RAG、增训、SFT、RL：从业务失败类型选择技术"),(1,2,"token-budget","max-num-batched-tokens：图解每轮 token 预算"),(2,0,"parameter-map","38 个参数，放回一次真实请求的全流程")]
    sample_meta=[]
    for index,page_no,key,title in samples:
        with pymupdf.open(paths[index]) as doc:
            page=doc[page_no]
            scale=1400/page.rect.width
            pix=page.get_pixmap(matrix=pymupdf.Matrix(scale,scale),alpha=False)
            pix.save(public/f"{key}.jpg",jpg_quality=88)
            sample_meta.append(dict(key=key,title=title,file=records[index]["name"],page=page_no+1,src=f"/images/fieldguide/{key}.jpg",width=pix.width,height=pix.height))
    manifest=dict(slug=SLUG,priceCents=9900,files=records,pages=sum(f["pages"] for f in records),samples=sample_meta)
    readme="""# AI Infra 图解手册资料包 · 2026.11

本包包含三份 PDF，共 277 页；按原稿交付，不改写原始 PDF。
建议顺序：先读 2 页参数全流程速查图 → 用 58 页参数图谱查机制 → 用 217 页工作手册串起模型、系统与昇腾调优。

手册含图解、练习、参考答案与工程检查思路。图中教学示例不代表真实硬件压测成绩。
参数名称、默认值、硬件支持和安装方法应以实际软件版本及官方兼容矩阵为准。
本产品为个人自学电子资料，不包含视频、直播、人工答疑、GPU 资源或持续更新承诺。
允许个人下载和打印学习；不授权二次销售、公开上传或向他人分发整包。
本产品与任何芯片厂商或模型项目无官方授权、认证或联合办学关系。

完整性校验：见 manifest.json 中每份文件的 SHA-256。
"""
    destination=private/f"{SLUG}.zip"
    with ZipFile(destination,"w",ZIP_STORED,allowZip64=True) as archive:
        for path in paths:archive.write(path,path.name)
        archive.writestr("开始阅读.md",readme)
        archive.writestr("manifest.json",json.dumps(manifest,ensure_ascii=False,indent=2))
    manifest["archiveBytes"]=destination.stat().st_size
    (content/"fieldguide.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    # Public manifest has no local paths or download URL.
    (ROOT/"web/content/fieldguide.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    pack=json.loads((content/"academy.json").read_text(encoding="utf-8"))
    uid="fieldguide-reading-map"
    title="图解手册导读：先建立系统地图，再查参数"
    body=f"""# {title}

## 你会得到什么

这是一套面向已有编程基础的大学生与在职工程师的自学 PDF 资料，三份原稿共 277 页。它把模型架构、推理机制、参数位置与昇腾调优的学习总结放在一起，帮助你先看整体，再查局部。公开页面展示的是原稿真实内页；完整 PDF 在购买后通过账户下载。

## 三份文件，三种用法

| 文件 | 页数 | 建议用途 |
|---|---:|---|
| 大模型架构师与昇腾调优工作手册 · 图解练习版 | 217 | 按章学习模型、训练、推理、系统与调优，结合练习与参考答案自检 |
| 系统推理架构 38 个参数完整版 | 58 | 遇到具体参数时，查看机制、配置思路与观察指标 |
| 38 参数全流程定位 · 两页图解 | 2 | 先把参数放回请求链路，建立整体地图 |

## 一次 30 分钟的起步练习

1. 用 5 分钟读全流程图，画出接入、排队、KV 分配、Prefill、Decode、采样与停止的位置。
2. 选一个实际问题，如“并发变大以后首 token 变慢”，写下你的两个候选原因。
3. 在参数手册中找出 max-num-seqs 与 max-num-batched-tokens。前者约束并发序列数量，后者约束调度轮次中的 token 工作量，二者不是同一个维度。
4. 给两个实验各写一个可观察指标。保留输入长度、输出长度、并发、版本、硬件和质量条件；先写实验计划，无 GPU 也能练习推理。
5. 回到工作手册，把所选参数放回完整系统，说明它改变了哪个环节，可能把瓶颈转移到哪里。

## 学习自检

为什么提高 token 预算未必降低所有请求的延迟？先自己回答，再核对：预算会影响每轮工作量与批处理机会；长 Prefill、资源竞争、实际调度策略以及工作负载可能改变首 token 和后续 token 延迟。需要用相同负载比较 TTFT、ITL/TPOT、吞吐和错误率，不能由单一参数直接推断固定收益。

## 阅读边界

资料包是作者的图解学习总结和练习材料。示意图、教学算例与真实测量应区分；软件参数及硬件支持以你使用版本的官方文档为准。购买交付为三份 PDF 与文件校验清单，不包含视频、人工服务、GPU 或持续更新承诺。团队的昇腾生态使能经验不代表厂商官方授权或认证。

公开内页与购买入口：[/fieldguide](/fieldguide)。已购用户可在本课程学习页点击“下载完整课程资料包”，下载三份原始 PDF 的 ZIP；文件较大，建议电脑或 Wi-Fi 下载。
"""
    (content/"lessons"/f"{uid}.md").write_text(body,encoding="utf-8")
    pack["units"][uid]=dict(id=uid,title=title,minutes=8,free=True,objective="掌握三份手册的阅读顺序，用一张参数地图制定一次有指标的实验。")
    spec=dict(sku="fieldguide",slug=SLUG,title="AI Infra 图解手册资料包",kicker="FIELD GUIDE / ¥99 图解入门",subtitle="277 页，把模型架构、38 个推理参数与昇腾调优，连成一张系统地图。",audience="有编程基础的大学生 / 在职工程师",weeks="自主阅读",workload="277 页 PDF",priceCents=9900,priceHigh=99,level="入门",prerequisite="具备基础编程概念；有 Linux 和模型使用经验更容易理解",outcomes=["用全流程图定位推理参数的位置","把模型、训练、推理与系统知识串起来","获得三份可离线阅读的原始 PDF"],project="用参数全流程图，完成一次性能问题的定位假设与实验计划。",modules=[dict(title="三份图解手册与阅读导航",outcome="原始 PDF 全量下载 + 导读练习",units=[uid])],color="amber",featured=False,consultationOnly=False,delivery="三份 PDF，共 277 页，附导读与 SHA-256 文件校验清单；无视频及人工服务",access="购买成功后账户内下载，文件可离线保存；不承诺持续更新")
    pack["courses"]=[spec]+[c for c in pack["courses"] if c["sku"]!="fieldguide"]
    (content/"academy.json").write_text(json.dumps(pack,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(f"Packaged {len(records)} original PDFs / {manifest['pages']} pages / {destination.stat().st_size:,} bytes. Published {len(samples)} sample pages only.")


if __name__=="__main__":main()
