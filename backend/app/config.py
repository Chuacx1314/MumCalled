import os
from typing import Optional, Tuple
from dotenv import load_dotenv

ENV_FILE_PATH = os.path.join(os.path.dirname(__file__), "..", ".env")

class Settings:
    _last_mtime: float = 0.0

    def _ensure_fresh_env(self) -> None:
        """
        Hot-reloads .env if the file has been modified on disk since last read.
        Zero server restart required.
        """
        try:
            if os.path.exists(ENV_FILE_PATH):
                current_mtime = os.path.getmtime(ENV_FILE_PATH)
                if current_mtime > self._last_mtime:
                    load_dotenv(ENV_FILE_PATH, override=True)
                    self._last_mtime = current_mtime
            else:
                load_dotenv(ENV_FILE_PATH, override=True)
        except Exception:
            load_dotenv(ENV_FILE_PATH, override=True)

    @property
    def PORT(self) -> int:
        self._ensure_fresh_env()
        return int(os.getenv("PORT", 8000))

    @property
    def HOST(self) -> str:
        self._ensure_fresh_env()
        return os.getenv("HOST", "0.0.0.0")

    @property
    def LLM_PROVIDER(self) -> str:
        self._ensure_fresh_env()
        return os.getenv("LLM_PROVIDER", "gemini").lower().strip()

    # --- Google Gemini ---
    @property
    def GEMINI_API_KEY(self) -> Optional[str]:
        self._ensure_fresh_env()
        return os.getenv("GEMINI_API_KEY")

    @property
    def GEMINI_MODEL(self) -> str:
        self._ensure_fresh_env()
        return os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

    @property
    def GEMINI_AUTHORING_MODEL(self) -> str:
        self._ensure_fresh_env()
        return os.getenv("GEMINI_AUTHORING_MODEL", "gemini-3.5-flash")

    # --- OpenAI / Custom Compatible ---
    @property
    def OPENAI_API_KEY(self) -> Optional[str]:
        self._ensure_fresh_env()
        return os.getenv("OPENAI_API_KEY")

    @property
    def OPENAI_MODEL(self) -> str:
        self._ensure_fresh_env()
        return os.getenv("OPENAI_MODEL", "gpt-4o-mini")

    @property
    def OPENAI_AUTHORING_MODEL(self) -> str:
        self._ensure_fresh_env()
        return os.getenv("OPENAI_AUTHORING_MODEL", "gpt-4o")

    @property
    def OPENAI_BASE_URL(self) -> Optional[str]:
        self._ensure_fresh_env()
        return os.getenv("OPENAI_BASE_URL")

    # --- ElevenLabs TTS ---
    @property
    def ELEVENLABS_API_KEY(self) -> Optional[str]:
        self._ensure_fresh_env()
        return os.getenv("ELEVENLABS_API_KEY")

    @property
    def ELEVENLABS_VOICE_ID(self) -> str:
        self._ensure_fresh_env()
        return os.getenv("ELEVENLABS_VOICE_ID", "EXAVITQu4vr4xnSDxMaL")

    # --- DLP Gateway & Privacy ---
    @property
    def DLP_GATEWAY_URL(self) -> Optional[str]:
        self._ensure_fresh_env()
        url = os.getenv("DLP_GATEWAY_URL", "").strip()
        return url if url else None

    # --- Cloud Security & Anti-Abuse (Mode A) ---
    @property
    def APP_ACCESS_TOKEN(self) -> Optional[str]:
        self._ensure_fresh_env()
        token = os.getenv("APP_ACCESS_TOKEN", "").strip()
        return token if token else None

    @property
    def ALLOWED_ORIGINS(self) -> list[str]:
        self._ensure_fresh_env()
        raw = os.getenv("ALLOWED_ORIGINS", "*").strip()
        if raw == "*" or not raw:
            return ["*"]
        return [origin.strip() for origin in raw.split(",") if origin.strip()]

    @property
    def RATE_LIMIT_AI_PER_MINUTE(self) -> int:
        self._ensure_fresh_env()
        return int(os.getenv("RATE_LIMIT_AI_PER_MINUTE", 15))

    @property
    def RATE_LIMIT_AI_PER_HOUR(self) -> int:
        self._ensure_fresh_env()
        return int(os.getenv("RATE_LIMIT_AI_PER_HOUR", 120))

settings = Settings()
settings._ensure_fresh_env()

def resolve_llm_credentials(
    header_api_key: Optional[str] = None,
    header_provider: Optional[str] = None,
    header_model: Optional[str] = None,
    header_base_url: Optional[str] = None,
    for_authoring: bool = False
) -> Tuple[str, str, str, Optional[str]]:
    """
    Resolves the LLM provider, API key, model name, and base URL.
    Hot-reloads .env on every check.
    If for_authoring=True, uses the smarter 3.x authoring model (e.g. gemini-3.5-flash).
    Returns: (provider: "gemini"|"openai", api_key: str, model_name: str, base_url: Optional[str])
    """
    settings._ensure_fresh_env()

    provider = (header_provider or settings.LLM_PROVIDER or "").lower().strip()

    if not provider:
        if settings.GEMINI_API_KEY:
            provider = "gemini"
        elif settings.OPENAI_API_KEY:
            provider = "openai"
        else:
            provider = "gemini"

    if provider == "openai":
        resolved_key = (header_api_key or settings.OPENAI_API_KEY or "").strip()
        default_model = (settings.OPENAI_AUTHORING_MODEL or "gpt-4o") if for_authoring else (settings.OPENAI_MODEL or "gpt-4o-mini")
        resolved_model = (header_model or default_model).strip()
        resolved_base_url = (header_base_url or settings.OPENAI_BASE_URL or "").strip() or None
        return ("openai", resolved_key, resolved_model, resolved_base_url)

    # Default: Gemini
    resolved_key = (header_api_key or settings.GEMINI_API_KEY or "").strip()
    default_model = (settings.GEMINI_AUTHORING_MODEL or "gemini-3.5-flash") if for_authoring else (settings.GEMINI_MODEL or "gemini-3.5-flash-lite")
    resolved_model = (header_model or default_model).strip()
    return ("gemini", resolved_key, resolved_model, None)
