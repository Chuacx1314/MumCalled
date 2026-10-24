import pytest
from app.services.llm_client import ToolCall

def test_debrief_identifies_repeated_mistakes_from_past_summaries(client):
    """
    Seam 1 API Test:
    When past_summaries are provided showing past missed milestones or mistakes (e.g. missed 997),
    and the current call repeats that omission (missed 997 again),
    the debrief response includes repeated_mistakes and mentions the repeated error.
    """
    payload = {
        "scenario_id": "pos_laju_fpx",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
            {"t_ms": 5000, "actor": "mum", "type": "message", "payload": {"text": "Ah Boy, I lost RM4,850 to CIMB 7012984123!"}},
            {"t_ms": 25000, "actor": "helper", "type": "message", "payload": {"text": "Calm down Mum, don't worry, just rest first."}},
            {"t_ms": 40000, "actor": "helper", "type": "call_ended", "payload": {"reason": "Hang up"}}
        ],
        "past_summaries": [
            {
                "call_id": "call-1",
                "scenario_id": "pos_laju_fpx",
                "date": "2026-10-24T10:00:00Z",
                "score": 40,
                "missed_milestones": ["call_nsrc_997", "contact_bank_freeze"],
                "harmful_advice": []
            }
        ]
    }

    response = client.post("/api/debrief", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()

    assert "repeated_mistakes" in data
    assert len(data["repeated_mistakes"]) > 0
    # Must mention 997 or NSRC in the repeated mistakes
    assert any("997" in rm or "NSRC" in rm for rm in data["repeated_mistakes"])

    # At least one critique item or repeated_mistakes should indicate it was repeated
    critique_texts = " ".join([c["what_happened"] for c in data.get("critique", [])])
    repeated_texts = " ".join(data.get("repeated_mistakes", []))
    combined = (critique_texts + " " + repeated_texts).lower()
    assert "repeat" in combined or "previous call" in combined

def test_debrief_no_repeated_mistakes_when_first_call(client):
    """
    When no past_summaries are provided (first call), repeated_mistakes is empty.
    """
    payload = {
        "scenario_id": "pos_laju_fpx",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
            {"t_ms": 5000, "actor": "mum", "type": "message", "payload": {"text": "Ah Boy, I lost RM4,850 to CIMB 7012984123!"}},
            {"t_ms": 25000, "actor": "helper", "type": "message", "payload": {"text": "Calm down Mum, don't worry, just rest first."}},
            {"t_ms": 40000, "actor": "helper", "type": "call_ended", "payload": {"reason": "Hang up"}}
        ],
        "past_summaries": []
    }

    response = client.post("/api/debrief", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()

    assert "repeated_mistakes" in data
    assert data["repeated_mistakes"] == []
