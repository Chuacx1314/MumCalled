# Ticket 12 (call-realism). Written by the orchestrator; builders must not edit this file.
import asyncio
import httpx
from app.services import elevenlabs_service as mod
from app.agents.victim_agent import VictimAgent
from app.services.scenario_service import scenario_service
from app.services.call_service import call_service


class _Resp:
    status_code = 200
    content = b"mp3"
    text = ""


def _capture(monkeypatch):
    seen = {}

    async def fake_post(self, url, headers=None, json=None):
        seen["url"], seen["json"] = url, json
        return _Resp()

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    return seen


def test_uses_v3_model_and_keeps_audio_tags(monkeypatch):
    seen = _capture(monkeypatch)
    out = asyncio.run(mod.ElevenLabsService.synthesize_speech("[gasps] Aiyo boy!", api_key="k", emotional_state="PANIC_MAX"))
    assert out == b"mp3"
    assert seen["json"]["model_id"] == "eleven_v3"
    assert "[gasps]" in seen["json"]["text"]


def test_expert_role_uses_expert_voice(monkeypatch):
    monkeypatch.setenv("ELEVENLABS_EXPERT_VOICE_ID", "EXPERTVOICE123")
    seen = _capture(monkeypatch)
    asyncio.run(mod.ElevenLabsService.synthesize_speech("Let's check the account first.", api_key="k", role="expert"))
    assert "EXPERTVOICE123" in seen["url"]


def test_model_can_be_overridden_by_env(monkeypatch):
    monkeypatch.setenv("ELEVENLABS_MODEL_ID", "eleven_multilingual_v2")
    seen = _capture(monkeypatch)
    asyncio.run(mod.ElevenLabsService.synthesize_speech("hi", api_key="k"))
    assert seen["json"]["model_id"] == "eleven_multilingual_v2"


def test_mum_prompt_asks_for_audio_tags_and_broken_speech():
    sc = scenario_service.get_scenario("pdrm_saman_vbs_zip")
    p = VictimAgent.build_system_prompt(sc, call_service.create_call("pdrm_saman_vbs_zip").state)
    assert "[gasps]" in p
    assert "audio tag" in p.lower()
