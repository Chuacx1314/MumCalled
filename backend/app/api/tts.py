import io
from fastapi import APIRouter, Header, Response, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from typing import Optional

from app.config import settings
from app.services.elevenlabs_service import elevenlabs_service, get_model_id
from app.services.security import require_ai_access

router = APIRouter(prefix="/api/tts", tags=["TTS"])

class SpeakRequest(BaseModel):
    text: str = Field(..., description="Text content to synthesize")
    voice_id: Optional[str] = Field(None, description="ElevenLabs voice ID")
    api_key: Optional[str] = Field(None, description="ElevenLabs API Key passed from client")
    emotional_state: Optional[str] = Field(None, description="Current emotional state of speaker (e.g. PANIC_MAX)")
    role: Optional[str] = Field(None, description="Speaker role; 'expert' uses the expert voice")

@router.get("/status")
def get_tts_status(
    x_elevenlabs_key: Optional[str] = Header(None, alias="x-elevenlabs-key")
):
    """
    Check availability of ElevenLabs neural speech engine.
    """
    has_key = bool((x_elevenlabs_key and x_elevenlabs_key.strip()) or settings.ELEVENLABS_API_KEY)
    return {
        "status": "ok",
        "has_elevenlabs_key": has_key,
        "default_voice_id": settings.ELEVENLABS_VOICE_ID,
        "model_id": get_model_id(),
        "fallback_engine": "web_speech_api"
    }

@router.post("/speak", dependencies=[require_ai_access])
async def speak(
    req: SpeakRequest,
    x_elevenlabs_key: Optional[str] = Header(None, alias="x-elevenlabs-key"),
    x_elevenlabs_voice_id: Optional[str] = Header(None, alias="x-elevenlabs-voice-id")
):
    """
    Synthesizes speech using ElevenLabs API.
    If key is present and call succeeds, returns raw MP3 audio stream (audio/mpeg).
    If no key or ElevenLabs fails, returns JSON directing the client to gracefully fall back to Web Speech API.
    """
    key = req.api_key or x_elevenlabs_key or settings.ELEVENLABS_API_KEY
    if not key or not key.strip():
        return JSONResponse(
            status_code=status.HTTP_200_OK,
            content={
                "success": False,
                "engine": "web_speech",
                "message": "No ElevenLabs API key found. Fall back to local Web Speech API synthesis."
            }
        )

    voice_id = req.voice_id or x_elevenlabs_voice_id or settings.ELEVENLABS_VOICE_ID

    audio_bytes = await elevenlabs_service.synthesize_speech(
        text=req.text,
        voice_id=voice_id,
        api_key=key,
        emotional_state=req.emotional_state,
        role=req.role
    )

    if audio_bytes:
        return Response(
            content=audio_bytes,
            media_type="audio/mpeg",
            headers={
                "Content-Disposition": "inline; filename=speech.mp3",
                "X-TTS-Engine": "elevenlabs",
                "X-ElevenLabs-Voice": voice_id
            }
        )

    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={
            "success": False,
            "engine": "web_speech",
            "message": "ElevenLabs synthesis failed (quota, invalid key, or network). Fall back to Web Speech API."
        }
    )
