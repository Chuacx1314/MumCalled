import pytest
import re
from fastapi.testclient import TestClient
from app.main import app
from app.services.scenario_service import scenario_service

client = TestClient(app)

def test_picker_lists_exactly_the_2_mvp_scenarios():
    response = client.get("/api/scenarios")
    assert response.status_code == 200
    scenarios = response.json()
    ids = [s["id"] for s in scenarios]
    assert len(scenarios) == 2, f"Expected exactly 2 MVP scenarios in picker, got {len(scenarios)}: {ids}"
    assert ids == ["pos_laju_fpx", "pdrm_saman_vbs_zip"] or set(ids) == {"pos_laju_fpx", "pdrm_saman_vbs_zip"}

def test_other_scenarios_are_hidden_not_deleted():
    # Hidden scenarios must still be fetchable by ID
    hidden_scenario = scenario_service.get_scenario("macau_pdrm_call")
    assert hidden_scenario is not None
    response = client.get("/api/scenarios/macau_pdrm_call")
    assert response.status_code == 200
    assert response.json()["id"] == "macau_pdrm_call"

def test_mvp_scenarios_new_shape_and_consistency():
    for sid in ["pos_laju_fpx", "pdrm_saman_vbs_zip"]:
        response = client.get(f"/api/scenarios/{sid}")
        assert response.status_code == 200
        scen = response.json()

        # Check new shape fields
        assert "hidden_facts" in scen, f"{sid} missing hidden_facts"
        assert len(scen["hidden_facts"]) > 0, f"{sid} hidden_facts should not be empty"
        assert "evidence" in scen, f"{sid} missing evidence"
        assert len(scen["evidence"]) > 0, f"{sid} evidence should not be empty"
        for ev in scen["evidence"]:
            assert "id" in ev and "type" in ev and "tool_truth" in ev
        assert "actions" in scen, f"{sid} missing actions"
        assert len(scen["actions"]) > 0, f"{sid} actions should not be empty"
        for act in scen["actions"]:
            assert "id" in act and "money_effect" in act
        assert "golden_path" in scen, f"{sid} missing golden_path"
        assert isinstance(scen["golden_path"], list)

        # English only / light Manglish for Mum: opener must not have Chinese characters
        opener = scen.get("initial_call_opener", "")
        has_chinese = bool(re.search(r"[\u4e00-\u9fff]", opener))
        assert not has_chinese, f"{sid} initial_call_opener has Chinese: {opener}"

    # Specific consistency checks for pos_laju_fpx
    pos = client.get("/api/scenarios/pos_laju_fpx").json()
    assert "4,850" in pos["initial_loss"]
    assert "4,850" in pos["initial_call_opener"]
    assert "Mohd Ridzuan" in pos["initial_call_opener"]
    mule_evidence = next((e for e in pos["evidence"] if "semak_mule" in e["tool_truth"]), None)
    assert mule_evidence is not None
    assert mule_evidence["tool_truth"]["semak_mule"]["account"] == "7012984123"

    # Specific consistency checks for pdrm_saman_vbs_zip
    pdrm = client.get("/api/scenarios/pdrm_saman_vbs_zip").json()
    assert "0.00" in pdrm["initial_loss"]
    assert "WXX 8839" in pdrm["initial_call_opener"]
    assert "300" in pdrm["initial_call_opener"]

def test_start_call_returns_call_id_and_opening_line():
    response = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert response.status_code == 200
    data = response.json()
    assert "call_id" in data and len(data["call_id"]) > 0
    assert "opening_line" in data and "Mohd Ridzuan" in data["opening_line"]
    assert "state" in data
    state = data["state"]
    assert state["call_id"] == data["call_id"]
    assert state["scenario_id"] == "pos_laju_fpx"
    assert state["disclosed_facts"] == []
    assert state["actions_taken"] == []
    assert state["money_lost"] == 4850.0
    assert state["frozen"] is False
    assert state["ended"] is False

