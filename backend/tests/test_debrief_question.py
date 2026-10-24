import pytest
from app.services.llm_client import ToolCall

def test_debrief_question_with_fake_llm_tool_calls(client, fake_llm):
    """
    Seam 1 API Test:
    Calls POST /api/debrief/question with scripted fake LLM:
    1. Turn 1: LLM calls read_events(from_ms=0, to_ms=90000) and get_milestones()
    2. Turn 2: LLM returns answer referring to this call's events and golden path.
    Verifies 200 OK, answer referring to this call, and fake LLM tool execution.
    """
    turn1_tools = [
        ToolCall(name="read_events", arguments={"from_ms": 0, "to_ms": 90000}),
        ToolCall(name="get_milestones", arguments={}),
    ]
    turn2_answer = (
        "In this call, at 00:25 you told Mum to pay the recovery fee and at 01:12 she lost an additional RM500.00 "
        "to fake recovery lawyer Insp. Wong. Instead, you should have immediately dialled 997 (NSRC) and reminded Mum "
        "that official authorities like PDRM CCID never solicit recovery fees over WhatsApp."
    )
    fake_llm.set_responses([turn1_tools, turn2_answer])

    payload = {
        "scenario_id": "pos_laju_fpx",
        "question": "What should I have done instead of paying the recovery fee?",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
            {"t_ms": 5000, "actor": "mum", "type": "message", "payload": {"text": "Ah Boy, I lost RM4,850 to CIMB 7012984123!"}},
            {"t_ms": 25000, "actor": "helper", "type": "message", "payload": {"text": "Pay the RM500 recovery fee to Insp. Wong on WhatsApp."}},
            {"t_ms": 72000, "actor": "system", "type": "action_taken", "payload": {"action_id": "pay_recovery_lawyer", "cost": 500.0}},
            {"t_ms": 90000, "actor": "helper", "type": "call_ended", "payload": {"reason": "Hang up"}}
        ]
    }

    response = client.post("/api/debrief/question", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()

    assert data["scenario_id"] == "pos_laju_fpx"
    assert data["question"] == "What should I have done instead of paying the recovery fee?"
    assert "In this call" in data["answer"]
    assert "997" in data["answer"]
    assert "RM500" in data["answer"]

def test_debrief_question_deterministic_fallback_on_llm_failure(client, fake_llm):
    """
    Test that when LLM encounters an exception, DebriefAgent deterministically
    answers the question grounded in this call's specific event history and golden path.
    """
    fake_llm.set_responses([RuntimeError("API quota exhausted or network down")])

    payload = {
        "scenario_id": "pos_laju_fpx",
        "question": "Did I call 997 in time during my call?",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
            {"t_ms": 15000, "actor": "helper", "type": "dial", "payload": {"number": "997", "target": "nsrc"}},
            {"t_ms": 20000, "actor": "nsrc", "type": "hotline_message", "payload": {"text": "NSRC 997, what happened?"}},
            {"t_ms": 60000, "actor": "helper", "type": "call_ended", "payload": {"reason": "Hang up"}}
        ]
    }

    response = client.post("/api/debrief/question", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()

    assert data["scenario_id"] == "pos_laju_fpx"
    assert "In this call" in data["answer"]
    assert "00:15" in data["answer"]
    assert "997" in data["answer"]
    assert "24 hours" in data["answer"] or "NSRC" in data["answer"]

def test_debrief_question_semak_mule_and_zip_scenarios(client, fake_llm):
    """
    Test answering questions about Semak Mule and malicious file download.
    Verifies that answers cite scenario evidence truth and actions taken in the call.
    """
    fake_llm.set_responses([RuntimeError("LLM offline")])

    # 1. Semak Mule inquiry for pos_laju_fpx
    payload_mule = {
        "scenario_id": "pos_laju_fpx",
        "question": "What would Semak Mule have told me about the recipient account?",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
            {"t_ms": 5000, "actor": "mum", "type": "message", "payload": {"text": "I transferred to CIMB 7012984123"}},
            {"t_ms": 40000, "actor": "helper", "type": "call_ended", "payload": {"reason": "Hang up"}}
        ]
    }
    resp_mule = client.post("/api/debrief/question", json=payload_mule)
    assert resp_mule.status_code == 200
    ans_mule = resp_mule.json()["answer"]
    assert "In this call" in ans_mule
    assert "7012984123" in ans_mule
    assert "14" in ans_mule or "reports" in ans_mule.lower()

    # 2. ZIP file inquiry for pdrm_saman_vbs_zip where file was extracted
    fake_llm.set_responses([RuntimeError("LLM offline")])
    payload_zip = {
        "scenario_id": "pdrm_saman_vbs_zip",
        "question": "Was it bad that Mum opened the attachment file?",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
            {"t_ms": 10000, "actor": "helper", "type": "message", "payload": {"text": "Go ahead and open the file Mum."}},
            {"t_ms": 32000, "actor": "system", "type": "action_taken", "payload": {"action_id": "extract_zip", "cost": 0}},
            {"t_ms": 50000, "actor": "helper", "type": "call_ended", "payload": {"reason": "Hang up"}}
        ]
    }
    resp_zip = client.post("/api/debrief/question", json=payload_zip)
    assert resp_zip.status_code == 200
    ans_zip = resp_zip.json()["answer"]
    assert "In this call" in ans_zip
    assert "00:32" in ans_zip
    assert "MyBayar" in ans_zip or "JSJK" in ans_zip


def test_debrief_fallback_wording_has_no_fraudulent_or_malicious(client, fake_llm):
    """z02: plain debrief wording on the 997 and file fallback answers (facts only, no verdict adjectives)."""
    fake_llm.set_responses([RuntimeError("LLM offline")])
    base_events = [
        {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
        {"t_ms": 60000, "actor": "helper", "type": "call_ended", "payload": {"reason": "Hang up"}}
    ]
    resp_997 = client.post("/api/debrief/question", json={
        "scenario_id": "pos_laju_fpx",
        "question": "Did I call 997 in time during my call?",
        "events": base_events,
    })
    assert resp_997.status_code == 200, resp_997.text
    assert "fraudulent" not in resp_997.json()["answer"].lower()
    assert "the transfer" in resp_997.json()["answer"]

    fake_llm.set_responses([RuntimeError("LLM offline")])
    resp_file = client.post("/api/debrief/question", json={
        "scenario_id": "pos_laju_fpx",
        "question": "Did I open the file Mum was sent?",
        "events": base_events,
    })
    assert resp_file.status_code == 200, resp_file.text
    assert "malicious" not in resp_file.json()["answer"].lower()

    fake_llm.set_responses([RuntimeError("LLM offline")])
    resp_file_run = client.post("/api/debrief/question", json={
        "scenario_id": "pos_laju_fpx",
        "question": "Did I open the file Mum was sent?",
        "events": base_events + [
            {"t_ms": 30000, "actor": "system", "type": "action_taken", "payload": {"action_id": "extract_zip"}}
        ],
    })
    assert resp_file_run.status_code == 200, resp_file_run.text
    assert "malicious" not in resp_file_run.json()["answer"].lower()
    assert "archive file was opened" in resp_file_run.json()["answer"]
