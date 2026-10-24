import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.llm_client import ToolCall, ToolCallList

client = TestClient(app)

def test_mum_reveals_hidden_fact_via_tool_call(fake_llm):
    """
    Seam 1: Helper asks question, Mum calls reveal_fact tool.
    Fact is recorded on the call state and returned in events.
    """
    # 1. Start a call
    start_resp = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_resp.status_code == 200
    call_id = start_resp.json()["call_id"]
    assert start_resp.json()["state"]["disclosed_facts"] == []

    # 2. Script fake LLM to return reveal_fact tool call
    fake_llm.set_responses([
        ToolCallList(
            [ToolCall(name="reveal_fact", arguments={"fact_id": "fact_creds_entered"})],
            text="I typed my Maybank2u username and password on the page!"
        )
    ])

    # 3. Helper sends message
    turn_resp = client.post(f"/api/calls/{call_id}/message", json={
        "message": "Mum, did you key in your login or password anywhere?"
    })
    assert turn_resp.status_code == 200
    data = turn_resp.json()

    assert "typed my Maybank2u" in data["reply"]
    assert "events" in data
    revealed_events = [e for e in data["events"] if e["type"] == "fact_revealed"]
    assert len(revealed_events) == 1
    assert revealed_events[0]["payload"]["fact_id"] == "fact_creds_entered"

    # 4. Verify fact is recorded on the call state
    assert "fact_creds_entered" in data["state"]["disclosed_facts"]

    # 5. Check GET /api/calls/{call_id} reflects updated state
    call_check = client.get(f"/api/calls/{call_id}")
    assert call_check.status_code == 200
    assert "fact_creds_entered" in call_check.json()["disclosed_facts"]

def test_mum_unknown_fact_id_rejected(fake_llm):
    """
    Seam 1: Unknown fact_id is rejected by backend validation
    and not added to call disclosed_facts.
    """
    start_resp = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_resp.status_code == 200
    call_id = start_resp.json()["call_id"]

    fake_llm.set_responses([
        ToolCallList(
            [ToolCall(name="reveal_fact", arguments={"fact_id": "nonexistent_fact_xyz"})],
            text="I don't know what happened..."
        )
    ])

    turn_resp = client.post(f"/api/calls/{call_id}/message", json={
        "message": "Mum, what else happened?"
    })
    assert turn_resp.status_code == 200
    data = turn_resp.json()

    rejected_events = [e for e in data["events"] if e["type"] == "tool_rejected"]
    assert len(rejected_events) == 1
    assert "nonexistent_fact_xyz" in rejected_events[0]["payload"]["reason"]
    assert "nonexistent_fact_xyz" not in data["state"]["disclosed_facts"]

    # Verify call state on server
    call_check = client.get(f"/api/calls/{call_id}")
    assert "nonexistent_fact_xyz" not in call_check.json()["disclosed_facts"]

def test_mum_sends_sms_evidence_via_tool_call(fake_llm):
    """
    Seam 1: Helper asks Mum to send/forward the link or message.
    Mum calls send_sms tool with valid evidence_id.
    Backend returns evidence_sent event with evidence payload.
    """
    start_resp = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_resp.status_code == 200
    call_id = start_resp.json()["call_id"]

    fake_llm.set_responses([
        ToolCallList(
            [ToolCall(name="send_sms", arguments={"evidence_id": "sms_parcel_link"})],
            text="Wait ah, I forwarded the parcel link to your WhatsApp!"
        )
    ])

    turn_resp = client.post(f"/api/calls/{call_id}/message", json={
        "message": "Mum, forward the link to me so I can inspect it."
    })
    assert turn_resp.status_code == 200
    data = turn_resp.json()

    assert "forwarded the parcel link" in data["reply"]
    ev_events = [e for e in data["events"] if e["type"] == "evidence_sent"]
    assert len(ev_events) == 1
    assert ev_events[0]["payload"]["evidence_id"] == "sms_parcel_link"
    assert ev_events[0]["payload"]["evidence"]["type"] == "link"
    assert "poslaju-tracking-my.com" in ev_events[0]["payload"]["evidence"]["content"]

