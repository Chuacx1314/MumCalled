import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.llm_client import LLMClient, ScriptedFakeLLM
from app.services.security import rate_limiter
@pytest.fixture(autouse=True)
def clean_rate_limiter():
    rate_limiter.reset_for_testing()
    yield
    rate_limiter.reset_for_testing()

@pytest.fixture
def client():
    rate_limiter.reset_for_testing()
    return TestClient(app)

@pytest.fixture
def fake_llm():
    """
    Plugs a ScriptedFakeLLM into LLMClient for the duration of the test,
    ensuring backend tests run deterministically with NO API key required.
    """
    fake = ScriptedFakeLLM()
    LLMClient.set_fake(fake)
    yield fake
    LLMClient.reset_fake()
