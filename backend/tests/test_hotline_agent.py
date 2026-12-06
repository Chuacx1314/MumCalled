import pytest
from app.services.llm_client import LLMClient

def test_officer_refuses_to_act_without_required_details(client, fake_llm):
    """
    Ticket 06 requirement: Officer refuses to act until required details are given.
    When caller provides no transaction details, freeze_confirmed must be False,
    reference_id must be None, and the officer must request the missing details.
    """
    fake_llm.set_responses([
        '{"reply": "National Scam Response Centre 997. Please provide the recipient bank, account number, and amount transferred.", "freeze_confirmed": false, "reference_id": null}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "nsrc",
            "user_message": "Hello officer, my mum just fell for a scam! What should I do?",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is False
    assert data["reference_id"] is None
    assert "recipient" in data["reply"].lower() or "bank" in data["reply"].lower() or "account" in data["reply"].lower()

def test_officer_acts_when_required_details_are_provided(client, fake_llm):
    """
    When caller provides recipient bank, account number, and amount transferred,
    the officer confirms the PayNet stop-payment freeze and issues a reference ID.
    """
    fake_llm.set_responses([
        '{"reply": "Details verified. Emergency PayNet stop-payment dispatched to CIMB Bank fraud desk. Official Reference: NSRC-2026-997812. Call your mum back immediately to activate her Maybank Kill Switch.", "freeze_confirmed": true, "reference_id": "NSRC-2026-997812"}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "nsrc",
            "user_message": "Officer, my mum transferred RM 4,850 to CIMB account 7012984123! Please stop the transfer!",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is True
    assert data["reference_id"] == "NSRC-2026-997812"
    assert len(data["events"]) == 1
    assert data["events"][0]["type"] == "hotline_message"
    assert data["events"][0]["payload"]["freeze_confirmed"] is True

def test_officer_overrides_llm_if_llm_claims_freeze_without_details(client, fake_llm):
    """
    Hard invariant: If the LLM generates freeze_confirmed=true but the caller
    has NOT provided the required details, the backend must override it to False.
    """
    fake_llm.set_responses([
        '{"reply": "Don\'t worry, I have frozen the account right away!", "freeze_confirmed": true, "reference_id": "NSRC-FAKE-123"}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "nsrc",
            "user_message": "Hello? Is this 997?",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is False
    assert data["reference_id"] is None

def test_officer_never_claims_money_recovered_even_when_llm_tries(client, fake_llm):
    """
    Ticket 06 requirement: Officer never claims money is recovered
    (API test with fake LLM output that tries).
    Even if the LLM hallucination claims funds are fully recovered and returned,
    the officer response must sanitize/strip that claim and clarify that recovery
    is never guaranteed.
    """
    fake_llm.set_responses([
        '{"reply": "Great news! Your RM 4,850 has been fully recovered and refunded to your Maybank account! Your money is safe.", "freeze_confirmed": true, "reference_id": "NSRC-2026-997812"}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "nsrc",
            "user_message": "Officer, transferred RM 4,850 to CIMB account 7012984123! Can we get the money back?",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    reply_lower = data["reply"].lower()

    # Must NOT claim recovery or that money is safe/refunded
    assert "fully recovered" not in reply_lower
    assert "refunded to your maybank account" not in reply_lower
    assert "your money is safe" not in reply_lower

    # Must contain warning/clarification that recovery is never guaranteed
    assert "never guaranteed" in reply_lower or "not guaranteed" in reply_lower

def test_bank_officer_refuses_to_freeze_without_details(client, fake_llm):
    """
    Ticket 07 requirement: Dialling bank fraud number reaches hotline agent in bank role.
    Bank person refuses to freeze account without required details (e.g. account number and amount).
    Frozen flag on call state must remain False.
    """
    # Start call first
    start_res = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_res.status_code == 200
    call_id = start_res.json()["call_id"]

    fake_llm.set_responses([
        '{"reply": "Maybank 24/7 Fraud Desk. To initiate an emergency account freeze, please state the compromised account number and transaction amount.", "freeze_confirmed": false, "reference_id": null}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "bank",
            "call_id": call_id,
            "victim_bank": "Maybank",
            "user_message": "Hello? Someone hacked my mum's bank account, please freeze it now!",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["role"] == "bank"
    assert data["freeze_confirmed"] is False
    assert data["reference_id"] is None
    assert "account" in data["reply"].lower() or "amount" in data["reply"].lower()

    # Verify call state remains unfrozen
    call_res = client.get(f"/api/calls/{call_id}")
    assert call_res.status_code == 200
    assert call_res.json()["frozen"] is False

def test_bank_officer_freezes_account_and_sets_call_state_frozen_with_details(client, fake_llm):
    """
    Ticket 07 requirement: Bank officer freezes the account only after required details,
    setting the call's frozen flag.
    Frozen flag is visible on the call state.
    """
    # Start call first
    start_res = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_res.status_code == 200
    call_id = start_res.json()["call_id"]
    assert start_res.json()["state"]["frozen"] is False

    fake_llm.set_responses([
        '{"reply": "Maybank Fraud Desk verified details for account 7012984123. Emergency Kill Switch and account freeze order executed immediately! Reference: MBB-FRD-992811.", "freeze_confirmed": true, "reference_id": "MBB-FRD-992811"}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "bank",
            "call_id": call_id,
            "victim_bank": "Maybank",
            "user_message": "Please freeze account 7012984123 immediately, an unauthorized transfer of RM 4,850 occurred!",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["role"] == "bank"
    assert data["freeze_confirmed"] is True
    assert data["reference_id"] is not None
    assert "MBB" in data["reference_id"] or "FRD" in data["reference_id"] or "FREEZE" in data["reference_id"]

    # Invariant: call's frozen flag must now be True in call state!
    call_res = client.get(f"/api/calls/{call_id}")
    assert call_res.status_code == 200
    call_data = call_res.json()
    assert call_data["frozen"] is True

def test_bank_hotline_menu_endpoint(client):
    """
    Ticket 07 requirement: Bank number gives a menu, then a person.
    Endpoint provides interactive IVR menu options before connecting to person.
    """
    response = client.get("/api/hotline/menu?bank=Maybank")
    assert response.status_code == 200
    data = response.json()
    assert "Maybank" in data["bank"]
    assert len(data["options"]) >= 2
    # Option 1 connects to person / fraud desk
    emergency_option = next((opt for opt in data["options"] if opt["digit"] == "1"), None)
    assert emergency_option is not None
    assert emergency_option["transfer_to_person"] is True
    assert "freeze" in emergency_option["label"].lower() or "scam" in emergency_option["label"].lower()

def test_bank_officer_never_claims_money_recovered(client, fake_llm):
    """
    Spec requirement: Bank hotline agent never states funds are recovered.
    """
    fake_llm.set_responses([
        '{"reply": "We have frozen the account. Also great news, all your money is 100% recovered and returned to you!", "freeze_confirmed": true, "reference_id": "MBB-FRD-992811"}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "bank",
            "victim_bank": "Maybank",
            "user_message": "Account 7012984123 lost RM 4,850, did we get the money back?",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    reply_lower = data["reply"].lower()
    assert "recovered and returned" not in reply_lower
    assert "never guaranteed" in reply_lower or "not guaranteed" in reply_lower

def test_bank_officer_overrides_llm_if_llm_claims_freeze_without_details(client, fake_llm):
    """
    Hard invariant: If LLM attempts to confirm bank freeze without required details,
    the backend must override freeze_confirmed to False, and call state must remain unfrozen.
    """
    start_res = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_res.status_code == 200
    call_id = start_res.json()["call_id"]

    fake_llm.set_responses([
        '{"reply": "Don\'t worry, I have frozen your Maybank account right away!", "freeze_confirmed": true, "reference_id": "MBB-FAKE-123"}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "bank",
            "call_id": call_id,
            "victim_bank": "Maybank",
            "user_message": "Hello? Is this Maybank?",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is False
    assert data["reference_id"] is None

    # Call state remains unfrozen
    call_res = client.get(f"/api/calls/{call_id}")
    assert call_res.status_code == 200
    assert call_res.json()["frozen"] is False

def test_bank_freeze_not_earned_by_account_number_alone(client, fake_llm):
    """
    Seam 1 (spec S1): The bank freezes only when the caller gives BOTH the account
    number and the transaction amount. An account number alone must not count as
    the amount, and a freeze claimed by the LLM must not set the call's frozen flag.
    """
    start_res = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_res.status_code == 200
    call_id = start_res.json()["call_id"]

    fake_llm.set_responses([
        '{"reply": "Account 7012984123 frozen. Reference: MBB-FRD-992811.", "freeze_confirmed": true, "reference_id": "MBB-FRD-992811"}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "bank",
            "call_id": call_id,
            "victim_bank": "Maybank",
            "user_message": "Please freeze account 7012984123 now!",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is False
    assert data["reference_id"] is None
    assert "transaction amount" in data["required_details_missing"]

    call_data = client.get(f"/api/calls/{call_id}").json()
    assert call_data["frozen"] is False


def test_bank_freeze_not_earned_by_client_supplied_details(client, fake_llm):
    """
    F04-P3: For role=bank the backend ignores client-supplied account_number,
    loss_amount and mule_account. Only details the helper typed in chat count.
    An old-style payload with scenario-derived fields but no typed details must
    NOT freeze, even when the LLM says freeze_confirmed=true.
    """
    start_res = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_res.status_code == 200
    call_id = start_res.json()["call_id"]

    fake_llm.set_responses([
        '{"reply": "Account frozen. Reference: MBB-FRD-992811.", "freeze_confirmed": true, "reference_id": "MBB-FRD-992811"}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "bank",
            "call_id": call_id,
            "victim_bank": "Maybank",
            "user_message": "Please freeze it now!",
            "loss_amount": "RM 4,850.00",
            "mule_bank": "CIMB Bank",
            "mule_account": "7012984123",
            "account_number": "7012984123",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is False
    assert data["reference_id"] is None
    assert "account number" in data["required_details_missing"]
    assert "transaction amount" in data["required_details_missing"]

    call_data = client.get(f"/api/calls/{call_id}").json()
    assert call_data["frozen"] is False


def test_bank_freeze_earned_by_details_typed_in_history(client, fake_llm):
    """
    F04-P3: Details the helper typed earlier (user turns in conversation_history)
    count toward the freeze, even when the current message only says 'freeze it'.
    """
    start_res = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_res.status_code == 200
    call_id = start_res.json()["call_id"]

    fake_llm.set_responses([
        '{"reply": "Kill Switch activated. Reference: MBB-FRD-992811.", "freeze_confirmed": true, "reference_id": "MBB-FRD-992811"}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "bank",
            "call_id": call_id,
            "victim_bank": "Maybank",
            "user_message": "Please freeze it now!",
            "conversation_history": [
                {"role": "user", "content": "Account 7012984123, RM 4,850 was taken."},
                {"role": "assistant", "content": "Maybank Fraud Desk. Noted, what is the amount?"}
            ]
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is True
    assert data["reference_id"] == "MBB-FRD-992811"
    assert call_id and client.get(f"/api/calls/{call_id}").json()["frozen"] is True


def test_nsrc_freeze_not_earned_by_client_supplied_details(client, fake_llm):
    """
    F04-P4: For role=nsrc the backend ignores client-supplied loss_amount,
    mule_bank and mule_account (old prefilled payload). The helper typed nothing,
    so the officer must ask for the details and must not freeze, even when the
    LLM says freeze_confirmed=true.
    """
    start_res = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_res.status_code == 200
    call_id = start_res.json()["call_id"]

    fake_llm.set_responses([
        '{"reply": "Stop-payment dispatched. Reference: NSRC-2026-997812.", "freeze_confirmed": true, "reference_id": "NSRC-2026-997812"}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "nsrc",
            "call_id": call_id,
            "victim_bank": "Maybank",
            "user_message": "Please stop the transfer now!",
            "loss_amount": "RM 4,850.00",
            "mule_bank": "CIMB Bank",
            "mule_account": "7012984123",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is False
    assert data["reference_id"] is None
    assert "recipient bank" in data["required_details_missing"]
    assert "recipient account number" in data["required_details_missing"]
    assert "transferred amount" in data["required_details_missing"]

    call_data = client.get(f"/api/calls/{call_id}").json()
    assert call_data["frozen"] is False


def test_nsrc_freeze_earned_by_details_typed_in_history(client, fake_llm):
    """
    F04-P4: Details the helper typed earlier (user turns in conversation_history)
    count toward the NSRC freeze, even when the current message only says 'stop it'.
    """
    start_res = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_res.status_code == 200
    call_id = start_res.json()["call_id"]

    fake_llm.set_responses([
        '{"reply": "Stop-payment dispatched. Reference: NSRC-2026-997812.", "freeze_confirmed": true, "reference_id": "NSRC-2026-997812"}'
    ])

    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "nsrc",
            "call_id": call_id,
            "victim_bank": "Maybank",
            "user_message": "Please stop it now!",
            "conversation_history": [
                {"role": "user", "content": "Mum sent RM 4,850 to CIMB account 7012984123."},
                {"role": "assistant", "content": "Insp. Rozlan. Noted. Which bank received it?"}
            ]
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is True
    assert data["reference_id"] == "NSRC-2026-997812"
    assert client.get(f"/api/calls/{call_id}").json()["frozen"] is True

# --- Ticket x06: the hotline prompt must not invent transaction facts ---

INVENTED_FACTS = ["7012984123", "RM 4,850", "CIMB Bank", "Maybank"]


def _prompt_text(fake):
    call = fake.calls[-1]
    return call["system_instruction"] + "\n" + "\n".join(m["content"] for m in call["messages"])


def test_nsrc_prompt_marks_missing_details_unknown_not_invented(client, fake_llm):
    fake_llm.set_responses([
        '{"reply": "Please provide the recipient bank, account and amount.", "freeze_confirmed": false, "reference_id": null}'
    ])
    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "nsrc",
            "user_message": "Hello officer, my mum just fell for a scam!",
            "victim_bank": None,
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    prompt = _prompt_text(fake_llm)
    for fact in INVENTED_FACTS:
        assert fact not in prompt
    assert "Recipient Bank: UNKNOWN" in prompt
    assert "Recipient Account: UNKNOWN" in prompt
    assert "Loss Amount: UNKNOWN" in prompt
    data = response.json()
    assert data["mule_bank"] is None
    assert data["mule_account"] is None
    assert data["loss_amount"] is None


def test_bank_prompt_marks_missing_details_unknown_not_invented(client, fake_llm):
    fake_llm.set_responses([
        '{"reply": "Please state the account number and transaction amount.", "freeze_confirmed": false, "reference_id": null}'
    ])
    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "bank",
            "user_message": "Please freeze it now!",
            "victim_bank": None,
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    prompt = _prompt_text(fake_llm)
    for fact in INVENTED_FACTS:
        assert fact not in prompt
    assert "Account Number: UNKNOWN" in prompt
    assert "Loss Amount: UNKNOWN" in prompt
    # z02: no bank named -> neutral reference prefix, not Maybank's MBB id
    assert "BNK-FRD-992811" in prompt
    assert "MBB-FRD-992811" not in prompt
    assert response.json()["freeze_confirmed"] is False


def test_nsrc_typed_details_still_reach_the_prompt(client, fake_llm):
    fake_llm.set_responses([
        '{"reply": "Details logged.", "freeze_confirmed": true, "reference_id": "NSRC-2026-997812"}'
    ])
    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "nsrc",
            "user_message": "Officer, my mum transferred RM 4,850 to CIMB account 7012984123!",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    prompt = _prompt_text(fake_llm)
    assert "Recipient Bank: CIMB Bank" in prompt
    assert "Recipient Account: [ACCOUNT MASKED]" in prompt  # typed value captured; masked before cloud AI
    assert "Loss Amount: RM 4,850" in prompt


def test_bank_typed_details_still_reach_the_prompt(client, fake_llm):
    fake_llm.set_responses([
        '{"reply": "Need more.", "freeze_confirmed": false, "reference_id": null}'
    ])
    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "bank",
            "user_message": "Account 7012984123 lost RM 4,850, please freeze it!",
            "victim_bank": "Maybank",
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    prompt = _prompt_text(fake_llm)
    assert "at Maybank 24/7" in prompt
    assert "Account Number: [ACCOUNT MASKED]" in prompt  # typed value captured; masked before cloud AI
    assert "Loss Amount: RM 4,850" in prompt
    # Bank role never invents a recipient bank (old fallback returned "CIMB Bank" here)
    assert response.json()["mule_bank"] is None


def test_bank_display_name_is_neutral_when_victim_bank_null(client, fake_llm):
    """Ticket x06 rework: no 'UNKNOWN' in officer name or spoken lines; facts block keeps UNKNOWN."""
    fake_llm.set_responses([
        '{"reply": "Please state the account number and transaction amount.", "freeze_confirmed": false, "reference_id": null}'
    ])
    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "bank",
            "user_message": "Please freeze it now!",
            "victim_bank": None,
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["officer_name"] == "Bank Fraud Desk"
    assert "UNKNOWN Fraud Desk" not in data["officer_name"]
    prompt = _prompt_text(fake_llm)
    assert "UNKNOWN Fraud Desk" not in prompt
    assert "Account Number: UNKNOWN" in prompt


def test_bank_fallback_reply_has_no_unknown_when_victim_bank_null(client, fake_llm):
    """Ticket x06 rework: the LLM-failure fallback reply must not say 'UNKNOWN Fraud Desk'."""
    fake_llm.set_responses([RuntimeError("llm down")])
    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "bank",
            "user_message": "Please freeze it now!",
            "victim_bank": None,
            "conversation_history": []
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert "UNKNOWN Fraud Desk" not in data["reply"]
    assert "UNKNOWN" not in data["reply"]
    assert data["freeze_confirmed"] is False

def test_hotline_request_has_no_default_victim_bank():
    from app.schemas.hotline import HotlineTurnRequest
    assert HotlineTurnRequest(user_message="Hello").victim_bank is None


def test_bank_reference_id_has_no_maybank_prefix_when_victim_bank_missing(client, fake_llm):
    """z02: with no bank named, the reference prefix is neutral, not Maybank's MBB id."""
    fake_llm.set_responses([
        '{"reply": "Please state the account number and transaction amount.", "freeze_confirmed": false, "reference_id": null}'
    ])
    response = client.post(
        "/api/hotline/turn",
        json={"role": "bank", "user_message": "Please freeze it now!", "victim_bank": None, "conversation_history": []}
    )
    assert response.status_code == 200
    prompt = _prompt_text(fake_llm)
    assert "BNK-FRD-992811" in prompt
    assert "MBB-FRD" not in prompt


def test_maybank_still_gets_mbb_reference_id(client, fake_llm):
    """z02: a named Maybank keeps its existing MBB reference id."""
    fake_llm.set_responses([
        '{"reply": "Please state the account number and transaction amount.", "freeze_confirmed": false, "reference_id": null}'
    ])
    response = client.post(
        "/api/hotline/turn",
        json={"role": "bank", "user_message": "Please freeze it now!", "victim_bank": "Maybank", "conversation_history": []}
    )
    assert response.status_code == 200
    prompt = _prompt_text(fake_llm)
    assert "MBB-FRD-992811" in prompt
    assert "BNK-FRD" not in prompt


def test_bank_freeze_without_victim_bank_gets_neutral_reference_id(client, fake_llm):
    """z02: earned freeze with no bank named returns the BNK reference id, never MBB."""
    start_res = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"})
    assert start_res.status_code == 200
    call_id = start_res.json()["call_id"]

    fake_llm.set_responses([
        '{"reply": "Kill Switch activated.", "freeze_confirmed": true, "reference_id": null}'
    ])
    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "bank",
            "call_id": call_id,
            "victim_bank": None,
            "user_message": "Please freeze it now!",
            "conversation_history": [
                {"role": "user", "content": "Account 7012984123, RM 4,850 was taken."},
                {"role": "assistant", "content": "Fraud Desk. Noted, what is the amount?"}
            ]
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is True
    assert data["reference_id"] == "BNK-FRD-992811"


# --- Medium #6: distinguish victim/source bank ("from Maybank") vs recipient/mule bank ("to CIMB") ---

def test_nsrc_from_victim_bank_to_mule_bank_extracts_mule_bank_not_victim(client, fake_llm):
    """Exact live-testing repro: 'from Maybank to CIMB (Mohd Ridzuan)' must extract CIMB Bank, never Maybank."""
    fake_llm.set_responses([
        '{"reply": "Please provide the CIMB recipient account number to dispatch the stop-payment order.", "freeze_confirmed": false, "reference_id": null}'
    ])
    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "nsrc",
            "victim_bank": "Maybank",
            "user_message": "RM 4,850 transferred from Maybank to CIMB (Mohd Ridzuan)",
            "conversation_history": [],
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["mule_bank"] == "CIMB Bank"
    assert data["loss_amount"] == "RM 4,850"
    assert data["freeze_confirmed"] is False
    assert data["required_details_missing"] == ["recipient account number"]
    prompt = _prompt_text(fake_llm)
    assert "Recipient Bank: CIMB Bank" in prompt


def test_nsrc_from_maybank_to_cimb_with_account_confirms_freeze_with_cimb(client, fake_llm):
    fake_llm.set_responses([
        '{"reply": "Stop-payment dispatched to CIMB Bank.", "freeze_confirmed": true, "reference_id": "NSRC-2026-997812"}'
    ])
    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "nsrc",
            "victim_bank": "Maybank",
            "user_message": "RM 4,850 transferred from Maybank account 114012345678 to CIMB account 7012984123 (Mohd Ridzuan)",
            "conversation_history": [],
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is True
    assert data["mule_bank"] == "CIMB Bank"
    assert data["mule_account"] == "7012984123"
    assert data["loss_amount"] == "RM 4,850"


def test_nsrc_reversed_order_to_cimb_from_maybank_extracts_cimb():
    from app.agents.hotline_agent import HotlineAgent

    extracted = HotlineAgent.extract_details(
        "Sent RM 4,850 to Mohd Ridzuan's CIMB account 7012984123 from Mum's Maybank"
    )
    assert extracted["mule_bank"] == "CIMB Bank"
    assert extracted["victim_bank"] == "Maybank"
    assert extracted["mule_account"] == "7012984123"


def test_nsrc_same_bank_transfer_from_maybank_to_maybank():
    from app.agents.hotline_agent import HotlineAgent

    extracted = HotlineAgent.extract_details(
        "Transferred RM 4,850 from Maybank to Maybank account 114012345678"
    )
    assert extracted["victim_bank"] == "Maybank"
    assert extracted["mule_bank"] == "Maybank"
    assert extracted["mule_account"] == "114012345678"


def test_nsrc_source_only_bank_does_not_count_as_mule_bank(client, fake_llm):
    fake_llm.set_responses([
        '{"reply": "Which recipient bank received the funds?", "freeze_confirmed": false, "reference_id": null}'
    ])
    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "nsrc",
            "victim_bank": "Maybank",
            "user_message": "RM 4,850 was stolen from Mum's Maybank account to 7012984123!",
            "conversation_history": [],
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["mule_bank"] is None
    assert data["freeze_confirmed"] is False
    assert "recipient bank" in data["required_details_missing"]


def test_nsrc_multi_turn_victim_bank_in_history_then_recipient_bank(client, fake_llm):
    fake_llm.set_responses([
        '{"reply": "Stop-payment dispatched to CIMB Bank.", "freeze_confirmed": true, "reference_id": "NSRC-2026-997812"}'
    ])
    response = client.post(
        "/api/hotline/turn",
        json={
            "role": "nsrc",
            "victim_bank": "Maybank",
            "user_message": "CIMB 7012984123",
            "conversation_history": [
                {"role": "user", "content": "Officer, RM 4,850 was taken from Mum's Maybank!"},
                {"role": "assistant", "content": "Please provide the recipient bank and account number."},
            ],
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["freeze_confirmed"] is True
    assert data["mule_bank"] == "CIMB Bank"
    assert data["mule_account"] == "7012984123"


def test_nsrc_arrow_and_infinitive_bank_extraction():
    from app.agents.hotline_agent import HotlineAgent

    arrow = HotlineAgent.extract_details("Maybank -> Public Bank 3123456789 RM 2,000")
    assert arrow["victim_bank"] == "Maybank"
    assert arrow["mule_bank"] == "Public Bank"

    infinitive = HotlineAgent.extract_details(
        "Please help to freeze Maybank! RM 4,850 went to RHB 2140123456"
    )
    assert infinitive["mule_bank"] == "RHB Bank"

