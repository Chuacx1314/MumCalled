import os
import re
import httpx
from typing import Optional

ELEVENLABS_API_URL = "https://api.elevenlabs.io/v1/text-to-speech"
# Default popular female voice (Bella: warm, expressive mother figure, 100% compatible with Free & Paid accounts)
DEFAULT_VOICE_ID = "EXAVITQu4vr4xnSDxMaL"
# Calm pre-made voice used for the "expert" role (the Debrief/helper voice)
DEFAULT_EXPERT_VOICE_ID = "JBFqnCBsd6RMkjVDRZzb"
DEFAULT_MODEL_ID = "eleven_v3"

# Same rule as frontend/src/utils/audioTags.ts: [word] or [two words], lowercase, max 20 chars inside.
_AUDIO_TAG_RE = re.compile(r"\[([a-z]+(?: [a-z]+)?)\]")


def get_model_id() -> str:
    return (os.getenv("ELEVENLABS_MODEL_ID") or DEFAULT_MODEL_ID).strip()


def strip_audio_tags(text: str) -> str:
    def _repl(match: "re.Match[str]") -> str:
        return "" if len(match.group(1)) <= 20 else match.group(0)

    out = _AUDIO_TAG_RE.sub(_repl, text)
    out = re.sub(r" {2,}", " ", out)
    return out.strip()


class ElevenLabsService:
    """
    High-Fidelity ElevenLabs Voice Synthesis Service:
    Generates realistic speech with emotional tremor and natural breathing pauses.
    Default model is 'eleven_v3' (reads audio tags such as [gasps] written into the text).
    Older models ('eleven_multilingual_v2') get the audio tags stripped first.
    """

    @staticmethod
    def get_api_key(header_key: Optional[str] = None) -> Optional[str]:
        if header_key and header_key.strip():
            return header_key.strip()
        from app.config import settings
        return settings.ELEVENLABS_API_KEY

    @staticmethod
    async def synthesize_speech(
        text: str,
        voice_id: Optional[str] = None,
        api_key: Optional[str] = None,
        emotional_state: Optional[str] = None,
        role: Optional[str] = None
    ) -> Optional[bytes]:
        key = ElevenLabsService.get_api_key(api_key)
        if not key or not key.strip():
            return None

        from app.config import settings
        if role == "expert":
            chosen_voice = (os.getenv("ELEVENLABS_EXPERT_VOICE_ID") or DEFAULT_EXPERT_VOICE_ID).strip()
        else:
            chosen_voice = (voice_id or settings.ELEVENLABS_VOICE_ID or DEFAULT_VOICE_ID).strip()
        url = f"{ELEVENLABS_API_URL}/{chosen_voice}"

        headers = {
            "xi-api-key": key.strip(),
            "Content-Type": "application/json",
            "Accept": "audio/mpeg"
        }

        model_id = get_model_id()
        is_v3 = model_id.startswith("eleven_v3")
        is_panic = "PANIC" in (emotional_state or "").upper() if emotional_state else False

        if is_v3:
            # v3 only accepts stability 0.0, 0.5 or 1.0
            voice_settings = {
                "stability": 0.0 if is_panic else 0.5,
                "similarity_boost": 0.82,
                "use_speaker_boost": True
            }
            spoken_text = text
        else:
            # Dynamic stability and style modulation based on Mum's emotional panic
            voice_settings = {
                "stability": 0.32 if is_panic else 0.52,
                "similarity_boost": 0.82,
                "style": 0.42 if is_panic else 0.20,
                "use_speaker_boost": True
            }
            spoken_text = strip_audio_tags(text)

        payload = {
            "text": spoken_text,
            "model_id": model_id,
            "voice_settings": voice_settings
        }

        try:
            # Set verify=False to avoid Windows/local corporate SSL proxy certificate issues
            async with httpx.AsyncClient(verify=False, timeout=25.0) as client:
                resp = await client.post(url, headers=headers, json=payload)
                if resp.status_code == 200:
                    return resp.content

                # Intelligent Free-Tier Fallback:
                # If chosen voice returns 402 ("Free users cannot use library voices via API")
                # or 404, automatically retry with official pre-made voice (Bella)
                if resp.status_code in [402, 404] and chosen_voice != DEFAULT_VOICE_ID:
                    print(f"[ElevenLabsService] Voice '{chosen_voice}' not accessible on this plan ({resp.status_code}: {resp.text}). Falling back to pre-made voice '{DEFAULT_VOICE_ID}'...")
                    fallback_url = f"{ELEVENLABS_API_URL}/{DEFAULT_VOICE_ID}"
                    resp_fb = await client.post(fallback_url, headers=headers, json=payload)
                    if resp_fb.status_code == 200:
                        return resp_fb.content
                    else:
                        print(f"[ElevenLabsService] Fallback synthesis error {resp_fb.status_code}: {resp_fb.text}")
                        return None

                print(f"[ElevenLabsService] Synthesis error {resp.status_code}: {resp.text}")
                return None
        except Exception as e:
            print(f"[ElevenLabsService] Network request failed: {e}")
            return None

elevenlabs_service = ElevenLabsService()
