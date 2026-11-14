"""Bookify the WorkBuddy free course: rebuild every lesson as a book-style
chapter using the standard "few days to get started" course template:

    # 第 N 章 · 标题
    > 📖 本章导读（学完你能… / 前置准备 / 预计时间）
    > 💡 本章从这个问题开始（问题驱动案例）
    ```mermaid 流程图```
    （original body, minus its own first heading）
    ## ✅ 本章小结
    ## ✍️ 小练习

Outputs one merged markdown per unit into wb-book/, so the builder only needs
to read single files afterwards. Keeps the raw subagent deliveries untouched.
"""
from pathlib import Path

STAGING = Path(r"C:\Users\wanghongxin\AppData\Local\Temp\opencode")
Q = STAGING / "wb-qwen"
Q2 = STAGING / "wb-qwen2"   # beginner-friendly rewrite of the narrative chapters
D = STAGING / "wb-doubao"
X = STAGING / "wb-extra"
OUT = STAGING / "wb-book"

M = {
    "lifecycle": """flowchart LR
    A["① 一句话下达任务"] --> B["② WorkBuddy 规划步骤"]
    B --> C["③ 调用工具、读写文件"]
    C --> D["④ 交付文档 / 表格 / PPT"]
    D --> E["⑤ 你验收"]
    E -.->|不满意就修正| A""",
    "exec": """flowchart TD
    A["你下达任务"] --> P["规划：拆成步骤并展示给你看"]
    P --> R["执行：调用工具、读写文件"]
    R --> D["交付：预览与下载"]
    D --> C{"验收合格？"}
    C -->|是| OK["完成 ✔ 进入下一章"]
    C -->|否| F["打断 / 修正 / 追问"]
    F --> P""",
    "docs": """flowchart LR
    A["选一个文档场景"] --> B["角色 + 任务 + 输入 + 格式 + 约束"]
    B --> C["把关键事实写进指令"]
    C --> D["WorkBuddy 成稿"]
    D --> E["你按要点验收"]""",
    "pipeline": """flowchart LR
    A["原始表"] --> B["清洗：去重 / 统一格式 / 标异常"]
    B --> C["统计：指标 / 维度 / 口径"]
    C --> D["图表：趋势 / 构成 / 对比"]
    D --> E["PPT：大纲 → 单页要点 → 美化"]""",
    "quality": """flowchart LR
    A["交付物"] --> B["① 完整性：件数、条数对得上"]
    B --> C["② 正确性：数字可复算、结论有依据"]
    C --> D["③ 可用性：格式规范、口径一致"]
    D --> E["关键项人工复核 ✔"]""",
    "scenario": """flowchart LR
    A["找你的场景（12 选 1）"] --> B["复制指令模板"]
    B --> C["替换占位信息"]
    C --> D["执行并看过程"]
    D --> E["对着验收点检查"]
    E --> F["存进个人指令库"]""",
    "template": """flowchart LR
    A["准备素材"] --> B["选模板：文档 / 表格 / PPT / 话术"]
    B --> C["替换【占位】为你的信息"]
    C --> D["执行 + 验收"]
    D --> E["稳定后复用 / 共享给团队"]""",
    "playbook": """flowchart LR
    A["① 角色：以什么身份思考"] --> B["② 任务：具体做什么"]
    B --> C["③ 输入：用什么材料"]
    C --> D["④ 输出格式：交付成什么样"]
    D --> E["⑤ 约束：什么不能碰"]
    E --> F["一次到位、方便验收"]""",
    "review": """flowchart LR
    A["三天复盘清单"] --> B["5 题自测"]
    B --> C["标出理解缺口"]
    C --> D["回看对应章节"]
    D --> E["沉淀个人模板"]""",
    "quick": """flowchart LR
    A["角色"] --> B["任务"]
    B --> C["输入素材"]
    C --> D["输出格式"]
    D --> E["约束"]
    E --> F["一条可抄指令"]""",
}

