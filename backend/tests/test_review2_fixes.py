# Tickets 24, 25 (call-realism). Written by the orchestrator; builders must not edit this file.
from fastapi.testclient import TestClient
from app.main import app
from app.agents.victim_agent import VictimAgent
from app.services.call_service import call_service

client = TestClient(app)


def _tool(name):
    tools = getattr(VictimAgent, "TOOLS", None) or getattr(__import__("app.agents.victim_agent", fromlist=["x"]), "VICTIM_TOOLS", None)
    if tools is None:
        import app.agents.victim_agent as m
        tools = next(v for v in vars(m).values() if isinstance(v, list) and v and isinstance(v[0], dict) and "function" in v[0])
    return next(t for t in tools if t["function"]["name"] == name)


def test_end_call_tool_description_matches_rules():
    d = _tool("end_call")["function"]["description"].lower()
    assert "resolved" not in d
    assert "rude" in d and "bank" in d


def test_pressure_not_consumed_while_call_ended(fake_llm):
    cid = client.post("/api/calls/start", json={"scenario_id": "pdrm_saman_vbs_zip"}).json()["call_id"]
    call_service.get_call(cid).ended = True
    first = client.post(f"/api/calls/{cid}/pressure", json={"t_ms": 3_600_000}).json()
    assert first["events"] == []
    client.post(f"/api/calls/{cid}/resume")
    second = client.post(f"/api/calls/{cid}/pressure", json={"t_ms": 3_600_000}).json()
    assert len(second["events"]) >= 3


def test_pressure_uses_the_helpers_key(fake_llm):
    cid = client.post("/api/calls/start", json={"scenario_id": "pdrm_saman_vbs_zip"}).json()["call_id"]
    client.post(f"/api/calls/{cid}/pressure", json={"t_ms": 3_600_000}, headers={"X-Gemini-Key": "HELPER-KEY-123"})
    assert any("HELPER-KEY-123" in repr(c) for c in fake_llm.calls)
