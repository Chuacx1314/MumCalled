# Ticket 02 (call-realism). Written by the orchestrator; builders must not edit this file.
from fastapi.testclient import TestClient
from app.main import app
from app.services.call_service import call_service

client = TestClient(app)


def _start():
    res = client.post("/api/calls/start", json={"scenario_id": "pdrm_saman_vbs_zip"})
    assert res.status_code == 200
    return res.json()["call_id"]


def test_resume_reopens_an_ended_call_and_keeps_state():
    call_id = _start()
    state = call_service.get_call(call_id)
    state.ended = True
    state.money_lost = 3800.0
    state.disclosed_facts.append("plate_number")

    res = client.post(f"/api/calls/{call_id}/resume")
    assert res.status_code == 200
    body = res.json()
    assert body["ended"] is False
    assert body["money_lost"] == 3800.0
    assert "plate_number" in body["disclosed_facts"]


def test_resume_unknown_call_is_404():
    assert client.post("/api/calls/nope-123/resume").status_code == 404
