import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_empty_and_whitespace_chat_turn():
    """Verify empty or pure whitespace user_message returns 200 gracefully."""
    resp1 = client.post(
        "/api/chat/turn",
        json={
            "scenario_id": "wedding_invitation_apk",
            "user_message": "   ",
            "conversation_history": [],
            "turn_count": 1,
            "call_mode": True,
            "language": "english",
        },
    )
    assert resp1.status_code == 200
    data1 = resp1.json()
    assert "reply" in data1
    assert len(data1["reply"]) > 0


def test_huge_payload_chat_turn():
    """Verify server handles very long user input without buffer overflow or 500."""
    huge_message = "Mum do not install the APK! " * 200
    resp = client.post(
        "/api/chat/turn",
        json={
            "scenario_id": "wedding_invitation_apk",
            "user_message": huge_message,
            "conversation_history": [],
            "turn_count": 1,
            "call_mode": True,
            "language": "english",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "reply" in data
    assert "emotional_state" in data


def test_nonexistent_scenario_id_graceful_fallback():
    """Verify non-existent scenario_id does not throw 500 and uses heuristic fallback."""
    resp = client.post(
        "/api/chat/turn",
        json={
            "scenario_id": "non_existent_fake_scenario_xyz",
            "user_message": "Don't open the link!",
            "conversation_history": [],
            "turn_count": 1,
            "call_mode": True,
            "language": "english",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "reply" in data


def test_nsrc_incomplete_evidence_prompts_user():
    """Verify NSRC hotline asks for missing details when user does not provide bank/account."""
    resp = client.post(
        "/api/nsrc/turn",
        json={
            "user_message": "Hello officer! My mom got scammed! Please help!",
            "conversation_history": [],
            "turn_count": 1,
            "language": "english",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "reply" in data
    assert data.get("freeze_confirmed") is False


def test_nsrc_complete_evidence_confirms_freeze():
    """Verify NSRC hotline confirms freeze when beneficiary bank and account are provided."""
    resp = client.post(
        "/api/nsrc/turn",
        json={
            "user_message": "My mother was scammed. RM 3,800 was transferred to CIMB Bank account 7029-1082-8812.",
            "conversation_history": [],
            "turn_count": 1,
            "language": "english",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "reply" in data
    assert data.get("freeze_confirmed") is True
    assert data.get("reference_id") is not None
    assert "NSRC" in data.get("reference_id")


def test_rapid_burst_turns():
    """Verify sequential rapid burst requests do not cause concurrency lockups."""
    for i in range(4):
        resp = client.post(
            "/api/chat/turn",
            json={
                "scenario_id": "wedding_invitation_apk",
                "user_message": f"Test burst turn {i}",
                "conversation_history": [],
                "turn_count": i + 1,
                "call_mode": True,
                "language": "english",
            },
        )
        assert resp.status_code == 200
        assert "reply" in resp.json()
