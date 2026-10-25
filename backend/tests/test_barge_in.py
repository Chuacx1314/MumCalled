# Ticket 06 (call-realism). Written by the orchestrator; builders must not edit this file.
import json
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_turn_tells_mum_she_was_cut_off(fake_llm):
    cid = client.post("/api/calls/start", json={"scenario_id": "pdrm_saman_vbs_zip"}).json()["call_id"]
    res = client.post(f"/api/calls/{cid}/message", json={
        "message": "Mum, stop. Listen to me.",
        "t_ms": 5000,
        "interrupted_text": "Aiyo boy the police—",
    })
    assert res.status_code == 200
    sent = json.dumps(fake_llm.calls, default=str).lower()
    assert "aiyo boy the police" in sent
    assert "cut off" in sent or "interrupted" in sent


def test_interrupted_text_is_optional(fake_llm):
    cid = client.post("/api/calls/start", json={"scenario_id": "pdrm_saman_vbs_zip"}).json()["call_id"]
    res = client.post(f"/api/calls/{cid}/message", json={"message": "hello mum", "t_ms": 1000})
    assert res.status_code == 200
