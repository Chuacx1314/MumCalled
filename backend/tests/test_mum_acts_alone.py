# Ticket 41c1 (Mum acts alone if ignored). Written by the orchestrator; builders must not edit this file.
# After the helper ignores her, Mum takes the scammer's bait herself: deterministic, no LLM call.
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def start(sid="pos_laju_fpx"):
    return client.post("/api/calls/start", json={"scenario_id": sid}).json()["call_id"]


def test_mum_takes_the_scammer_call_bait_and_hangs_up(fake_llm):
    cid = start()
    r = client.post(f"/api/calls/{cid}/acts-alone", json={"t_ms": 90000})
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["reply"].strip()
    acted = [e for e in data["events"] if e["type"] == "action_taken"]
    assert len(acted) == 1 and acted[0]["actor"] == "mum"
    # The scammer's "other line" call: the transfer_* action.
    assert acted[0]["payload"]["action_id"] == "transfer_protected_account"
    assert acted[0]["payload"]["money_effect"] == 2000.0
    ended = [e for e in data["events"] if e["type"] == "call_ended"]
    assert ended and ended[0]["actor"] == "mum" and ended[0]["payload"]["reason"] == "acted_alone"
    assert data["state"]["ended"] is True
    assert data["state"]["money_lost"] == 2000.0
    assert "transfer_protected_account" in data["state"]["actions_taken"]
    assert fake_llm.calls == []  # no model call


def test_other_scenario_uses_its_own_transfer_action(fake_llm):
    data = client.post(f"/api/calls/{start('pdrm_saman_vbs_zip')}/acts-alone", json={"t_ms": 1}).json()
    assert [e["payload"]["action_id"] for e in data["events"] if e["type"] == "action_taken"] == ["transfer_safe_account"]


def test_events_are_kept_on_the_call(fake_llm):
    cid = start()
    client.post(f"/api/calls/{cid}/acts-alone", json={"t_ms": 5})
    state = client.get(f"/api/calls/{cid}").json()
    assert state["ended"] is True
    assert any(e["type"] == "action_taken" for e in state["events"])


def test_unknown_call_is_404(fake_llm):
    assert client.post("/api/calls/nope-123/acts-alone", json={"t_ms": 0}).status_code == 404
