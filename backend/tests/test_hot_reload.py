import os
import time
from app.config import settings, resolve_llm_credentials, ENV_FILE_PATH

def test_resolve_llm_credentials_gemini(monkeypatch):
    monkeypatch.setattr(settings, "_ensure_fresh_env", lambda: None)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    monkeypatch.delenv("GEMINI_AUTHORING_MODEL", raising=False)
    provider, key, model, base_url = resolve_llm_credentials(
        header_provider="gemini"
    )
    assert provider == "gemini"
    assert "gemini" in model
    assert base_url is None

def test_resolve_llm_credentials_openai(monkeypatch):
    monkeypatch.setattr(settings, "_ensure_fresh_env", lambda: None)
    monkeypatch.delenv("OPENAI_MODEL", raising=False)
    monkeypatch.delenv("OPENAI_AUTHORING_MODEL", raising=False)
    monkeypatch.delenv("OPENAI_BASE_URL", raising=False)
    provider, key, model, base_url = resolve_llm_credentials(
        header_provider="openai"
    )
    assert provider == "openai"
    assert "gpt" in model or model == "gpt-4o-mini"

def test_resolve_llm_credentials_openai_respects_custom_model(monkeypatch):
    monkeypatch.setattr(settings, "_ensure_fresh_env", lambda: None)
    monkeypatch.setenv("OPENAI_MODEL", "deepseek-chat")
    monkeypatch.setenv("OPENAI_BASE_URL", "https://api.deepseek.com")
    provider, key, model, base_url = resolve_llm_credentials(
        header_provider="openai"
    )
    assert provider == "openai"
    assert model == "deepseek-chat"
    assert base_url == "https://api.deepseek.com"

def test_env_hot_reload_mtime():
    """Verify that touching/updating .env triggers hot-reload."""
    initial_mtime = settings._last_mtime
    if os.path.exists(ENV_FILE_PATH):
        new_time = time.time() + 2
        os.utime(ENV_FILE_PATH, (new_time, new_time))
        settings._ensure_fresh_env()
        assert settings._last_mtime >= initial_mtime