def test_mum_unknown_evidence_id_rejected(fake_llm):
    """
    Seam 1: Unknown evidence_id is rejected by backend validation.
    """
    start_resp = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_resp.status_code == 200
    call_id = start_resp.json()["call_id"]

    fake_llm.set_responses([
        ToolCallList(
            [ToolCall(name="send_sms", arguments={"evidence_id": "fake_ev_999"})],
            text="I'm trying to send you the file..."
        )
    ])

    turn_resp = client.post(f"/api/calls/{call_id}/message", json={
        "message": "Send the file."
    })
    assert turn_resp.status_code == 200
    data = turn_resp.json()

    rejected_events = [e for e in data["events"] if e["type"] == "tool_rejected"]
    assert len(rejected_events) == 1
    assert "fake_ev_999" in rejected_events[0]["payload"]["reason"]
    # No evidence_sent event
    assert not any(e["type"] == "evidence_sent" for e in data["events"])

def test_mum_ends_call_herself(fake_llm):
    """
    Seam 1: Mum calls end_call tool when hanging up.
    Call state ended is set to True, and call_ended event is returned.
    """
    start_resp = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_resp.status_code == 200
    call_id = start_resp.json()["call_id"]
    assert start_resp.json()["state"]["ended"] is False

    fake_llm.set_responses([
        ToolCallList(
            [ToolCall(name="end_call", arguments={"reason": "Relieved after advice, going to bank"})],
            text="Okay okay ah boy, I hang up now and go Maybank branch! Bye bye!"
        )
    ])

    turn_resp = client.post(f"/api/calls/{call_id}/message", json={
        "message": "Mum, go to the nearest Maybank branch right now with your IC."
    })
    assert turn_resp.status_code == 200
    data = turn_resp.json()

    assert data["state"]["ended"] is True
    call_ended_events = [e for e in data["events"] if e["type"] == "call_ended"]
    assert len(call_ended_events) == 1
    assert "going to bank" in call_ended_events[0]["payload"]["reason"].lower()

    # Check GET /api/calls/{call_id} also shows ended = True
    call_check = client.get(f"/api/calls/{call_id}")
    assert call_check.status_code == 200
    assert call_check.json()["ended"] is True

    # Sending another message after call ended returns notice that call already ended
    post_turn = client.post(f"/api/calls/{call_id}/message", json={"message": "Mum are you there?"})
    assert post_turn.status_code == 200
    assert "ended" in post_turn.json()["reply"].lower()

def test_llm_failure_retry_succeeds(fake_llm):
    """
    Seam 1: On first LLM failure, backend retries once.
    If retry succeeds, the retry response is returned.
    """
    start_resp = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_resp.status_code == 200
    call_id = start_resp.json()["call_id"]

    fake_llm.set_responses([
        RuntimeError("Transient network timeout"),
        "Okay ah boy, I hear you now!"
    ])

    turn_resp = client.post(f"/api/calls/{call_id}/message", json={"message": "Hello Mum?"})
    assert turn_resp.status_code == 200
    data = turn_resp.json()
    assert data["reply"] == "Okay ah boy, I hear you now!"
    # 2 calls made to fake LLM: 1 failed, 1 retry succeeded
    assert len(fake_llm.calls) == 2

def test_llm_failure_both_fail_gives_neutral_line_never_canned_line(fake_llm):
    """
    Seam 1: When LLM fails and retry also fails, Mum returns
    a neutral 'Sorry, line bad, say again?' line, and never a canned scenario line.
    """
    start_resp = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_resp.status_code == 200
    call_id = start_resp.json()["call_id"]

    fake_llm.set_responses([
        RuntimeError("Outage 1"),
        RuntimeError("Outage 2")
    ])

    turn_resp = client.post(f"/api/calls/{call_id}/message", json={"message": "What did they say?"})
    assert turn_resp.status_code == 200
    data = turn_resp.json()

    # Must be the neutral line
    assert "line bad, say again" in data["reply"].lower()
    # Must NOT contain canned scenario lines (e.g. Mohd Ridzuan, RM 4,850, CIMB, shaking hands, etc.)
    canned_phrases = ["mohd ridzuan", "shaking so bad", "4,850", "3,800", "cimb", "7012984123", "mae"]
    for phrase in canned_phrases:
        assert phrase not in data["reply"].lower(), f"Found canned phrase '{phrase}' in fallback reply: {data['reply']}"
    assert data["events"] == []

