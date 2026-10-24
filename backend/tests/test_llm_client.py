import pytest
from unittest.mock import MagicMock, AsyncMock, patch
from app.services.llm_client import ToolCall, ToolCallList, ScriptedFakeLLM, LLMClient

@pytest.mark.asyncio
async def test_tool_call_data_structure():
    tc = ToolCall(name="reveal_fact", arguments={"fact_id": "fact_tac_disclosed"})
    assert tc.name == "reveal_fact"
    assert tc.arguments == {"fact_id": "fact_tac_disclosed"}
    # Dictionary access compatibility
    assert tc["name"] == "reveal_fact"
    assert tc["arguments"] == {"fact_id": "fact_tac_disclosed"}
    assert tc.get("name") == "reveal_fact"
    assert tc.get("nonexistent", "default") == "default"

@pytest.mark.asyncio
async def test_scripted_fake_llm_returns_text_and_tool_calls():
    fake = ScriptedFakeLLM([
        "Hello from fake LLM",
        [ToolCall(name="send_sms", arguments={"evidence_id": "sms_pos_laju"})]
    ])
    
    # First call returns text
    resp1 = await fake.generate_response(messages=[{"role": "user", "content": "hi"}])
    assert isinstance(resp1, str)
    assert resp1 == "Hello from fake LLM"

    # Second call returns list of tool calls
    resp2 = await fake.generate_response(messages=[{"role": "user", "content": "send evidence"}])
    assert isinstance(resp2, list)
    assert len(resp2) == 1
    assert resp2[0].name == "send_sms"
    assert resp2[0].arguments == {"evidence_id": "sms_pos_laju"}

    # Recorded calls
    assert len(fake.calls) == 2
    assert fake.calls[0]["messages"][0]["content"] == "hi"
    assert fake.calls[1]["messages"][0]["content"] == "send evidence"

@pytest.mark.asyncio
async def test_llm_client_delegates_to_fake_without_api_key():
    fake = ScriptedFakeLLM(["Scripted text response"])
    LLMClient.set_fake(fake)
    try:
        # No API key provided, should succeed by hitting fake
        resp = await LLMClient.generate_response(
            messages=[{"role": "user", "content": "hello"}],
            system_instruction="Be helpful",
            tools=[{"name": "reveal_fact", "description": "test"}]
        )
        assert resp == "Scripted text response"
        assert len(fake.calls) == 1
        assert fake.calls[0]["system_instruction"] == "Be helpful"
        assert fake.calls[0]["tools"] == [{"name": "reveal_fact", "description": "test"}]
    finally:
        LLMClient.reset_fake()

@pytest.mark.asyncio
async def test_llm_client_fake_context_manager():
    tool_calls = [ToolCall(name="reveal_fact", arguments={"fact_id": "fact_tac_disclosed"})]
    with LLMClient.fake_context([tool_calls]) as fake:
        resp = await LLMClient.generate_response(
            messages=[{"role": "user", "content": "what tac?"}]
        )
        assert isinstance(resp, list)
        assert resp[0].name == "reveal_fact"
        assert resp[0].arguments == {"fact_id": "fact_tac_disclosed"}
        assert fake.last_call["messages"][0]["content"] == "what tac?"

    # Context manager reset fake
    assert LLMClient._fake is None

@pytest.mark.asyncio
async def test_llm_client_fake_raises_exception():
    with LLMClient.fake_context([RuntimeError("Simulated LLM outage")]):
        with pytest.raises(RuntimeError, match="Simulated LLM outage"):
            await LLMClient.generate_response(messages=[{"role": "user", "content": "ping"}])

@pytest.mark.asyncio
async def test_call_gemini_returns_tool_calls_when_function_called():
    mock_client = MagicMock()
    mock_fc = MagicMock()
    mock_fc.name = "reveal_fact"
    mock_fc.args = {"fact_id": "fact_tac_disclosed"}

    mock_resp = MagicMock()
    mock_resp.function_calls = [mock_fc]
    mock_resp.text = None
    mock_client.models.generate_content.return_value = mock_resp

    with patch("google.genai.Client", return_value=mock_client):
        res = await LLMClient._call_gemini(
            api_key="fake-gemini-key",
            model_name="gemini-3.5-flash",
            system_instruction="Test system",
            messages=[{"role": "user", "content": "hello"}],
            temperature=0.7,
            tools=[{"name": "reveal_fact", "parameters": {}}]
        )

        assert isinstance(res, list)
        assert len(res) == 1
        assert res[0].name == "reveal_fact"
        assert res[0].arguments == {"fact_id": "fact_tac_disclosed"}

@pytest.mark.asyncio
async def test_call_gemini_returns_text_when_no_tool_called():
    mock_client = MagicMock()
    mock_resp = MagicMock()
    mock_resp.function_calls = None
    mock_resp.text = "Just a regular text reply from Gemini."
    mock_client.models.generate_content.return_value = mock_resp

    with patch("google.genai.Client", return_value=mock_client):
        res = await LLMClient._call_gemini(
            api_key="fake-gemini-key",
            model_name="gemini-3.5-flash",
            system_instruction="Test system",
            messages=[{"role": "user", "content": "hello"}],
            temperature=0.7
        )

        assert isinstance(res, str)
        assert res == "Just a regular text reply from Gemini."

@pytest.mark.asyncio
async def test_call_openai_returns_tool_calls_when_function_called():
    mock_async_client = MagicMock()

    mock_tool_call = MagicMock()
    mock_tool_call.function.name = "send_sms"
    mock_tool_call.function.arguments = '{"evidence_id": "sms_pos_laju"}'

    mock_msg = MagicMock()
    mock_msg.tool_calls = [mock_tool_call]
    mock_msg.content = "I sent you the SMS"

    mock_choice = MagicMock()
    mock_choice.message = mock_msg

    mock_resp = MagicMock()
    mock_resp.choices = [mock_choice]

    mock_async_client.chat.completions.create = AsyncMock(return_value=mock_resp)

    with patch("openai.AsyncOpenAI", return_value=mock_async_client):
        res = await LLMClient._call_openai(
            api_key="fake-openai-key",
            model_name="gpt-4o",
            system_instruction="Test system",
            messages=[{"role": "user", "content": "send it"}],
            temperature=0.7,
            tools=[{"name": "send_sms", "parameters": {}}]
        )

        assert isinstance(res, list)
        assert len(res) == 1
        assert res[0].name == "send_sms"
        assert res[0].arguments == {"evidence_id": "sms_pos_laju"}
        assert getattr(res, "text", None) == "I sent you the SMS"

@pytest.mark.asyncio
async def test_call_openai_returns_text_when_no_tool_called():
    mock_async_client = MagicMock()

    mock_msg = MagicMock()
    mock_msg.tool_calls = None
    mock_msg.content = "Plain text response from OpenAI."

    mock_choice = MagicMock()
    mock_choice.message = mock_msg

    mock_resp = MagicMock()
    mock_resp.choices = [mock_choice]

    mock_async_client.chat.completions.create = AsyncMock(return_value=mock_resp)

    with patch("openai.AsyncOpenAI", return_value=mock_async_client):
        res = await LLMClient._call_openai(
            api_key="fake-openai-key",
            model_name="gpt-4o",
            system_instruction="Test system",
            messages=[{"role": "user", "content": "hi"}],
            temperature=0.7
        )

        assert isinstance(res, str)
        assert res == "Plain text response from OpenAI."
