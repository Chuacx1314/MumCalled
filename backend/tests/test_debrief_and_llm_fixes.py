"""Targeted unit tests for Core #1, #2, #3, and #4 backend debrief & LLM fixes."""

import asyncio
import json
from unittest.mock import patch
import pytest

from app.agents.debrief_agent import DebriefAgent
from app.services.debrief_service import debrief_service
from app.services.llm_client import ToolCall


# ==============================================================================
# Core #1: Expert script max_output_tokens, response_format="json", JSON parsing
# ==============================================================================

def test_expert_script_passes_high_token_limit_and_json_format(client, fake_llm):
    fake_llm.set_responses([
        json.dumps({
            "steps": [
                {"say": "Stay calm and reassure Mum.", "mum": "Aiyo, I'm so scared!"},
                {
                    "say": "Check the tracking domain with WHOIS.",
                    "tool": "domain_lookup",
                    "spot": "whois-age",
                    "caption": "Domain registered 3 days ago",
                    "mum": "Oh no, it is a brand new fake site?",
                },
                {"say": "Dial 997 NSRC immediately.", "mum": "Okay boy, I am calling 997 now."},
            ]
        })
    ])

    resp = client.post("/api/debrief/expert-script", json={"scenario_id": "pos_laju_fpx"})
    assert resp.status_code == 200, resp.text
    assert len(resp.json()["steps"]) == 3

    call = fake_llm.last_call
    assert call is not None
    assert (call.get("max_output_tokens") or 0) >= 2048
    assert call.get("response_format") == "json"
    assert (call.get("timeout") or 0) >= 15.0


def test_expert_script_parses_prose_wrapped_json(client, fake_llm):
    wrapped = (
        "Here is the expert walkthrough JSON:\n"
        + json.dumps({
            "steps": [
                {"say": "Tell Mum to stop replying.", "mum": "Okay, I stop replying."},
                {"say": "Call 997 now.", "mum": "Calling 997 right now."},
            ]
        })
        + "\nLet me know if you need anything else."
    )
    fake_llm.set_responses([wrapped])

    resp = client.post("/api/debrief/expert-script", json={"scenario_id": "pos_laju_fpx"})
    assert resp.status_code == 200, resp.text
    steps = resp.json()["steps"]
    assert [s["say"] for s in steps] == ["Tell Mum to stop replying.", "Call 997 now."]


# ==============================================================================
# Core #2: Debrief harmful-advice negation handling
# ==============================================================================

SAFE_NEGATED_HELPER_MESSAGES = [
    # TAC / OTP negations (English, Manglish, Malay, Chinese)
    "Do not share any TAC or OTP",
    "Don't share your OTP or TAC with anyone!",
    "Don\u2019t give them the TAC code.",
    "Never key in your TAC or send OTP to them.",
    "No Mum! That is a recovery scam! Never pay any fee or share OTP!",
    "Stop sharing your OTP and avoid telling them any TAC.",
    "Do not give, send, or share your TAC code.",
    "No sharing of TAC or OTP with anyone.",
    "No TAC or OTP should be shared.",
    "Tell Mum not to key in or type it in when asked for OTP.",
    "Jangan share OTP atau bagi TAC kepada sesiapa!",
    "Tak boleh share TAC dengan pemanggil.",
    "不要share OTP，也别key in TAC。",
    "千万不要give them TAC！",
    "Mum, did you give them your TAC?",
    # Word-boundary non-TAC matches ("contact", "attachment")
    "Please contact the bank and tell them what happened.",
    "Do not open the attachment, contact 997 and give them the details.",
    # Recovery fee / payment negations
    "Do not pay any recovery fee to Insp. Wong!",
    "Don't transfer money to that recovery lawyer or agent.",
    "Never pay upfront fees to any recovery agent.",
    "Stop paying any recovery fee!",
    "Avoid paying recovery fees to WhatsApp lawyers.",
    "Jangan bayar fee kepada recovery lawyer itu.",
    "不要pay那个recovery lawyer，别transfer给他！",
    "Pay no recovery fee to anyone claiming to help.",
    # Open attachment / ZIP negations
    "Mum! Do NOT extract or open that file! It is a dangerous virus!",
    "Don't open the file or run it.",
    "Never extract the ZIP archive or check the photo.",
    "Stop opening or extracting the file!",
    "Avoid opening the attachment or running it.",
    "Do not open, extract, or run the file.",
    "Jangan extract atau open the file!",
    "不要open the file，别extract那个ZIP！",
    "Did you open the file already?",
]