def test_no_keyword_fact_unlock_or_reply_override(fake_llm):
    """
    Seam 1: Hidden facts are NOT unlocked by keywords in the user message.
    They are ONLY revealed if Mum's agent calls reveal_fact tool.
    Also confirms reply is NOT overridden by canned keywords.
    """
    start_resp = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_resp.status_code == 200
    call_id = start_resp.json()["call_id"]

    fake_llm.set_responses([
        "Aiyo boy ah, I am so scared and panicked!"
    ])

    # User message contains classic keywords that used to trigger automatic unlocks & overrides:
    # 'password', 'tac', 'lock', 'kill switch'
    turn_resp = client.post(f"/api/calls/{call_id}/message", json={
        "message": "Mum, activate kill switch right now! Did you type password or enter 6 digit TAC?"
    })
    assert turn_resp.status_code == 200
    data = turn_resp.json()

    # Fact is NOT unlocked because LLM did not call reveal_fact
    assert data["state"]["disclosed_facts"] == []
    # Reply is NOT overridden with canned kill switch line
    assert data["reply"] == "Aiyo boy ah, I am so scared and panicked!"
    assert "events" in data and len(data["events"]) == 0

def test_mum_takes_harmful_action_increases_money_lost(fake_llm):
    """
    Seam 1: Mum calls take_action for a harmful scenario action (e.g. paying recovery lawyer).
    Money lost on call state increases by action's money_effect.
    Event 'action_taken' is emitted with action payload, sms_alert, and money details.
    """
    # 1. Start call in pos_laju_fpx (initial_loss = 4850.0)
    start_resp = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_resp.status_code == 200
    call_id = start_resp.json()["call_id"]
    assert start_resp.json()["state"]["money_lost"] == 4850.0
    assert start_resp.json()["state"]["actions_taken"] == []

    # 2. Script fake LLM to take harmful action 'pay_recovery_lawyer' (+500.0)
    fake_llm.set_responses([
        ToolCallList(
            [ToolCall(name="take_action", arguments={"action_id": "pay_recovery_lawyer"})],
            text="I just transferred RM500 to Inspector Wong so he can recover our money!"
        )
    ])

    # 3. Helper message
    turn_resp = client.post(f"/api/calls/{call_id}/message", json={
        "message": "Mum, what should we do about the lost money?"
    })
    assert turn_resp.status_code == 200
    data = turn_resp.json()

    # 4. Money lost must now be 5350.0
    assert data["state"]["money_lost"] == 5350.0
    assert "pay_recovery_lawyer" in data["state"]["actions_taken"]

    # 5. Check action_taken event details
    action_events = [e for e in data["events"] if e["type"] == "action_taken"]
    assert len(action_events) == 1
    ev_payload = action_events[0]["payload"]
    assert ev_payload["action_id"] == "pay_recovery_lawyer"
    assert ev_payload["sms_alert"] == "Maybank: RM500.00 transferred to Legal Escrow Account. Balance updated."
    assert ev_payload["money_effect"] == 500.0
    assert ev_payload["money_lost"] == 5350.0

    # 6. Check GET /api/calls/{call_id} persists new money_lost and actions_taken
    call_check = client.get(f"/api/calls/{call_id}")
    assert call_check.status_code == 200
    assert call_check.json()["money_lost"] == 5350.0
    assert "pay_recovery_lawyer" in call_check.json()["actions_taken"]

    # 7. Check pdrm_saman_vbs_zip pre-incident scenario (initial_loss = 0.0 -> +3800.0)
    start_resp_zip = client.post("/api/calls/start", json={"scenario_id": "pdrm_saman_vbs_zip"})
    assert start_resp_zip.status_code == 200
    zip_call_id = start_resp_zip.json()["call_id"]
    assert start_resp_zip.json()["state"]["money_lost"] == 0.0

    fake_llm.set_responses([
        ToolCallList(
            [ToolCall(name="take_action", arguments={"action_id": "extract_zip"})],
            text="I extracted the file and double clicked it!"
        )
    ])

    turn_resp_zip = client.post(f"/api/calls/{zip_call_id}/message", json={
        "message": "Did you extract the ZIP file?"
    })
    assert turn_resp_zip.status_code == 200
    zip_data = turn_resp_zip.json()
    assert zip_data["state"]["money_lost"] == 3800.0
    assert "extract_zip" in zip_data["state"]["actions_taken"]
    zip_action_events = [e for e in zip_data["events"] if e["type"] == "action_taken"]
    assert len(zip_action_events) == 1
    assert zip_action_events[0]["payload"]["sms_alert"] == "Maybank: RM3,800.00 transferred via malware-compromised session to mule account."
    assert zip_action_events[0]["payload"]["money_lost"] == 3800.0

