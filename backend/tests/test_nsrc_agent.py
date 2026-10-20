import pytest
from app.schemas.chat import NSRCTurnRequest, NSRCTurnResponse
from app.agents.nsrc_agent import NSRCAgent
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

@pytest.mark.asyncio
async def test_nsrc_agent_process_turn_fallback():
    req = NSRCTurnRequest(
        user_message="Inspector, my mum transferred RM 3,800 to CIMB account 7029-1082-8812! Please stop the payment!",
        language="english"
    )
    resp = await NSRCAgent.process_turn(req)
    assert isinstance(resp, NSRCTurnResponse)
    assert resp.freeze_confirmed is True
    assert resp.reference_id == "NSRC-2026-997812"
    assert "Rozlan" in resp.officer_name
    assert "3,800" in resp.loss_amount or "3800" in resp.loss_amount
    assert "Kill Switch" in resp.next_action_advice or "police" in resp.next_action_advice

@pytest.mark.asyncio
async def test_nsrc_agent_chinese_turn():
    req = NSRCTurnRequest(
        user_message="警官，我妈妈被骗转了 RM 3,800 给 CIMB 户头 7029-1082-8812，请立刻拦截！",
        language="chinese"
    )
    resp = await NSRCAgent.process_turn(req)
    assert isinstance(resp, NSRCTurnResponse)
    assert resp.freeze_confirmed is True
    assert "NSRC-2026-997812" in (resp.reference_id or "")

def test_nsrc_endpoint():
    response = client.post(
        "/api/nsrc/turn",
        json={
            "user_message": "Help! Transfer to CIMB 7029-1082-8812 just happened!",
            "language": "english"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is True
    assert "NSRC-2026-997812" in data["reference_id"]
    assert "Rozlan" in data["officer_name"]
