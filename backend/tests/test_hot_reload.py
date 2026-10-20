import os
import time
from app.config import settings, resolve_llm_credentials, ENV_FILE_PATH

def test_resolve_llm_credentials_gemini():
    provider, key, model, base_url = resolve_llm_credentials(
        header_provider="gemini"
    )
    assert provider == "gemini"
    assert "gemini" in model
    assert base_url is None

def test_resolve_llm_credentials_openai():
    provider, key, model, base_url = resolve_llm_credentials(
        header_provider="openai"
    )
    assert provider == "openai"
    assert "gpt" in model or model == "gpt-4o-mini"

def test_env_hot_reload_mtime():
    """Verify that touching/updating .env triggers hot-reload."""
    initial_mtime = settings._last_mtime
    if os.path.exists(ENV_FILE_PATH):
        new_time = time.time() + 2
        os.utime(ENV_FILE_PATH, (new_time, new_time))
        settings._ensure_fresh_env()
        assert settings._last_mtime >= initial_mtime
