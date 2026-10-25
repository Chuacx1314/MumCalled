# Ticket 13b (call-realism). Written by the orchestrator; builders must not edit this file.
import json
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)
ALLOWED = {"semak-reports", "whois-registrar", "whois-age", "scan-detections", "scan-real-type"}
URL = "/api/debrief/expert-script"


def _post(body):
    r = client.post(URL, json=body)
    assert r.status_code == 200, r.text
    return r.json()["steps"]


def test_llm_steps_are_returned_and_bad_spots_dropped(fake_llm):
    fake_llm.set_responses([json.dumps({"steps": [
        {"say": "First, stay calm and check the link.", "tool": "domain_lookup", "spot": "whois-age", "caption": "Domain is 3 days old"},
        {"say": "Look here.", "tool": "file_scan", "spot": "made-up-spot", "caption": "x"},
        {"say": "Now call 997."},
    ]})])
    steps = _post({"scenario_id": "pos_laju_fpx"})
    assert [s["say"] for s in steps] == ["First, stay calm and check the link.", "Look here.", "Now call 997."]
    assert steps[0]["spot"] == "whois-age"
    assert steps[1].get("spot") is None
    assert all(s.get("spot") in ALLOWED | {None} for s in steps)


def test_helper_timeline_goes_into_the_prompt(fake_llm):
    fake_llm.set_responses([json.dumps({"steps": [{"say": "ok"}]})])
    _post({"scenario_id": "pos_laju_fpx", "helper_timeline": [{"type": "link_clicked", "actor": "mum", "payload": {"url": "poslaju-fee.com"}}]})
    sent = json.dumps(fake_llm.last_call())
    assert "link_clicked" in sent


def test_llm_failure_uses_scripted_fallback(fake_llm):
    for sid in ["pos_laju_fpx", "pdrm_saman_vbs_zip"]:
        fake_llm.set_responses([RuntimeError("down")])
        steps = _post({"scenario_id": sid})
        assert len(steps) >= 3, sid
        assert any(s.get("spot") in ALLOWED for s in steps), sid
        assert all(s["say"].strip() for s in steps)


def test_bad_json_uses_fallback(fake_llm):
    fake_llm.set_responses(["not json at all"])
    assert len(_post({"scenario_id": "pos_laju_fpx"})) >= 3


def test_unknown_scenario_404(fake_llm):
    assert client.post(URL, json={"scenario_id": "nope"}).status_code == 404
