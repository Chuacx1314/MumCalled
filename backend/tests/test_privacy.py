import pytest
from app.services.privacy import PrivacyService

def test_fallback_masker_masks_email():
    text = "Please send invoice to victim.mum@gmail.com and CC alert@poslaju-scam.my"
    masked = PrivacyService.fallback_mask(text)
    assert "victim.mum@gmail.com" not in masked
    assert "alert@poslaju-scam.my" not in masked
    assert "[EMAIL MASKED]" in masked
    assert "Please send invoice to" in masked

def test_fallback_masker_masks_phone_numbers():
    # Malaysian mobile and landline formats: 012-3456789, +6011-12345678, 019 8765432, 03-79812345
    text = "Call me at 012-3456789 or WhatsApp +6011-12345678 or office 03-79812345."
    masked = PrivacyService.fallback_mask(text)
    assert "012-3456789" not in masked
    assert "+6011-12345678" not in masked
    assert "03-79812345" not in masked
    assert "[PHONE MASKED]" in masked
    assert "Call me at" in masked

def test_fallback_masker_masks_malaysian_ic():
    # Malaysian IC format: 850102-14-5566 or 991231-10-1234
    text = "My MyKad IC number is 850102-14-5566 and old IC 700512-08-9876."
    masked = PrivacyService.fallback_mask(text)
    assert "850102-14-5566" not in masked
    assert "700512-08-9876" not in masked
    assert "[IC MASKED]" in masked
    assert "My MyKad IC number is" in masked

def test_fallback_masker_masks_bank_account_numbers():
    # Malaysian bank account numbers: Maybank 12-digit, CIMB 10-digit / 14-digit, etc.
    text = "Transfer RM 3,800 to Maybank account 114012345678 or CIMB 7012345678 immediately."
    masked = PrivacyService.fallback_mask(text)
    assert "114012345678" not in masked
    assert "7012345678" not in masked
    assert "[ACCOUNT MASKED]" in masked
    assert "Transfer RM 3,800 to Maybank account" in masked

def test_fallback_masker_covers_all_four_pii_in_combined_message():
    text = (
        "Hello, I am Mum. My IC is 850102-14-5566. "
        "My contact number is 012-9876543. "
        "The scammer asked me to bank in to account 164012345678. "
        "They emailed me from refund@poslaju-fpx.com."
    )
    masked = PrivacyService.fallback_mask(text)
    assert "850102-14-5566" not in masked
    assert "012-9876543" not in masked
    assert "164012345678" not in masked
    assert "refund@poslaju-fpx.com" not in masked
    assert "[IC MASKED]" in masked
    assert "[PHONE MASKED]" in masked
    assert "[ACCOUNT MASKED]" in masked
    assert "[EMAIL MASKED]" in masked
    assert "Hello, I am Mum." in masked


@pytest.mark.asyncio
async def test_dlp_gateway_called_when_configured_and_reachable():
    from unittest.mock import patch, AsyncMock
    import httpx
    
    mock_resp = httpx.Response(200, json={"masked_text": "GATEWAY_MASKED_OUTPUT"})
    
    with patch("app.config.Settings.DLP_GATEWAY_URL", new="http://test-dlp-gateway:8001/mask"), \
         patch("httpx.AsyncClient.post", new=AsyncMock(return_value=mock_resp)) as mock_post:
        result = await PrivacyService.mask_text_async("User phone 012-3456789")
        assert result == "GATEWAY_MASKED_OUTPUT"
        mock_post.assert_called_once()

@pytest.mark.asyncio
async def test_dlp_gateway_unreachable_falls_back_to_builtin_masker():
    from unittest.mock import patch, AsyncMock
    import httpx
    
    with patch("app.config.Settings.DLP_GATEWAY_URL", new="http://unreachable-dlp-gateway:8001/mask"), \
         patch("httpx.AsyncClient.post", side_effect=httpx.ConnectError("Connection refused")):
        # Gateway is unreachable, so fallback masker kicks in automatically
        result = await PrivacyService.mask_text_async("My phone is 012-3456789 and account is 123456789012")
        assert "012-3456789" not in result
        assert "123456789012" not in result
        assert "[PHONE MASKED]" in result
        assert "[ACCOUNT MASKED]" in result

@pytest.mark.asyncio
async def test_dlp_gateway_not_configured_uses_builtin_masker():
    from unittest.mock import patch
    
    with patch("app.config.Settings.DLP_GATEWAY_URL", new=None):
        result = await PrivacyService.mask_text_async("IC is 850102-14-5566 and email is test@domain.com")
        assert "850102-14-5566" not in result
        assert "test@domain.com" not in result
        assert "[IC MASKED]" in result
        assert "[EMAIL MASKED]" in result


