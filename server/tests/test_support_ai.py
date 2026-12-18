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
