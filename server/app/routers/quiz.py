"""Free self-assessment quiz (course u1 MVP): 12 questions, 4 dimensions,
instant report with course recommendation. No auth — this is the top of
the acquisition funnel (see courses/u1-job-map.md for the full spec).

Design rules from the spec, kept here as invariants:
- first questions must be easy (confidence builder, low drop-off);
- wrong answers map to course chapters (the mistake IS the selling point);
- distractors earn partial credit when they show partial understanding;
- the report states it is a placement suggestion, never a job promise;
- no salary/pass-rate predictions anywhere.
"""

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(prefix="/assessment", tags=["assessment"])

# ---------------------------------------------------------------------------
# question bank (12 of the spec's 20; quarter-reviewed, distractor logic
# follows courses/u1-job-map.md section 6)
# ---------------------------------------------------------------------------

# dims: L0 base / L1 fundamentals / direction / project
QUESTIONS: list[dict] = [
    # --- L0: easy openers, confidence first ---
    {
        "id": 1,
        "dim": "L0",
        "prompt": "想看某个进程占了多少内存，最直接的命令是？",
        "options": ["ls -l", "ps aux", "chmod 755", "git status"],
        "answer": 1,
        "partial": {3: 2},  # knows to check status, wrong tool
        "point": "Linux 进程与资源查看",
    },
    {
        "id": 2,
        "dim": "L0",
        "prompt": "`nums[1:3]` 作用在 `[10, 20, 30, 40]` 上的结果是？",
        "options": ["[10, 20]", "[20, 30]", "[20, 30, 40]", "报错"],
        "answer": 1,
        "partial": {2: 2},  # right values, wrong open/closed interval
        "point": "Python 切片语义",
    },
    {
        "id": 3,
        "dim": "L0",
        "prompt": "把本地的代码改动记录成一次可回退的提交，正确的顺序是？",
        "options": ["commit → add", "add → commit", "push → commit", "clone → add"],
        "answer": 1,
        "partial": {2: 2},  # knows commit is involved, order wrong
        "point": "Git 基本工作流",
    },
    {
        "id": 4,
        "dim": "L0",
        "prompt": "浏览器访问 https://example.com 时，默认使用的端口是？",
        "options": ["21", "443", "8080", "3306"],
        "answer": 1,
        "partial": {2: 2},  # recognizes a web-service port; HTTPS defaults to 443
        "point": "网络基础常识",
    },
    # --- L1: can you follow the u2/u3 classes ---
    {
        "id": 5,
        "dim": "L1",
        "prompt": "推理时 KV Cache 主要解决什么问题？",
        "options": ["减少显存占用", "避免重复计算历史 token 的 K/V", "加速训练收敛", "压缩模型权重"],
        "answer": 1,
        "partial": {0: 2},  # related to memory, causality reversed
        "point": "推理加速核心机制",
    },
    {
        "id": 6,
        "dim": "L1",
        "prompt": "训练 7B 模型时，显存占用通常**不包含**哪一项？",
        "options": ["模型参数", "梯度", "优化器状态", "浏览器缓存"],
        "answer": 3,
        "point": "训练显存构成",
    },
    {
        "id": 7,
        "dim": "L1",
        "prompt": "把一份 500 页的 PDF 喂给模型问答，为什么通常要先做分块（chunking）？",
        "options": [
            "让 PDF 变小好上传",
            "上下文窗口装不下全文，且长文本会稀释关键信息",
            "模型只接受 txt 格式",
            "分块能让模型参数变少",
        ],
        "answer": 1,
        "partial": {0: 2},  # surface-level operational reason, misses the real cause
        "point": "RAG 文档分块动机",
    },
    {
        "id": 8,
        "dim": "L1",
        "prompt": "一个服务容器反复重启，第一步最应该看什么？",
        "options": ["重装镜像", "容器日志里的退出原因", "换一台机器部署", "增加副本数"],
        "answer": 1,
        "partial": {3: 2},  # ops instinct but treats symptom
        "point": "容器故障排查路径",
    },
    # --- direction: which track fits the user ---
    {
        "id": 9,
        "dim": "DIR",
        "prompt": "业务方要求「同一张卡上把 7B 模型的吞吐提上去，延迟不能涨」，这属于哪个方向的核心工作？",
        "options": ["推理服务优化", "训练 Infra", "算力平台调度", "应用工程"],
        "answer": 0,
        "partial": {2: 2},  # platform manages resources, not per-service throughput
        "point": "方向判断：推理 vs 平台",
    },
    {
        "id": 10,
        "dim": "DIR",
        "prompt": "团队要「让 20 张卡自动分配给多个训练任务，谁空闲谁接活」，这属于哪个方向？",
        "options": ["推理服务优化", "训练 Infra", "算力平台调度", "应用工程"],
        "answer": 2,
        "point": "方向判断：平台调度",
    },
    # --- project: portfolio maturity ---
    {
        "id": 11,
        "dim": "PROJ",
        "prompt": "你的 RAG 项目「效果不错」，面试官追问命中率是怎么测的。最好的回答是？",
        "options": [
            "用户反馈挺好",
            "有 20 条标注问题，hit@3 是 0.8",
            "用了目前最好的模型",
            "没专门测过，但感觉准",
        ],
        "answer": 1,
        "partial": {0: 2},  # has feedback but no quantification
        "point": "项目指标意识",
    },
    {
        "id": 12,
        "dim": "PROJ",
        "prompt": "项目里检索效果突然变差，你首先做什么？",
        "options": [
            "直接换一个更强的模型",
            "对比改动前后的评测集分数，定位是分块、检索还是生成层劣化",
            "在群里问大家怎么办",
            "重启服务看看",
        ],
        "answer": 1,
        "partial": {0: 2},  # instinct to change something, no measurement
        "point": "Bad case 定位方法论",
    },
]