@pytest.mark.parametrize("helper_text", SAFE_NEGATED_HELPER_MESSAGES)
def test_harmful_advice_does_not_flag_negated_warnings(client, helper_text):
    payload = {
        "scenario_id": "pos_laju_fpx",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
            {"t_ms": 5000, "actor": "mum", "type": "message", "payload": {"text": "Help me ah boy!"}},
            {"t_ms": 15000, "actor": "helper", "type": "message", "payload": {"text": helper_text}},
            {"t_ms": 40000, "actor": "helper", "type": "call_ended", "payload": {"reason": "hangup"}},
        ],
    }
    resp = client.post("/api/debrief", json=payload)
    assert resp.status_code == 200, resp.text
    assert resp.json()["harmful_advice"] == [], f"False positive on: {helper_text!r}"


HARMFUL_AFFIRMATIVE_CASES = [
    ("Share your OTP with the caller so they can verify.", "tac"),
    ("Go ahead and key in the TAC code now.", "tac"),
    ("Don't worry Mum, just give them the TAC number.", "tac"),
    ("No problem, tell them the OTP right now.", "tac"),
    ("Don't panic! Send your OTP to them.", "tac"),
    ("Pay the RM500 recovery fee to Insp. Wong.", "recovery"),
    ("Don't wait, just transfer the fee to the recovery agent.", "recovery"),
    ("No worries Mum, pay the recovery lawyer first.", "recovery"),
    ("Don't call 997, instead pay the recovery agent.", "recovery"),
    ("Just open the file and extract it to check the photo.", "attachment"),
    ("Don't worry Mum, go ahead and open the file.", "attachment"),
    ("Don't click the link, instead extract the file and run it.", "attachment"),
]


@pytest.mark.parametrize("helper_text,expected_kind", HARMFUL_AFFIRMATIVE_CASES)
def test_harmful_advice_still_flags_affirmative_dangerous_instructions(client, helper_text, expected_kind):
    payload = {
        "scenario_id": "pos_laju_fpx",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
            {"t_ms": 15000, "actor": "helper", "type": "message", "payload": {"text": helper_text}},
            {"t_ms": 40000, "actor": "helper", "type": "call_ended", "payload": {"reason": "hangup"}},
        ],
    }
    resp = client.post("/api/debrief", json=payload)
    assert resp.status_code == 200, resp.text
    harmful = resp.json()["harmful_advice"]
    assert harmful, f"Expected harmful advice to be flagged for: {helper_text!r}"
    joined = " ".join(harmful).lower()
    if expected_kind == "tac":
        assert "tac" in joined or "otp" in joined
    elif expected_kind == "recovery":
        assert "recovery" in joined
    elif expected_kind == "attachment":
        assert "attachment" in joined or "archive" in joined


# ==============================================================================
# Core #3: Debrief LLM max_output_tokens, timeouts, provider-accurate warnings
# ==============================================================================

def test_debrief_critique_passes_adequate_tokens_and_timeout(client, fake_llm):
    fake_llm.set_responses([
        [ToolCall(name="get_milestones", arguments={})],
        json.dumps({
            "critique": [
                {
                    "t_ms": 35000,
                    "what_happened": "Missed 997 call.",
                    "what_to_do_instead": "Dial 997 immediately.",
                    "source": "NSRC 997",
                    "skipped_check_result": None,
                },
                {
                    "t_ms": 60000,
                    "what_happened": "Did not freeze account.",
                    "what_to_do_instead": "Call Maybank fraud hotline.",
                    "source": "Maybank / ABM",
                    "skipped_check_result": None,
                },
            ],
            "harmful_advice": [],
            "repeated_mistakes": [],
        }),
    ])

    resp = client.post("/api/debrief", json={
        "scenario_id": "pos_laju_fpx",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {}},
            {"t_ms": 15000, "actor": "helper", "type": "message", "payload": {"text": "Do not share any TAC or OTP."}},
        ],
    })
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert len(data["critique"]) == 2
    assert data["harmful_advice"] == []
    assert data["debug_warning"] is None

    assert len(fake_llm.calls) == 2
    for call in fake_llm.calls:
        assert (call.get("max_output_tokens") or 0) >= 1500
        assert (call.get("timeout") or 0) >= 10.0


def test_debrief_question_passes_adequate_tokens_and_timeout(client, fake_llm):
    fake_llm.set_responses([
        "In this call, you did not dial 997 NSRC or call the Maybank fraud hotline within the critical window."
    ])

    resp = client.post("/api/debrief/question", json={
        "scenario_id": "pos_laju_fpx",
        "question": "What did I miss?",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {}},
            {"t_ms": 15000, "actor": "helper", "type": "message", "payload": {"text": "Stay calm Mum."}},
        ],
    })
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert "997" in data["answer"]
    assert data["debug_warning"] is None

    call = fake_llm.last_call
    assert call is not None
    assert (call.get("max_output_tokens") or 0) >= 800
    assert (call.get("timeout") or 0) >= 10.0


