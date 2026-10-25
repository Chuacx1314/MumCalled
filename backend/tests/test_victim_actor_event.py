# Ticket 37a (QA round 1, BUG-MUM-1). Written by the orchestrator; builders must not edit this file.
# The frontend logs Mum's own hang-up with actor "victim"; the backend rejected it with 422.
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_mum_hangup_event_with_victim_actor_is_accepted(fake_llm):
    cid = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"}).json()["call_id"]
    r = client.post(
        f"/api/calls/{cid}/events",
        json={"type": "call_ended", "actor": "victim", "payload": {"reason": "told_to_act"}, "t_ms": 5000},
    )
    assert r.status_code == 200
