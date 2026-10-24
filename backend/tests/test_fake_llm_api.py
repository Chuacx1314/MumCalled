import pytest
from app import config as app_config
from app.services.llm_client import LLMClient, ScriptedFakeLLM, ToolCall

# Variables that LLM credential resolution (and the access check) read.
LLM_ENV_VARS = (
    "LLM_PROVIDER",
    "GEMINI_API_KEY",
    "GEMINI_MODEL",
    "GEMINI_AUTHORING_MODEL",
    "OPENAI_API_KEY",
    "OPENAI_MODEL",
    "OPENAI_AUTHORING_MODEL",
    "OPENAI_BASE_URL",
    "APP_ACCESS_TOKEN",
)

@pytest.fixture(autouse=True)
def no_real_llm_credentials(monkeypatch):
    """
    Keeps this file hermetic: a real backend/.env must not leak a key into
    the "no API key" tests. settings re-reads .env through load_dotenv, so
    stop that loader for the test and clear the LLM variables.
    """
    monkeypatch.setattr(app_config, "load_dotenv", lambda *args, **kwargs: False)
    for name in LLM_ENV_VARS:
        monkeypatch.delenv(name, raising=False)

def test_chat_turn_with_fake_llm_no_api_key(client, fake_llm):
    """
    Seam 1 API Test:
    Plugs scripted fake LLM into the FastAPI test client.
    Verifies that the endpoint runs and succeeds with 200 OK without any real API key,
    returning the scripted response.
    """
    fake_llm.set_responses([
        '{"reply": "Ah Boy, help me check Pos Laju tracking number!", "emotional_state": "DISTRESSED"}'
    ])

    payload = {
        "scenario_id": "pos_laju_fpx",
        "user_message": "Mum, what did the message say?",
        "conversation_history": [],
        "disclosed_fact_ids": [],
        "turn_count": 1,
        "call_mode": True
    }

    # Call endpoint with NO API key in headers
    response = client.post("/api/chat/turn", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "Ah Boy, help me check Pos Laju" in data["reply"]
    assert len(fake_llm.calls) == 1
    assert any(m.get("content") == "Mum, what did the message say?" for m in fake_llm.calls[0]["messages"])

@pytest.mark.asyncio
async def test_llm_client_without_fake_requires_key():
    """
    Verifies that without fake plugged in and without API key, LLMClient raises ValueError.
    """
    assert LLMClient._fake is None
    with pytest.raises(ValueError, match="No API Key configured"):
        await LLMClient.generate_response(messages=[{"role": "user", "content": "ping"}])

def test_llm_test_endpoint_with_fake_llm(client, fake_llm):
    """
    Verifies /api/llm/test endpoint returns plain text reply with fake LLM and no API key.
    """
    fake_llm.set_responses(["PONG"])
    response = client.post("/api/llm/test")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["reply"] == "PONG"

def test_llm_test_endpoint_without_fake_fails_when_no_key(client):
    """
    Verifies /api/llm/test endpoint fails when no fake is plugged in and no key is configured.
    """
    assert LLMClient._fake is None
    response = client.post("/api/llm/test")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is False
    assert "Missing API key" in data["error"]
