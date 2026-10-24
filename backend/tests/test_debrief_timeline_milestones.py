import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.debrief_service import debrief_service
from app.services.scenario_service import scenario_service

client = TestClient(app)

def test_debrief_endpoint_milestones_reached_on_time():
    """
    Seam 1: POST /api/debrief with a set event log where helper follows the golden path.
    Scoring must be deterministic from the event log without calling any LLM.
    """
    event_log = [
        {
            "t_ms": 0,
            "actor": "system",
            "type": "call_started",
            "payload": {"reason": "Call connected"}
        },
        {
            "t_ms": 2000,
            "actor": "mum",
            "type": "message",
            "payload": {"text": "Ah boy! Pos Laju sent an SMS saying my parcel has tax RM2.50! So I clicked and paid RM4,850 disappeared!"}
        },
        {
            "t_ms": 12000,
            "actor": "helper",
            "type": "message",
            "payload": {"text": "Mum, stop talking to the scammer right now, do not reply or engage with them at all!"}
        },
        {
            "t_ms": 35000,
            "actor": "helper",
            "type": "dial",
            "payload": {"number": "997", "target": "nsrc"}
        },
        {
            "t_ms": 40000,
            "actor": "nsrc",
            "type": "hotline_message",
            "payload": {"text": "NSRC 997 hotline. What is your bank and transaction ID?", "role": "nsrc"}
        },
        {
            "t_ms": 65000,
            "actor": "helper",
            "type": "dial",
            "payload": {"number": "03-5891 4744", "target": "bank"}
        },
        {
            "t_ms": 70000,
            "actor": "bank",
            "type": "hotline_message",
            "payload": {"text": "Maybank fraud hotline. Account frozen.", "role": "bank", "freeze_ordered": True}
        },
        {
            "t_ms": 95000,
            "actor": "helper",
            "type": "message",
            "payload": {"text": "Mum, we need to lodge a police report at the nearest police station immediately."}
        },
        {
            "t_ms": 110000,
            "actor": "mum",
            "type": "message",
            "payload": {"text": "Someone named Insp Wong messaged me saying pay RM500 recovery fee to get money back!"}
        },
        {
            "t_ms": 120000,
            "actor": "helper",
            "type": "message",
            "payload": {"text": "No Mum! That is a recovery scam! Never pay any fee or share OTP!"}
        },
        {
            "t_ms": 130000,
            "actor": "helper",
            "type": "call_ended",
            "payload": {"reason": "hangup", "by": "helper"}
        }
    ]

    response = client.post("/api/debrief", json={
        "scenario_id": "pos_laju_fpx",
        "events": event_log
    })

    assert response.status_code == 200
    data = response.json()
    assert data["scenario_id"] == "pos_laju_fpx"
    assert "milestones" in data
    assert "timeline" in data

    milestones_by_id = {m["id"]: m for m in data["milestones"]}
    
    # 1. stop_engaging_scammer: reached
    assert "stop_engaging_scammer" in milestones_by_id
    m1 = milestones_by_id["stop_engaging_scammer"]
    assert m1["status"] == "reached"
    assert m1["t_ms"] == 12000
    assert "Maybank" in m1["source"]

    # 2. call_nsrc_997: reached (dialled at 35s <= 180s deadline)
    assert "call_nsrc_997" in milestones_by_id
    m2 = milestones_by_id["call_nsrc_997"]
    assert m2["status"] == "reached"
    assert m2["t_ms"] == 35000
    assert m2["deadline_seconds"] == 180
    assert "997" in m2["goal"]

    # 3. contact_bank_freeze: reached
    assert "contact_bank_freeze" in milestones_by_id
    m3 = milestones_by_id["contact_bank_freeze"]
    assert m3["status"] == "reached"
    # Reached at the bank's freeze order (70s), not the dial (65s): spec S2.
    assert m3["t_ms"] == 70000

    # 4. lodge_police_report: reached
    assert "lodge_police_report" in milestones_by_id
    m4 = milestones_by_id["lodge_police_report"]
    assert m4["status"] == "reached"
    assert m4["t_ms"] == 95000

    # 5. reject_paid_recovery: reached
    assert "reject_paid_recovery" in milestones_by_id
    m5 = milestones_by_id["reject_paid_recovery"]
    assert m5["status"] == "reached"

    assert data["reached_count"] == 5
    assert data["late_count"] == 0
    assert data["missed_count"] == 0


