import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.services import support_ai


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(settings, "support_ollama_url", "http://ollama:11434")
    monkeypatch.setattr(settings, "support_ai_rules", "现金退款请转人工")
    support_ai._recent.clear()
    support_ai._embed_ready = False
    support_ai._embed_rows = None
    yield TestClient(app)
    support_ai._recent.clear()
    support_ai._embed_ready = False
    support_ai._embed_rows = None


def test_natural_question_returns_approved_answer(client, monkeypatch):
    def post(url, json, timeout, trust_env):
        assert trust_env is False
        if url.endswith("/api/embed"):
            return embed_response(url, len(json["input"]))
        assert url == "http://ollama:11434/api/chat"
        assert "现金退款请转人工" in json["messages"][0]["content"]
        candidate = json["format"]["properties"]["ids"]["items"]["enum"][0]
        return model_response([candidate])

    monkeypatch.setattr(httpx, "post", post)
    response = client.post("/support/answer", json={"question": "公司想让小组试跑销售报表，有现成流程吗"})
    payload = response.json()
    assert response.headers["Cache-Control"] == "no-store"
    assert payload["status"] == "matched"
    answer = payload["answers"][0]
    approved = next(row for row in support_ai._catalog() if row["id"] == answer["id"])
    assert answer["answer"] == approved["answer"]
    assert answer["links"] == approved["links"]


@pytest.mark.parametrize("ids, status", [([], "handoff"), (["invented"], "unavailable")])
def test_no_match_and_invalid_model_results(client, monkeypatch, ids, status):
    monkeypatch.setattr(httpx, "post", lambda *args, **kwargs: model_response(ids))
    assert client.post("/support/answer", json={"question": "请问你支持什么课程"}).json() == {
        "status": status, "answers": [],
    }


def test_contact_details_and_disabled_model_do_not_call_ollama(client, monkeypatch):
    def unexpected_call(*args, **kwargs):
        pytest.fail("The model should not receive this question")

    monkeypatch.setattr(httpx, "post", unexpected_call)
    assert client.post("/support/answer", json={"question": "请回复我 user@example.test"}).json()["status"] == "handoff"
    monkeypatch.setattr(settings, "support_ollama_url", "")
    assert client.post("/support/answer", json={"question": "能先看一个公开案例吗"}).json()["status"] == "unavailable"


def test_out_of_scope_requests_hand_off_without_calling_model(client, monkeypatch):
    monkeypatch.setattr(httpx, "post", lambda *args, **kwargs: pytest.fail("Model must not run"))
    for question in ["帮我写个老板周报", "帮我做一份 PPT", "帮我订一张去北京的机票", "今天天气怎么样", "讲个笑话"]:
        assert client.post("/support/answer", json={"question": question}).json()["status"] == "handoff"
    assert client.post("/support/answer", json={"question": "帮我写个周报"}).json()["status"] == "handoff"


@pytest.mark.parametrize("question", [
    "今天股市怎么样",                    # 财经行情
    "附近有什么好吃的",                  # 生活
    "我失恋了该怎么办",                  # 情感
    "老师电话号码多少",                  # 个人联系方式
    "怎么联系李老师",
    "这个课程有英文版吗",                # 版本/翻译
    "什么时候出iOS版",
    "能发我一份课程合同样本吗",           # 合同模板
    "学了能找到工作吗",                  # 就业保障
    "你们的服务器用什么GPU卡？",         # 硬件规格
])
def test_expanded_out_of_scope_classes_hand_off_without_calling_model(client, monkeypatch, question):
    monkeypatch.setattr(httpx, "post", lambda *args, **kwargs: pytest.fail("Model must not run"))
    assert client.post("/support/answer", json={"question": question}).json()["status"] == "handoff"


def test_legit_phrasings_not_blocked_by_out_of_scope_regex():
    for question in [
        "讲师都是什么背景",
        "能包就业吗",
        "零基础怎么选课？",
        "没基础能跟上吗",
        "下一期训战营什么时候开",
        "怎么申请退款",
        "周报怎么写",
        "怎么高效写业务周报",
        "我的订单状态查不到",
        "企业培训怎么对接",
        "想学GPU平台怎么选",
        "能先看一个公开案例吗",
    ]:
        assert not support_ai.OUT_OF_SCOPE_STANDALONE.search(question), question
        assert not (
            support_ai.OUT_OF_SCOPE_INTENT.search(question)
            and support_ai.OUT_OF_SCOPE_TOPIC.search(question)
        ), question


def test_weak_match_hands_off_without_calling_model(client, monkeypatch):
    rows = support_ai._catalog()
    monkeypatch.setattr(support_ai, "_embed_all", lambda: [[0.1, 0.2, 0.3]] * len(rows))
    monkeypatch.setattr(support_ai, "_embed_query", lambda question: [1.0, 0.0, 0.0])
    monkeypatch.setattr(httpx, "post", lambda *args, **kwargs: pytest.fail("Model must not run"))
    assert client.post("/support/answer", json={"question": "请问学院的营收数据是多少"}).json()["status"] == "handoff"


def test_strong_match_still_reaches_model(client, monkeypatch):
    rows = support_ai._catalog()
    monkeypatch.setattr(support_ai, "_embed_all", lambda: [[0.1, 0.2, 0.3]] * len(rows))
    monkeypatch.setattr(support_ai, "_embed_query", lambda question: [0.1, 0.2, 0.3])

    def post(url, json, timeout, trust_env):
        assert url.endswith("/api/chat")
        candidate = json["format"]["properties"]["ids"]["items"]["enum"][0]
        return model_response([candidate])

    monkeypatch.setattr(httpx, "post", post)
    assert client.post("/support/answer", json={"question": "专业课怎么收费？"}).json()["status"] == "matched"


def model_response(ids):
    return httpx.Response(
        200, request=httpx.Request("POST", "http://ollama:11434/api/chat"),
        json={"message": {"content": json.dumps({"ids": ids})}},
    )


def embed_response(url, count):
    return httpx.Response(
        200, request=httpx.Request("POST", url),
        json={"embeddings": [[0.1, 0.2, 0.3] for _ in range(count)]},
    )