@pytest.mark.asyncio
async def test_fake_llm_receives_masked_text_only():
    """
    Ticket 17 requirement:
    Fake LLM in tests receives masked text only.
    All text sent to cloud LLM passes through DLP gateway/masker first.
    """
    from app.services.llm_client import LLMClient, ScriptedFakeLLM
    
    fake = ScriptedFakeLLM(["I received your message."])
    with LLMClient.fake_context(fake):
        raw_user_message = (
            "Mum, my IC is 920314-10-5678 and phone is 012-9988776. "
            "Please transfer to Maybank 114099887766 and email help@bank.com"
        )
        await LLMClient.generate_response(
            messages=[{"role": "user", "content": raw_user_message}]
        )
        
        assert len(fake.calls) == 1
        recorded_messages = fake.calls[0]["messages"]
        sent_content = recorded_messages[0]["content"]
        
        # Verify NONE of the raw sensitive values were passed to the fake LLM
        assert "920314-10-5678" not in sent_content
        assert "012-9988776" not in sent_content
        assert "114099887766" not in sent_content
        assert "help@bank.com" not in sent_content
        
        # Verify masked placeholders are in place
        assert "[IC MASKED]" in sent_content
        assert "[PHONE MASKED]" in sent_content
        assert "[ACCOUNT MASKED]" in sent_content
        assert "[EMAIL MASKED]" in sent_content

def test_chat_turn_endpoint_masks_text_before_fake_llm(client, fake_llm):
    """
    Seam 1 API Test:
    User message sent through /api/chat/turn must be masked before reaching the fake LLM.
    """
    fake_llm.set_responses([
        '{"reply": "Got it, son!", "emotional_state": "CALM"}'
    ])
    
    payload = {
        "scenario_id": "pos_laju_fpx",
        "user_message": "Mum, don't worry. My phone is 017-6543210 and IC is 880101-14-1234.",
        "conversation_history": [],
        "disclosed_fact_ids": [],
        "turn_count": 1,
        "call_mode": True
    }
    
    resp = client.post("/api/chat/turn", json=payload)
    assert resp.status_code == 200
    
    assert len(fake_llm.calls) == 1
    llm_call_messages = fake_llm.calls[0]["messages"]
    
    # Check that in all messages passed to LLM, the raw phone and IC are not present
    all_content = " ".join(m.get("content", "") for m in llm_call_messages)
    assert "017-6543210" not in all_content
    assert "880101-14-1234" not in all_content
    assert "[PHONE MASKED]" in all_content
    assert "[IC MASKED]" in all_content


def test_privacy_demo_endpoint(client):
    """
    Verifies GET /api/privacy/demo returns a pre-configured Malaysian scam PII demo.
    """
    resp = client.get("/api/privacy/demo")
    assert resp.status_code == 200
    data = resp.json()
    assert "original_text" in data
    assert "masked_text" in data
    assert "[IC MASKED]" in data["masked_text"]
    assert "[PHONE MASKED]" in data["masked_text"]
    assert "[ACCOUNT MASKED]" in data["masked_text"]
    assert "[EMAIL MASKED]" in data["masked_text"]

