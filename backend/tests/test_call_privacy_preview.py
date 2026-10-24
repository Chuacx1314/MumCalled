from unittest.mock import AsyncMock, patch

from app.agents.victim_agent import VictimAgent
from app.schemas.call import CallTurnResponse
from app.services.privacy import PrivacyService


async def _fake_turn(**kwargs):
    state = kwargs["call_state"]
    return CallTurnResponse(call_id=state.call_id, reply="Ah boy, what happened?", state=state)


def _start_call(client):
    response = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert response.status_code == 200
    return response.json()["call_id"]


def _send(client, call_id, message):
    return client.post(f"/api/calls/{call_id}/message", json={"message": message, "t_ms": 1000})


def test_turn_response_includes_masked_privacy_preview(client):
    call_id = _start_call(client)
    message = "Call 012-3456789, my IC 850102-14-5566, transfer to account 114012345678"
    with patch("app.config.Settings.DLP_GATEWAY_URL", new=None), \
         patch.object(VictimAgent, "process_call_turn", new=AsyncMock(side_effect=_fake_turn)):
        response = _send(client, call_id, message)

    assert response.status_code == 200
    data = response.json()
    assert data["reply"] == "Ah boy, what happened?"
    preview = data["privacy_preview"]
    assert preview is not None
    assert preview["masked_by"] == "regex"
    assert "[PHONE MASKED]" in preview["masked_text"]
    assert "[IC MASKED]" in preview["masked_text"]
    assert "[ACCOUNT MASKED]" in preview["masked_text"]
    assert "012-3456789" not in preview["masked_text"]
    assert "850102-14-5566" not in preview["masked_text"]
    assert "114012345678" not in preview["masked_text"]


def test_privacy_preview_is_none_when_masker_raises(client):
    call_id = _start_call(client)
    with patch("app.config.Settings.DLP_GATEWAY_URL", new=None), \
         patch.object(VictimAgent, "process_call_turn", new=AsyncMock(side_effect=_fake_turn)), \
         patch.object(PrivacyService, "mask_text_with_source_async", new=AsyncMock(side_effect=RuntimeError("boom"))):
        response = _send(client, call_id, "Hello Mum, what happened?")

    assert response.status_code == 200
    data = response.json()
    assert "privacy_preview" in data
    assert data["privacy_preview"] is None
    assert data["reply"] == "Ah boy, what happened?"


def test_privacy_preview_reports_text_unchanged_when_nothing_to_mask(client):
    call_id = _start_call(client)
    with patch("app.config.Settings.DLP_GATEWAY_URL", new=None), \
         patch.object(VictimAgent, "process_call_turn", new=AsyncMock(side_effect=_fake_turn)):
        response = _send(client, call_id, "Hello Mum")

    preview = response.json()["privacy_preview"]
    assert preview == {"masked_text": "Hello Mum", "masked_by": "regex"}