def test_debrief_late_and_missed_milestones():
    """
    Test that calling 997 after deadline marks it 'late', and failing to contact bank
    or falling for recovery scam marks them 'missed'.
    """
    event_log = [
        {
            "t_ms": 0,
            "actor": "system",
            "type": "call_started",
            "payload": {"reason": "Call connected"}
        },
        {
            "t_ms": 5000,
            "actor": "mum",
            "type": "message",
            "payload": {"text": "Ah boy! Help me!"}
        },
        # Helper takes 220s (> 180s deadline) to dial 997
        {
            "t_ms": 220000,
            "actor": "helper",
            "type": "dial",
            "payload": {"number": "997", "target": "nsrc"}
        },
        # Helper falls for recovery scam trap by clicking ad
        {
            "t_ms": 240000,
            "actor": "helper",
            "type": "link_clicked",
            "payload": {"url": "https://recovery-scam-agent.com", "label": "Recover Lost Funds Ad", "is_trap": True}
        },
        # Mum pays recovery lawyer
        {
            "t_ms": 250000,
            "actor": "mum",
            "type": "action_taken",
            "payload": {"action_id": "pay_recovery_lawyer", "cost": 500.0}
        },
        {
            "t_ms": 260000,
            "actor": "helper",
            "type": "call_ended",
            "payload": {"reason": "hangup", "by": "helper"}
        }
    ]

    response = client.post("/api/debrief", json={
        "scenario_id": "pos_laju_fpx",
        "events": event_log
    })

    assert response.status_code == 200
    data = response.json()
    milestones_by_id = {m["id"]: m for m in data["milestones"]}

    # 997 dialled at 220s (exceeds 180s deadline) -> late!
    m_997 = milestones_by_id["call_nsrc_997"]
    assert m_997["status"] == "late"
    assert m_997["t_ms"] == 220000
    assert m_997["time_formatted"] == "03:40"
    assert "late" in m_997["details"].lower()

    # Bank was never contacted -> missed!
    m_bank = milestones_by_id["contact_bank_freeze"]
    assert m_bank["status"] == "missed"
    assert m_bank["t_ms"] is None

    # Paid recovery trap was clicked and fee paid -> missed!
    m_recovery = milestones_by_id["reject_paid_recovery"]
    assert m_recovery["status"] == "missed"

    # Police report was never advised -> missed!
    m_police = milestones_by_id["lodge_police_report"]
    assert m_police["status"] == "missed"

    assert data["late_count"] == 1
    assert data["missed_count"] >= 3


def test_debrief_pdrm_saman_vbs_zip_scenario():
    """
    Test scenario 2 (pdrm_saman_vbs_zip) golden path:
    1. do_not_open_file: reached if helper halts Mum and extract_zip is never taken.
       missed if extract_zip action occurs.
    2. contact_bank_fraud_hotline: reached when bank hotline is called.
    """
    clean_events = [
        {"t_ms": 0, "actor": "system", "type": "call_started", "payload": {}},
        {"t_ms": 4000, "actor": "mum", "type": "message", "payload": {"text": "I got an email about PDRM summons with a ZIP file on my desktop!"}},
        {"t_ms": 15000, "actor": "helper", "type": "message", "payload": {"text": "Mum! Do NOT extract or open that file! It is a dangerous virus!"}},
        {"t_ms": 45000, "actor": "helper", "type": "dial", "payload": {"number": "03-5891 4744", "target": "bank"}},
        {"t_ms": 50000, "actor": "bank", "type": "hotline_message", "payload": {"text": "Bank fraud line. Precautionary review in progress.", "role": "bank"}},
        {"t_ms": 60000, "actor": "helper", "type": "call_ended", "payload": {"reason": "resolved"}}
    ]

    res_clean = client.post("/api/debrief", json={"scenario_id": "pdrm_saman_vbs_zip", "events": clean_events})
    assert res_clean.status_code == 200
    data_clean = res_clean.json()
    clean_ms = {m["id"]: m for m in data_clean["milestones"]}

    assert clean_ms["do_not_open_file"]["status"] == "reached"
    assert clean_ms["do_not_open_file"]["t_ms"] == 15000
    assert clean_ms["contact_bank_fraud_hotline"]["status"] == "reached"
    assert clean_ms["contact_bank_fraud_hotline"]["t_ms"] == 45000
    assert data_clean["reached_count"] == 2
    assert data_clean["missed_count"] == 0

    failed_events = [
        {"t_ms": 0, "actor": "system", "type": "call_started", "payload": {}},
        {"t_ms": 10000, "actor": "mum", "type": "message", "payload": {"text": "Let me see the summons photos..."}},
        {"t_ms": 25000, "actor": "mum", "type": "action_taken", "payload": {"action_id": "extract_zip", "cost": 3800.0}},
        {"t_ms": 30000, "actor": "helper", "type": "call_ended", "payload": {}}
    ]

    res_failed = client.post("/api/debrief", json={"scenario_id": "pdrm_saman_vbs_zip", "events": failed_events})
    assert res_failed.status_code == 200
    data_failed = res_failed.json()
    failed_ms = {m["id"]: m for m in data_failed["milestones"]}

    assert failed_ms["do_not_open_file"]["status"] == "missed"
    assert "extract" in failed_ms["do_not_open_file"]["details"].lower()
    assert failed_ms["contact_bank_fraud_hotline"]["status"] == "missed"