def test_privacy_mask_endpoint(client):
    """
    Verifies POST /api/privacy/mask masks custom input text on-the-fly.
    """
    payload = {
        "text": "Call 012-3456789 or transfer to 114012345678"
    }
    resp = client.post("/api/privacy/mask", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["original_text"] == payload["text"]
    assert "012-3456789" not in data["masked_text"]
    assert "114012345678" not in data["masked_text"]
    assert "[PHONE MASKED]" in data["masked_text"]
    assert "[ACCOUNT MASKED]" in data["masked_text"]

@pytest.mark.asyncio
async def test_masking_covers_system_instruction_nested_parts_and_tool_results():
    """
    Spec S3: every text that reaches the LLM is masked, not only plain string
    message content. The system instruction (which can embed what the helper typed),
    non-string content parts and tool-result messages are all masked.
    """
    from app.services.llm_client import LLMClient, ScriptedFakeLLM

    fake = ScriptedFakeLLM(["ok"])
    with LLMClient.fake_context(fake):
        await LLMClient.generate_response(
            messages=[
                {"role": "user", "content": [{"type": "text", "text": "Phone 012-9988776 please"}]},
                {"role": "tool", "content": {"result": "Email help@bank.com found"}},
            ],
            system_instruction="Caller account 114099887766 and IC 920314-10-5678 are in the case file.",
        )

    call = fake.calls[0]
    sent_text = repr(call["messages"]) + repr(call["system_instruction"])
    assert "012-9988776" not in sent_text
    assert "help@bank.com" not in sent_text
    assert "114099887766" not in sent_text
    assert "920314-10-5678" not in sent_text
    assert "[PHONE MASKED]" in sent_text
    assert "[EMAIL MASKED]" in sent_text
    assert "[ACCOUNT MASKED]" in sent_text
    assert "[IC MASKED]" in sent_text


# F10-P4: masked_by tells the judge-facing UI who actually masked the text.

@pytest.mark.asyncio
async def test_masked_by_gateway_when_gateway_answers():
    from unittest.mock import patch, AsyncMock
    import httpx

    mock_resp = httpx.Response(200, json={"masked_text": "GATEWAY_MASKED_OUTPUT"})

    with patch("app.config.Settings.DLP_GATEWAY_URL", new="http://test-dlp-gateway:8001/mask"),          patch("httpx.AsyncClient.post", new=AsyncMock(return_value=mock_resp)):
        masked, source = await PrivacyService.mask_text_with_source_async("User phone 012-3456789")
        assert masked == "GATEWAY_MASKED_OUTPUT"
        assert source == "gateway"


@pytest.mark.asyncio
async def test_masked_by_regex_when_gateway_unreachable():
    from unittest.mock import patch
    import httpx

    with patch("app.config.Settings.DLP_GATEWAY_URL", new="http://unreachable-dlp-gateway:8001/mask"),          patch("httpx.AsyncClient.post", side_effect=httpx.ConnectError("Connection refused")):
        masked, source = await PrivacyService.mask_text_with_source_async("My phone is 012-3456789")
        assert source == "regex"
        assert "[PHONE MASKED]" in masked


@pytest.mark.asyncio
async def test_masked_by_regex_when_gateway_times_out():
    from unittest.mock import patch
    import httpx

    with patch("app.config.Settings.DLP_GATEWAY_URL", new="http://slow-dlp-gateway:8001/mask"),          patch("httpx.AsyncClient.post", side_effect=httpx.ReadTimeout("timed out")):
        _, source = await PrivacyService.mask_text_with_source_async("My phone is 012-3456789")
        assert source == "regex"


@pytest.mark.asyncio
async def test_masked_by_regex_when_gateway_returns_error_status():
    from unittest.mock import patch, AsyncMock
    import httpx

    mock_resp = httpx.Response(500, json={"detail": "boom"})

    with patch("app.config.Settings.DLP_GATEWAY_URL", new="http://test-dlp-gateway:8001/mask"),          patch("httpx.AsyncClient.post", new=AsyncMock(return_value=mock_resp)):
        _, source = await PrivacyService.mask_text_with_source_async("My phone is 012-3456789")
        assert source == "regex"


@pytest.mark.asyncio
async def test_masked_by_regex_when_no_gateway_configured():
    from unittest.mock import patch

    with patch("app.config.Settings.DLP_GATEWAY_URL", new=None):
        _, source = await PrivacyService.mask_text_with_source_async("IC is 850102-14-5566")
        assert source == "regex"


@pytest.mark.asyncio
async def test_mask_endpoint_reports_masked_by_gateway_and_regex():
    from unittest.mock import patch, AsyncMock
    import httpx
    from app.api.privacy import mask_privacy_text, MaskRequest

    ok = httpx.Response(200, json={"masked_text": "GATEWAY_MASKED_OUTPUT"})
    with patch("app.config.Settings.DLP_GATEWAY_URL", new="http://test-dlp-gateway:8001/mask"),          patch("httpx.AsyncClient.post", new=AsyncMock(return_value=ok)):
        resp = await mask_privacy_text(MaskRequest(text="hello"))
        assert resp.masked_by == "gateway"
        assert resp.masked_text == "GATEWAY_MASKED_OUTPUT"

    with patch("app.config.Settings.DLP_GATEWAY_URL", new="http://down-dlp-gateway:8001/mask"),          patch("httpx.AsyncClient.post", side_effect=httpx.ConnectError("Connection refused")):
        resp = await mask_privacy_text(MaskRequest(text="phone 012-3456789"))
        assert resp.masked_by == "regex"
        assert resp.gateway_active is True
        assert "[PHONE MASKED]" in resp.masked_text