UNITS = [
    {
        "uid": "wb-overview",
        "chapter": "导言 · 第 0 章",
        "title": "目标与全局地图：这本书怎么用",
        "minutes": "12",
        "prep": "一台电脑、一个浏览器即可，本章不需要账号。",
        "learn": "WorkBuddy 是什么、能做什么；三天的路线图；最终交付三件套；5 条常见误判",
        "case": "你第一次听说 WorkBuddy，想让 AI 替自己干活，但不确定它靠不靠谱、从哪开始。",
        "files": [Q2 / "01-overview.md"],
        "qwen2": True,
        "mermaid": None,  # original already contains the 3-day route map
        "summary": [
            "WorkBuddy 是「会干活的 AI 同事」，不是聊天机器人：你说任务，它规划、执行、交付文件。",
            "三天主线：上手 → 场景 → 精通，最终带走周报 + 数据表 + 汇报 PPT 三件套。",
            "五个误判要提前避开：当聊天机器人用、指令太笼统、不看执行过程、不验收、把敏感数据直接丢进去。",
            "官方文档：workbuddy.cn/docs —— 界面细节与功能以你安装的版本为准。",
        ],
        "exercise": "用一句话写下你最想让 AI 帮你做的事，把它带到第 1 章。",
    },
    {
        "uid": "wb-day1-up",
        "chapter": "第 1 章 · Day 1",
        "title": "开始使用：装上它，跑通第一个任务",
        "minutes": "18",
        "prep": "准备一个空的练习文件夹（建议叫「WorkBuddy-练习」）。",
        "learn": "安装与登录；认识工作台四个核心区域；授权一个练习文件夹；看懂任务从下达到交付的链路；下达第一个任务",
        "case": "你装好了 WorkBuddy，但不确定界面上一堆区域是干什么的，也不知道第一条指令该怎么说。",
        "files": [Q2 / "02-day1-up.md"],
        "qwen2": True,
        "mermaid": M["lifecycle"],
        "summary": [
            "输入框就是下任务的地方；只授权练习文件夹，别把整个桌面授权出去。",
            "一个任务完整走过：下指令 → 规划 → 执行 → 交付 → 验收。",
            "第一条指令要给出结构和输出格式，别只说「帮我写个东西」。",
        ],
        "exercise": "新建「WorkBuddy-练习」文件夹并授权，用书里的指令跑通第一份周报。",
    },
    {
        "uid": "wb-day1-first",
        "chapter": "第 2 章 · Day 1",
        "title": "看懂执行：从下指令到验收，中途会改",
        "minutes": "18",
        "prep": "已完成第 1 章，手上有一份 WorkBuddy 生成的周报初稿。",
        "learn": "看懂规划、执行、交付三阶段；在过程中打断与修正；用验收清单检查第一个交付物",
        "case": "WorkBuddy 交回一份和你想的不太一样的文件，你决定在哪一步叫停、改什么。",
        "files": [Q2 / "02-day1-first.md"],
        "qwen2": True,
        "mermaid": M["exec"],
        "summary": [
            "执行分三阶段：规划（拆步骤）→ 执行（调工具）→ 交付（给文件），别只看结果。",
            "不满意就当场打断：局部重写、追问、重新下单，都是允许的。",
            "把交付物当「初稿」验收：格式、数字、表述都过一遍，再进入下一章。",
        ],
        "exercise": "用一句话任务跑一遍，故意在中途打断一次，观察结果有什么不同。",
    },
    {
        "uid": "wb-day2-docs",
        "chapter": "第 3 章 · Day 2",
        "title": "文档实战：方案、纪要、周报、邮件一次学会",
        "minutes": "22",
        "prep": "一份你自己的真实工作记录（聊天记录、笔记、本周事项都行）。",
        "learn": "6 个高频文档场景的可抄指令：方案、总结、邮件、推送文案、周报、会议纪要",
        "case": "你手里攒了一堆零散工作记录，要变成一份能直接交出去的周报。",
        "files": [Q2 / "02-day2-docs.md"],
        "qwen2": True,
        "mermaid": M["docs"],
        "summary": [
            "文档指令要给出结构框架，WorkBuddy 产出的内容才贴合需求。",
            "把关键事实和数据写进指令，AI 负责组织和润色，你负责提供原始信息。",
            "邮件类指令写清收件人身份、核心诉求、时间节点和语气。",
        ],
        "exercise": "从 6 个场景里挑 2 个，套进你自己的真实任务各跑一遍。",
    },
    {
        "uid": "wb-day2-sheets",
        "chapter": "第 4 章 · Day 2",
        "title": "表格与 PPT：把数据变成汇报",
        "minutes": "24",
        "prep": "一张真实或示例的原始数据表（有字段名和若干行数据即可）。",
        "learn": "表格清洗、统计、图表说明；PPT 从大纲到单页要点再到美化的指令链",
        "case": "一张又乱又旧的销售表，要变成一份能上台讲的汇报 PPT。",
        "files": [Q2 / "02-day2-sheets.md"],
        "qwen2": True,
        "mermaid": M["pipeline"],
        "summary": [
            "数据流水线：清洗（可追溯）→ 统计（口径写清）→ 图表（趋势 / 构成 / 对比）。",
            "清洗要求另存新文件、动作留日志，绝不静默「修正」异常值。",
            "PPT 结论先行：大纲先确认，再做单页要点，最后统一美化，别一句话直接开做。",
        ],
        "exercise": "用一张真实表格跑通「清洗 → 统计 → 图表」，再做 3 页汇报提纲。",
    },
    {
        "uid": "wb-day3-flow",
        "chapter": "第 5 章 · Day 3",
        "title": "任务拆解与多 Agent：一次干三件事",
        "minutes": "24",
        "prep": "一个你想拆解的 3 步以上真实任务。",
        "learn": "把大任务拆成可并行的小任务；多任务并行；用连接器连接腾讯文档、邮箱等办公服务；把流程固化成技能与定时自动化",
        "case": "一个 5 步以上的大任务，你想分成几路同时干。",
        "files": [Q2 / "02-day3-flow.md"],
        "qwen2": True,
        "mermaid": None,  # original already contains the multi-agent diagram
        "summary": [
            "复杂任务先拆解：一个大任务 = 几个能独立验收的小任务。",
            "互不依赖的子任务新建多个任务并行推进，串行依赖的保持顺序。",
            "连接器让 WorkBuddy 直接对接腾讯文档、QQ 邮箱、TAPD 等服务；可复用的流程固化成技能（/ 调用）和自动化（定时执行）。",
        ],
        "exercise": "把你手头一个 3 步以上的任务拆成 3 个并行子任务，各写一条指令。",
    },
    {
        "uid": "wb-day3-quality",
        "chapter": "第 6 章 · Day 3",
        "title": "质量与合规：验收、脱敏、团队 SOP",
        "minutes": "20",
        "prep": "Day 2 做出的周报、数据表和 PPT（三件套）。",
        "learn": "三层验收方法；敏感数据与合规边界；把个人经验固化成团队 SOP",
        "case": "一份要发出去的汇报，怎么判断「能不能用」。",
        "files": [Q2 / "02-day3-quality.md"],
        "qwen2": True,
        "mermaid": M["quality"],
        "summary": [
            "三层验收：完整性（件数对得上）→ 正确性（数字可复算）→ 可用性（口径一致）。",
            "敏感数据先脱敏、按最小权限授权，重要输出必须有人工复核点。",
            "团队落地靠 SOP：把验证过的指令、验收标准、责任人固化下来。",
        ],
        "exercise": "用三层验收清单，检查你在 Day 2 做出的周报、数据表和 PPT。",
    },
    {
        "uid": "wb-scenarios",
        "chapter": "第 7 章 · 场景模板库",
        "title": "12 个办公场景实战卡",
        "minutes": "30",
        "prep": "你岗位上最常见的一件麻烦事（素材、记录、文件都行）。",
        "learn": "12 张场景卡的统一用法：找场景 → 抄指令 → 替换占位 → 执行 → 验收",
        "case": "你不是文员也不是数据分析师，只想解决自己岗位那个具体问题。",
        "files": [Q / "03-scenarios-index.md", D / "scenarios.md"],
        "mermaid": M["scenario"],
        "summary": [
            "每张卡都固定：痛点 → 输入素材 → 可抄指令 → 交付物 → 3 条验收点 → 2 个坑。",
            "第一次用某张卡，先用示例数据跑熟，再换成真实数据。",
            "调试好的指令存进个人指令库，形成你自己的资产。",
        ],
        "exercise": "从 12 张卡里选你岗位最相关的一张，完整跑一遍并记录踩坑。",
    },
    {
        "uid": "wb-templates",
        "chapter": "第 8 章 · 模板库",
        "title": "把高频任务固化成模板",
        "minutes": "25",
        "prep": "一个你每周都会重复做的任务（周报、跟进表、汇报任一即可）。",
        "learn": "文档 6 类、表格 5 类、PPT 五步指令链的模板写法与验收清单",
        "case": "同一个任务每周都要做一遍，你不想每次从零写指令。",
        "files": [D / "templates-docs.md", D / "templates-sheets.md", D / "templates-deck.md"],
        "mermaid": M["template"],
        "summary": [
            "模板 = 角色 + 任务 + 输入 + 输出格式 + 约束，替换【占位】就能用。",
            "先给素材再下指令，比让 AI「凭空写」质量稳定得多。",
            "PPT 走五步链：目标 → 大纲 → 单页要点 → 美化 → 讲稿，先做样页再批量。",
        ],
        "exercise": "把你每周都做的一个高频任务，存成一条个人模板（含验收标准）。",
    },
    {
        "uid": "wb-playbook",
        "chapter": "第 9 章 · 话术手册",
        "title": "指令话术：说清楚就能干对",
        "minutes": "20",
        "prep": "3 条你以前觉得「AI 理解偏了」的旧指令。",
        "learn": "高质量指令 5 要素；5 个万能模板；追问与修正话术；10 组低质量 → 改进对照",
        "case": "你发出去的指令经常被 AI「理解偏」，来回改很多轮。",
        "files": [D / "playbook.md"],
        "mermaid": M["playbook"],
        "summary": [
            "五要素：角色、任务、输入、输出格式、约束，缺一个就容易跑偏。",
            "先交付、再局部改：压缩 / 扩写 / 保留重写 / 定位修改，各有现成话术。",
            "发送前自检三问：材料找得到吗？交付成什么样知道吗？什么不能碰写了吗？",
        ],
        "exercise": "翻出你以前 3 条失败的指令，按对照表各改写一版。",
    },
    {
        "uid": "wb-review",
        "chapter": "第 10 章 · 验收与复盘",
        "title": "复盘与自测：验收你的三件套",
        "minutes": "15",
        "prep": "三天做出的三件套（周报 + 数据表 + 汇报 PPT）。",
        "learn": "三天复盘清单；5 题自测；把模板与常见坑沉淀成自己的方法",
        "case": "三天学完了，你手里有一套三件套，想确认自己真的会了。",
        "files": [Q2 / "04-review.md"],
        "qwen2": True,
        "mermaid": M["review"],
        "summary": [
            "复盘清单按 Day1 / Day2 / Day3 逐项打勾，别跳着验收。",
            "5 题自测用来暴露理解缺口，做错就回看对应章节。",
            "至少沉淀 3 条个人模板 + 2 条踩坑记录，这门课才算闭环。",
        ],
        "exercise": "完成本章 5 题自测，并给三件套做一次最终验收。",
    },
    {
        "uid": "wb-quickref",
        "chapter": "附录 · 速查",
        "title": "指令速查与讲义包下载",
        "minutes": "8",
        "prep": "打开 WorkBuddy，准备写一条今天就要用的指令。",
        "learn": "指令通用结构；高频指令速查表；修正话术；交付前 30 秒检查",
        "case": "写任务前 30 秒，快速查一条指令怎么写。",
        "files": [X / "quickref.md"],
        "mermaid": M["quick"],
        "summary": [
            "通用结构：角色 + 任务 + 输入 + 输出格式 + 约束，一句话说清。",
            "交付前 30 秒检查：事实核对、删不确定表述、敏感数据处理、当初稿不当终稿。",
            "讲义包 6 份文件：合并讲义、场景卡、模板、话术、清单、README。",
        ],
        "exercise": "用速查表写一条你明天就要用的新指令。",
    },
]


