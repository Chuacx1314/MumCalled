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