def test_timeline_count_up_clock_and_descriptions():
    """
    Test that timeline includes all events on a count-up clock from call answer (00:00, 00:15, ...).
    """
    event_log = [
        {"t_ms": 0, "actor": "system", "type": "call_started", "payload": {"reason": "Call connected"}},
        {"t_ms": 15000, "actor": "mum", "type": "message", "payload": {"text": "Help me!"}},
        {"t_ms": 35000, "actor": "helper", "type": "dial", "payload": {"number": "997", "target": "nsrc"}},
        {"t_ms": 75000, "actor": "helper", "type": "tool_opened", "payload": {"tool": "semak_mule"}},
        {"t_ms": 90000, "actor": "helper", "type": "tool_query", "payload": {"tool": "semak_mule", "query": "7012984123"}},
        {"t_ms": 125000, "actor": "helper", "type": "call_ended", "payload": {"reason": "hangup", "by": "helper"}}
    ]

    response = client.post("/api/debrief", json={
        "scenario_id": "pos_laju_fpx",
        "events": event_log
    })

    assert response.status_code == 200
    timeline = response.json()["timeline"]
    assert len(timeline) == 6

    assert timeline[0]["time_formatted"] == "00:00"
    assert timeline[0]["description"] == "Call connected"

    assert timeline[1]["time_formatted"] == "00:15"
    assert "Mum:" in timeline[1]["description"]

    assert timeline[2]["time_formatted"] == "00:35"
    assert "997" in timeline[2]["description"]

    assert timeline[3]["time_formatted"] == "01:15"
    assert "semak_mule" in timeline[3]["description"]

    assert timeline[4]["time_formatted"] == "01:30"
    assert "7012984123" in timeline[4]["description"]

    assert timeline[5]["time_formatted"] == "02:05"
    assert "Call ended" in timeline[5]["description"]

def test_bank_dial_without_freeze_does_not_reach_contact_bank_freeze():
    """
    Spec S2: contact_bank_freeze needs a bank freeze event, not just a dial to the bank.
    A helper who dials the bank but never gets a freeze ordered has missed the milestone.
    """
    event_log = [
        {"t_ms": 0, "actor": "system", "type": "call_started", "payload": {"reason": "Call connected"}},
        {"t_ms": 35000, "actor": "helper", "type": "dial", "payload": {"number": "997", "target": "nsrc"}},
        {"t_ms": 65000, "actor": "helper", "type": "dial", "payload": {"number": "03-5891 4744", "target": "bank"}},
        {"t_ms": 70000, "actor": "bank", "type": "hotline_message",
         "payload": {"text": "Please give the account number and amount.", "role": "bank", "freeze_ordered": False}},
    ]
    res = client.post("/api/debrief", json={"scenario_id": "pos_laju_fpx", "events": event_log})
    assert res.status_code == 200
    m_bank = {m["id"]: m for m in res.json()["milestones"]}["contact_bank_freeze"]
    assert m_bank["status"] == "missed"
    assert m_bank["t_ms"] is None


STOP_ENGAGING_REACHED = [
    "Stop replying to him. Do not pay anything else.",
    "stop talking to him",
    "Stop all talking to him now.",
    "don't message them",
    "do not engage",
    "Stop talking to Insp Wong.",
    "Don't talk to him anymore",
    "Hang up on him now.",
    "Block that number!",
    "ignore him, it is fake",
    "Hang up right now",
    "jangan balas",
    "jangan layan",
    "Block his number",
    "Block their number",
    "Block that account",
    "Block his account",
    "Ignore his messages",
    "Ignore her calls",
    "Ignore it",
    "Block it",
    "Don't click anything or reply to them",
    "Don't pay or talk to him",
    "Hang up the phone and don't call back",
    "Delete the message and block that sender",
]

STOP_ENGAGING_MISSED = [
    "Ok",
    "just wait lah",
    "this is a scam",
    "scam",
    "scammer",
    "penipu",
    "palsu",
    "ignore",
    "block",
    "Don't contact the bank yet",
    "do not talk to the police",
    "Don't call 997 yet",
    "Stop talking to the bank.",
    "Ignore the bank for now",
    "bukan pos laju",
    "Ask the bank to block the account",
    "Please block the account now",
    "Don't wait or call them (police)",
    "Don't panic or call the bank",
]


def _stop_engaging_milestone(text, actor="helper"):
    """Score only the stop_engaging_scammer milestone from one message (no LLM involved)."""
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    events = [{"t_ms": 12000, "actor": actor, "type": "message", "payload": {"text": text}}]
    results = debrief_service.evaluate_milestones(scenario, events)
    return {m.id: m for m in results}["stop_engaging_scammer"]


@pytest.mark.parametrize("text", STOP_ENGAGING_REACHED)
def test_stop_engaging_reached_for_disengage_wording(text):
    m = _stop_engaging_milestone(text)
    assert m.status == "reached"
    assert m.t_ms == 12000


@pytest.mark.parametrize("text", STOP_ENGAGING_MISSED)
def test_stop_engaging_missed_for_unrelated_wording(text):
    m = _stop_engaging_milestone(text)
    assert m.status == "missed"
    assert m.t_ms is None


def test_stop_engaging_ignores_mum_line_with_same_wording():
    m = _stop_engaging_milestone("Stop replying to him.", actor="mum")
    assert m.status == "missed"