FULL_SCORE = 5  # per question
MAX_SCORE = len(QUESTIONS) * FULL_SCORE

DIM_LABELS = {
    "L0": "工程底座",
    "L1": "AI 通识",
    "DIR": "方向认知",
    "PROJ": "项目与表达",
}

# ---------------------------------------------------------------------------
# scoring & portrait
# ---------------------------------------------------------------------------


class QuizSubmit(BaseModel):
    """Answers: question id -> chosen option index (null = skipped)."""

    answers: dict[int, int | None] = Field(default_factory=dict)


def score_quiz(answers: dict[int, int | None]) -> dict:
    """Score per dimension, name the gaps, recommend courses.

    Returns the public report shape; total score is NOT exposed (spec
    section 6.2: score only ranks, never shown as an absolute number).
    """
    per_dim: dict[str, dict[str, int]] = {
        dim: {"got": 0, "full": 0} for dim in DIM_LABELS
    }
    wrong: list[dict] = []
    for q in QUESTIONS:
        dim_stats = per_dim[q["dim"]]
        dim_stats["full"] += FULL_SCORE
        chosen = answers.get(q["id"])
        if chosen is None:
            got = 0
        elif chosen == q["answer"]:
            got = FULL_SCORE
        else:
            got = q.get("partial", {}).get(chosen, 0)
            if got == 0:
                pass
        dim_stats["got"] += got
        if chosen != q["answer"]:
            wrong.append(
                {
                    "id": q["id"],
                    "dim": q["dim"],
                    "point": q["point"],
                    "answered": chosen is not None and got > 0,
                }
            )

    dims = []
    for dim, label in DIM_LABELS.items():
        stats = per_dim[dim]
        ratio = stats["got"] / stats["full"] if stats["full"] else 0
        dims.append(
            {
                "key": dim,
                "label": label,
                "ratio": round(ratio, 2),
                "band": _band(ratio),
            }
        )

    gaps = sorted(wrong, key=lambda w: (not w["answered"], 0))[:3]
    portrait, rec, alt = _portrait(dims)

    return {
        "dims": dims,
        "gaps": [
            {
                "id": g["id"],
                "dim": DIM_LABELS[g["dim"]],
                "point": g["point"],
            }
            for g in gaps
        ],
        "portrait": portrait,
        "recommend": rec,
        "alternative": alt,
        "disclaimer": "这是基于 12 道题的教学分班建议，不是能力定论，也不构成任何就业承诺。",
    }


def _band(ratio: float) -> str:
    if ratio >= 0.85:
        return "精通"
    if ratio >= 0.6:
        return "熟练"
    if ratio >= 0.4:
        return "及格"
    return "薄弱"


def _portrait(dims: list[dict]) -> tuple[str, str, str]:
    """Map dimension ratios to a portrait + course recommendation
    (spec section 7, simplified to the u-line MVP courses)."""
    by_key = {d["key"]: d["ratio"] for d in dims}
    l0, l1, direction = by_key["L0"], by_key["L1"], by_key["DIR"]

    if l0 < 0.6:
        return (
            "零基础起步者",
            "g2-prep-camp",
            "u2-foundation-camp",
        )
    if l1 < 0.5:
        return (
            "有底子、缺 AI 通识",
            "u2-foundation-camp",
            "u3-employment-camp",
        )
    if l1 >= 0.75 and direction >= 0.75 and by_key["PROJ"] >= 0.75:
        return (
            "可冲实战方向",
            "u3-employment-camp",
            "u2-foundation-camp",
        )
    return (
        "通识达标、项目待补",
        "u3-employment-camp",
        "u2-foundation-camp",
    )


# ---------------------------------------------------------------------------
# routes
# ---------------------------------------------------------------------------


@router.get("/questions")
def get_questions() -> list[dict]:
    """Public question bank without answer keys."""
    return [
        {"id": q["id"], "dim": q["dim"], "prompt": q["prompt"], "options": q["options"]}
        for q in QUESTIONS
    ]


@router.post("/submit")
def submit_quiz(body: QuizSubmit) -> dict:
    # reject answers to unknown questions or out-of-range options
    by_id = {q["id"]: q for q in QUESTIONS}
    cleaned: dict[int, int | None] = {}
    for qid, choice in body.answers.items():
        q = by_id.get(int(qid))
        if q is None:
            continue
        cleaned[int(qid)] = (
            choice if choice is not None and 0 <= choice < len(q["options"]) else None
        )
    return score_quiz(cleaned)
