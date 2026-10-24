from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api import scenarios, chat, investigate, grade, tts, nsrc, intel, privacy, calls, tools, hotline, debrief
from app.config import settings, resolve_llm_credentials
from app.services.security import require_ai_access

app = FastAPI(
    title="Mum Called: Scam Response Simulator API",
    description="Stateless Backend and Multi-Agent Engine for Track 3 Scam Defence & Awareness Hackathon.",
    version="1.0.0"
)

# CORS Middleware (allowing frontend development, preview hosts, and Cloudflare Pages)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API Routers
app.include_router(scenarios.router)
app.include_router(chat.router)
app.include_router(calls.router)
app.include_router(investigate.router)
app.include_router(grade.router)
app.include_router(tts.router)
app.include_router(nsrc.router)
app.include_router(hotline.router)
app.include_router(intel.router)
app.include_router(privacy.router)
app.include_router(tools.router)
app.include_router(debrief.router)

import time
from app.services.llm_client import LLMClient

@app.get("/health")
def health_check():
    provider, api_key, call_model, base_url = resolve_llm_credentials(for_authoring=False)
    _, _, authoring_model, _ = resolve_llm_credentials(for_authoring=True)
    return {
        "status": "healthy",
        "service": "Mum Called Backend",
        "version": "1.0.0",
        "llm": {
            "provider": provider,
            "call_model": call_model,
            "authoring_model": authoring_model,
            "model": call_model,
            "base_url": base_url,
            "has_key": bool(api_key)
        },
        "has_gemini_key": bool(settings.GEMINI_API_KEY),
        "has_openai_key": bool(settings.OPENAI_API_KEY),
        "has_elevenlabs_key": bool(settings.ELEVENLABS_API_KEY),
        "has_app_token": bool(settings.APP_ACCESS_TOKEN)
    }

@app.post("/api/llm/test", dependencies=[require_ai_access])
async def test_llm_connection():
    """
    Directly pings the active LLM provider configured in backend/.env to verify credentials and connectivity.
    """
    provider, api_key, call_model, base_url = resolve_llm_credentials(for_authoring=False)
    _, _, authoring_model, _ = resolve_llm_credentials(for_authoring=True)
    if not api_key and LLMClient._fake is None:
        return {
            "success": False,
            "provider": provider,
            "model": call_model,
            "call_model": call_model,
            "authoring_model": authoring_model,
            "error": f"Missing API key for provider '{provider}' in backend/.env"
        }

    start_time = time.time()
    try:
        reply = await LLMClient.generate_response(
            messages=[{"role": "user", "content": "Ping! Please reply with 'PONG'"}],
            max_output_tokens=20
        )
        latency_ms = int((time.time() - start_time) * 1000)
        return {
            "success": True,
            "provider": provider,
            "model": call_model,
            "call_model": call_model,
            "authoring_model": authoring_model,
            "reply": reply,
            "latency_ms": latency_ms
        }
    except Exception as e:
        latency_ms = int((time.time() - start_time) * 1000)
        return {
            "success": False,
            "provider": provider,
            "model": call_model,
            "call_model": call_model,
            "authoring_model": authoring_model,
            "error": str(e),
            "latency_ms": latency_ms
        }

@app.get("/")
def root():
    return {
        "message": "Welcome to Mum Called API. Explore docs at /docs",
        "endpoints": [
            "/health",
            "/api/scenarios",
            "/api/calls/start",
            "/api/chat/turn"
        ]
    }
