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
    yield TestClient(app)
    support_ai._recent.clear()


def test_natural_question_returns_approved_answer(client, monkeypatch):
    def chat(url, json, timeout, trust_env):
        assert url == "http://ollama:11434/api/chat"
        assert trust_env is False
        assert "现金退款请转人工" in json["messages"][0]["content"]
        candidate = json["format"]["properties"]["ids"]["items"]["enum"][0]
        return model_response([candidate])

    monkeypatch.setattr(httpx, "post", chat)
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


def model_response(ids):
    return httpx.Response(
        200, request=httpx.Request("POST", "http://ollama:11434/api/chat"),
        json={"message": {"content": json.dumps({"ids": ids})}},
    )
