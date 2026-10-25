# Ticket 09 (call-realism). Written by the orchestrator; builders must not edit this file.
import json
from fastapi.testclient import TestClient
from app.main import app
from app.services.scenario_service import scenario_service

client = TestClient(app)
MVP = ["pdrm_saman_vbs_zip", "pos_laju_fpx"]


def _start(sid="pdrm_saman_vbs_zip"):
    return client.post("/api/calls/start", json={"scenario_id": sid}).json()["call_id"]


def test_mvp_scenarios_define_a_timed_pressure_script():
    for sid in MVP:
        sc = scenario_service.get_scenario(sid)
        events = [e if isinstance(e, dict) else e.model_dump() for e in sc.pressure_events]
        assert len(events) >= 3, sid
        kinds = {e["kind"] for e in events}
        assert {"sms", "call_waiting"} <= kinds, sid
        times = [e["at_s"] for e in events]
        assert times == sorted(times), sid
        for e in events:
            assert e["id"] and e["sender"] and e["fallback_text"]


def test_no_events_before_first_due_time(fake_llm):
    cid = _start()
    res = client.post(f"/api/calls/{cid}/pressure", json={"t_ms": 0})
    assert res.status_code == 200
    assert res.json()["events"] == []


def test_due_events_are_delivered_once_with_text(fake_llm):
    cid = _start()
    first = client.post(f"/api/calls/{cid}/pressure", json={"t_ms": 3_600_000}).json()
    assert len(first["events"]) >= 3
    for e in first["events"]:
        assert e["text"].strip()
        assert e["kind"] in {"sms", "email", "call_waiting"}
    assert "reply" in first
    again = client.post(f"/api/calls/{cid}/pressure", json={"t_ms": 3_600_000}).json()
    assert again["events"] == []


def test_mum_is_told_about_the_event(fake_llm):
    cid = _start()
    client.post(f"/api/calls/{cid}/pressure", json={"t_ms": 3_600_000})
    sent = json.dumps([c for c in fake_llm.calls], default=str)
    first = scenario_service.get_scenario("pdrm_saman_vbs_zip").pressure_events[0]
    sender = first["sender"] if isinstance(first, dict) else first.sender
    assert sender in sent


def test_wording_falls_back_when_llm_fails(fake_llm):
    fake_llm.set_responses([RuntimeError("down")] * 20)
    cid = _start()
    body = client.post(f"/api/calls/{cid}/pressure", json={"t_ms": 3_600_000}).json()
    assert body["events"] and all(e["text"].strip() for e in body["events"])


def test_unknown_call_404():
    assert client.post("/api/calls/nope/pressure", json={"t_ms": 0}).status_code == 404
