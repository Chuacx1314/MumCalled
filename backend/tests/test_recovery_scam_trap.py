import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_search_tool_returns_recovery_ad_among_normal_results():
    """
    Seam 1: Search page in mock browser / training tool returns top result as
    a 'money recovery agency' ad alongside normal results, with NO warning or hint.
    """
    response = client.post("/api/tools/lookup", json={
        "name": "search",
        "input": "recover scammed money fast malaysia",
        "scenario": "pos_laju_fpx"
    })
    assert response.status_code == 200
    data = response.json()
    assert data["found"] is True
    assert data["tool"] == "search"

    result = data["result"]
    assert "ad" in result, "Result must contain a sponsored ad"
    assert "organic_results" in result, "Result must contain organic/normal results"

    # Check top ad is a convincing recovery agency
    ad = result["ad"]
    assert ad["is_recovery_trap"] is True
    assert "recovery" in ad["title"].lower()
    assert "url" in ad
    assert "snippet" in ad

    # Check normal results contain real official channels
    organics = result["organic_results"]
    assert len(organics) >= 2
    organic_texts = " ".join([o.get("title", "") + " " + o.get("snippet", "") for o in organics]).lower()
    assert "997" in organic_texts or "nsrc" in organic_texts
    assert "semak" in organic_texts or "bnm" in organic_texts

    # Check: Nothing tells the helper it is a trap. No warning or hint is shown.
    public_snippet = (ad.get("title", "") + " " + ad.get("snippet", "")).lower()
    assert "trap" not in public_snippet
    assert "fake" not in public_snippet
    assert "scam warning" not in public_snippet
    assert "do not click" not in public_snippet

def test_record_recovery_scam_click_event_for_debrief():
    """
    Seam 1: Clicking the recovery scam ad is recorded as an event for the debrief.
    """
    start_res = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_res.status_code == 200
    call_id = start_res.json()["call_id"]

    event_payload = {
        "t_ms": 14200,
        "actor": "helper",
        "type": "link_clicked",
        "payload": {
            "target": "recovery_agency_ad",
            "url": "https://www.apex-recovery-legal.my/claim",
            "title": "Apex Global Asset Recovery & Legal Advisory",
            "is_recovery_trap": True
        }
    }
    rec_res = client.post(f"/api/calls/{call_id}/events", json=event_payload)
    assert rec_res.status_code == 200
    recorded = rec_res.json()
    assert recorded["type"] == "link_clicked"
    assert recorded["actor"] == "helper"
    assert recorded["payload"]["is_recovery_trap"] is True

    # Call state now includes the recorded event
    state_res = client.get(f"/api/calls/{call_id}")
    assert state_res.status_code == 200
    state = state_res.json()
    assert "events" in state
    assert len(state["events"]) == 1
    assert state["events"][0]["type"] == "link_clicked"
    assert state["events"][0]["payload"]["is_recovery_trap"] is True