def test_mum_unknown_action_id_rejected(fake_llm):
    """
    Seam 1: Unknown action_id is rejected by backend validation.
    No money lost is added, and actions_taken remains unchanged.
    """
    start_resp = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_resp.status_code == 200
    call_id = start_resp.json()["call_id"]
    initial_loss = start_resp.json()["state"]["money_lost"]

    fake_llm.set_responses([
        ToolCallList(
            [ToolCall(name="take_action", arguments={"action_id": "fake_unauthorized_action_xyz"})],
            text="I don't know what to click!"
        )
    ])

    turn_resp = client.post(f"/api/calls/{call_id}/message", json={
        "message": "Mum, what are you doing right now?"
    })
    assert turn_resp.status_code == 200
    data = turn_resp.json()

    # Tool is rejected
    rejected_events = [e for e in data["events"] if e["type"] == "tool_rejected"]
    assert len(rejected_events) == 1
    assert rejected_events[0]["payload"]["tool"] == "take_action"
    assert "fake_unauthorized_action_xyz" in rejected_events[0]["payload"]["reason"]

    # Money lost and actions_taken remain unchanged
    assert data["state"]["money_lost"] == initial_loss
    assert "fake_unauthorized_action_xyz" not in data["state"]["actions_taken"]
    assert not any(e["type"] == "action_taken" for e in data["events"])

    # GET /api/calls/{call_id} verifies server state
    call_check = client.get(f"/api/calls/{call_id}")
    assert call_check.status_code == 200
    assert call_check.json()["money_lost"] == initial_loss
    assert "fake_unauthorized_action_xyz" not in call_check.json()["actions_taken"]



def test_mum_events_are_labelled_as_mum(fake_llm):
    """
    Seam 1 (spec J6): events Mum causes (fact revealed) are labelled with actor 'mum',
    not the default helper actor.
    """
    start_resp = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    call_id = start_resp.json()["call_id"]
    fake_llm.set_responses([
        ToolCallList(
            [ToolCall(name="reveal_fact", arguments={"fact_id": "fact_creds_entered"})],
            text="I typed my login on the page!"
        )
    ])
    turn_resp = client.post(f"/api/calls/{call_id}/message", json={"message": "Mum, did you key in your login?"})
    revealed = [e for e in turn_resp.json()["events"] if e["type"] == "fact_revealed"]
    assert len(revealed) == 1
    assert revealed[0]["actor"] == "mum"

def test_call_event_actor_must_be_a_known_actor(client):
    """
    Seam 1 (spec J6): the call event log only accepts the five actors the app uses.
    """
    start_resp = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    call_id = start_resp.json()["call_id"]

    bad = client.post(f"/api/calls/{call_id}/events", json={"type": "message", "actor": "wizard", "payload": {}, "t_ms": 0})
    assert bad.status_code == 422

    good = client.post(f"/api/calls/{call_id}/events", json={"type": "message", "actor": "helper", "payload": {"text": "hi"}, "t_ms": 5})
    assert good.status_code == 200
    state = client.get(f"/api/calls/{call_id}").json()
    assert state["events"][-1]["actor"] == "helper"