def test_start_call_for_pdrm_summons_zip():
    response = client.post("/api/calls/start", json={"scenario_id": "pdrm_saman_vbs_zip"})
    assert response.status_code == 200
    data = response.json()
    assert "call_id" in data and len(data["call_id"]) > 0
    assert "opening_line" in data and "WXX 8839" in data["opening_line"]
    assert "state" in data
    state = data["state"]
    assert state["scenario_id"] == "pdrm_saman_vbs_zip"
    assert state["disclosed_facts"] == []
    assert state["actions_taken"] == []
    assert state["money_lost"] == 0.0
    assert state["frozen"] is False
    assert state["ended"] is False

def test_start_call_unknown_scenario_returns_404():
    response = client.post("/api/calls/start", json={"scenario_id": "unknown_scenario_xyz"})
    assert response.status_code == 404

def test_clean_state_isolation_between_calls():
    from app.services.call_service import call_service

    # Start first call
    r1 = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert r1.status_code == 200
    call_1_id = r1.json()["call_id"]

    # Mutate call 1 state
    call_1 = call_service.get_call(call_1_id)
    assert call_1 is not None
    call_1.disclosed_facts.append("fact_creds_entered")
    call_1.actions_taken.append("pay_recovery_lawyer")
    call_1.money_lost = 5350.0
    call_1.frozen = True
    call_1.ended = True

    # Start second call with the same scenario
    r2 = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert r2.status_code == 200
    call_2_data = r2.json()
    call_2_id = call_2_data["call_id"]
    call_2_state = call_2_data["state"]

    assert call_2_id != call_1_id
    assert call_2_state["disclosed_facts"] == []
    assert call_2_state["actions_taken"] == []
    assert call_2_state["money_lost"] == 4850.0
    assert call_2_state["frozen"] is False
    assert call_2_state["ended"] is False

    # Check that call 1 state is intact and independent
    r1_check = client.get(f"/api/calls/{call_1_id}")
    assert r1_check.status_code == 200
    c1_state = r1_check.json()
    assert c1_state["disclosed_facts"] == ["fact_creds_entered"]
    assert c1_state["actions_taken"] == ["pay_recovery_lawyer"]
    assert c1_state["money_lost"] == 5350.0
    assert c1_state["frozen"] is True
    assert c1_state["ended"] is True


# --- Medium #7 backend: opening event deduplication ---

def test_duplicate_opening_event_is_deduplicated_in_call_state():
    start = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start.status_code == 200
    call_id = start.json()["call_id"]
    opening = start.json()["opening_line"]

    payload = {"type": "message", "actor": "mum", "payload": {"text": opening}, "t_ms": 0}
    r1 = client.post(f"/api/calls/{call_id}/events", json=payload)
    r2 = client.post(f"/api/calls/{call_id}/events", json=payload)
    # Even with trailing whitespace or an intermediate event, opening line stays unique at t_ms=0
    client.post(
        f"/api/calls/{call_id}/events",
        json={"type": "tool_opened", "actor": "helper", "payload": {"tool": "domain_lookup"}, "t_ms": 1200},
    )
    r3 = client.post(
        f"/api/calls/{call_id}/events",
        json={"type": "message", "actor": "mum", "payload": {"text": f"  {opening}  "}, "t_ms": 0},
    )

    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r3.status_code == 200

    events = client.get(f"/api/calls/{call_id}").json()["events"]
    opening_events = [e for e in events if e["type"] == "message" and e["actor"] == "mum" and e["t_ms"] == 0]
    assert len(opening_events) == 1
    assert len(events) == 2


def test_distinct_messages_and_later_repeats_are_preserved():
    start = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    call_id = start.json()["call_id"]

    # Same text at different timestamps must both be kept
    client.post(f"/api/calls/{call_id}/events", json={"type": "message", "actor": "helper", "payload": {"text": "Hello"}, "t_ms": 1000})
    client.post(f"/api/calls/{call_id}/events", json={"type": "message", "actor": "helper", "payload": {"text": "Hello"}, "t_ms": 5000})
    # Different texts at t_ms=0 must both be kept
    client.post(f"/api/calls/{call_id}/events", json={"type": "message", "actor": "mum", "payload": {"text": "Line A"}, "t_ms": 0})
    client.post(f"/api/calls/{call_id}/events", json={"type": "message", "actor": "mum", "payload": {"text": "Line B"}, "t_ms": 0})

    events = client.get(f"/api/calls/{call_id}").json()["events"]
    assert len(events) == 4