def strip_first_heading(text: str) -> str:
    lines = text.splitlines(keepends=True)
    for i, line in enumerate(lines):
        if line.startswith("# "):
            return "".join(lines[i + 1:])
    return text


def guide(unit) -> str:
    return "\n".join([
        f"> **📖 {unit['chapter']} · 本章导读**",
        f"> - **学完你能**：{unit['learn']}",
        f"> - **前置准备**：{unit['prep']}",
        f"> - **预计时间**：约 {unit['minutes']} 分钟",
    ]) + "\n"


def summary_block(unit) -> str:
    out = ["---", "", "## ✅ 本章小结"]
    out += [f"- {p}" for p in unit["summary"]]
    out += ["", "## ✍️ 小练习", f"- {unit['exercise']}", ""]
    return "\n".join(out)


def build() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for unit in UNITS:
        parts = []
        for path in unit["files"]:
            if not path.is_file():
                raise SystemExit(f"missing: {path}")
            parts.append(strip_first_heading(path.read_text(encoding="utf-8")).strip())
        body = "\n\n---\n\n".join(parts)
        head = [f"# {unit['chapter']} · {unit['title']}", "", guide(unit).strip(), ""]
        if unit.get("qwen2"):
            # Beginner rewrite already opens with its own case story and one mermaid flow.
            head.append("")
        else:
            head += ["", f"> 💡 **本章从这个问题开始**：{unit['case']}", ""]
            if unit["mermaid"]:
                head += ["```mermaid", unit["mermaid"].strip(), "```", ""]
        out = "\n".join(head) + "\n\n---\n\n" + body.strip() + "\n\n" + summary_block(unit)
        (OUT / f"{unit['uid']}.md").write_text(out, encoding="utf-8")
        print(f"bookified {unit['uid']} ({len(out)} chars)")


if __name__ == "__main__":
    build()