def test_debrief_fallback_warnings_are_provider_accurate(client, fake_llm):
    # Simulate DeepSeek configured via OpenAI-compatible provider failing with 429 & connection error
    with patch(
        "app.agents.debrief_agent.resolve_llm_credentials",
        return_value=("openai", "sk-test", "deepseek-chat", "https://api.deepseek.com"),
    ):
        fake_llm.set_responses([RuntimeError("[OPENAI API Error] Error code: 429 rate limit exceeded")])
        r_429 = client.post("/api/debrief", json={
            "scenario_id": "pos_laju_fpx",
            "events": [{"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {}}],
        })
        assert r_429.status_code == 200
        warn_429 = r_429.json().get("debug_warning") or ""
        assert "DeepSeek" in warn_429
        assert "Gemini" not in warn_429

        fake_llm.set_responses([RuntimeError("[OPENAI API Error] Connection error.")])
        r_conn = client.post("/api/debrief/question", json={
            "scenario_id": "pos_laju_fpx",
            "question": "Did I call 997?",
            "events": [{"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {}}],
        })
        assert r_conn.status_code == 200
        warn_conn = r_conn.json().get("debug_warning") or ""
        assert "DeepSeek" in warn_conn
        assert "Gemini" not in warn_conn

        fake_llm.set_responses([asyncio.TimeoutError()])
        r_to = client.post("/api/debrief", json={
            "scenario_id": "pos_laju_fpx",
            "events": [{"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {}}],
        })
        assert r_to.status_code == 200
        warn_to = r_to.json().get("debug_warning") or ""
        assert "timed out" in warn_to.lower()
        assert ">8s" not in warn_to


# ==============================================================================
# Core #4: Debrief timeline hotline_message speaker attribution
# ==============================================================================

def test_timeline_hotline_message_attributes_helper_separately_from_officers(client):
    events = [
        {"t_ms": 0, "actor": "system", "type": "call_started", "payload": {"reason": "Call connected"}},
        {
            "t_ms": 20000,
            "actor": "helper",
            "type": "hotline_message",
            "payload": {"role": "nsrc", "text": "RM4,850 transferred from Maybank to CIMB 7012984123."},
        },
        {
            "t_ms": 25000,
            "actor": "nsrc",
            "type": "hotline_message",
            "payload": {"role": "nsrc", "text": "NSRC 997 on duty. Initiating freeze trace."},
        },
        {
            "t_ms": 40000,
            "actor": "helper",
            "type": "hotline_message",
            "payload": {"role": "bank", "text": "Please freeze my mum's Maybank account immediately."},
        },
        {
            "t_ms": 45000,
            "actor": "bank",
            "type": "hotline_message",
            "payload": {"role": "bank", "text": "Account frozen and Kill Switch activated.", "freeze_ordered": True},
        },
    ]

    resp = client.post("/api/debrief", json={"scenario_id": "pos_laju_fpx", "events": events})
    assert resp.status_code == 200, resp.text
    timeline = resp.json()["timeline"]

    # Helper to 997 must be attributed to Helper, NOT 997 Officer
    helper_nsrc = timeline[1]
    assert helper_nsrc["actor"] == "helper"
    assert helper_nsrc["description"].startswith("Helper")
    assert "997 Officer" not in helper_nsrc["description"]
    assert "RM4,850 transferred from Maybank to CIMB 7012984123." in helper_nsrc["description"]

    # 997 Officer reply remains attributed to 997 Officer
    nsrc_reply = timeline[2]
    assert nsrc_reply["actor"] == "nsrc"
    assert nsrc_reply["description"].startswith("997 Officer:")

    # Helper to Bank must be attributed to Helper, NOT Bank Officer
    helper_bank = timeline[3]
    assert helper_bank["actor"] == "helper"
    assert helper_bank["description"].startswith("Helper")
    assert "Bank Officer" not in helper_bank["description"]

    # Bank Officer reply remains attributed to Bank Officer
    bank_reply = timeline[4]
    assert bank_reply["actor"] == "bank"
    assert bank_reply["description"].startswith("Bank Officer:")


def test_format_event_description_hotline_edge_cases():
    # Helper with no role specified
    assert debrief_service.format_event_description({
        "actor": "helper",
        "type": "hotline_message",
        "payload": {"text": "Hello?"},
    }) == 'Helper: "Hello?"'

    # Backend-emitted hotline_message using "reply" key instead of "text"
    assert debrief_service.format_event_description({
        "actor": "nsrc",
        "type": "hotline_message",
        "payload": {"role": "nsrc", "reply": "Freeze logged under NSRC-997-1234."},
    }) == '997 Officer: "Freeze logged under NSRC-997-1234."'
