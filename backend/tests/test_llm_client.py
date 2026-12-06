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


@pytest.mark.asyncio
async def test_call_openai_forwards_timeout_and_closes_client():
    mock_async_client = MagicMock()
    mock_msg = MagicMock(tool_calls=None, content="Timed response")
    mock_resp = MagicMock(choices=[MagicMock(message=mock_msg)])
    mock_async_client.chat.completions.create = AsyncMock(return_value=mock_resp)
    mock_async_client.close = AsyncMock()

    with patch("openai.AsyncOpenAI", return_value=mock_async_client) as mock_ctor:
        res = await LLMClient._call_openai(
            api_key="fake-openai-key",
            model_name="deepseek-chat",
            system_instruction="Test system",
            messages=[{"role": "user", "content": "hi"}],
            temperature=0.2,
            max_output_tokens=1500,
            timeout=12.5,
        )

    assert res == "Timed response"
    assert mock_ctor.call_args.kwargs["timeout"] == 12.5
    assert mock_ctor.call_args.kwargs["max_retries"] == 0
    create_kwargs = mock_async_client.chat.completions.create.call_args.kwargs
    assert create_kwargs["timeout"] == 12.5
    assert create_kwargs["max_tokens"] == 1500
    mock_async_client.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_call_openai_retries_once_on_transient_connection_error():
    import httpx
    from openai import APIConnectionError

    req = httpx.Request("POST", "https://api.deepseek.com/chat/completions")
    conn_err = APIConnectionError(request=req)

    mock_msg = MagicMock(tool_calls=None, content="Recovered on retry")
    mock_resp = MagicMock(choices=[MagicMock(message=mock_msg)])

    client1 = MagicMock()
    client1.chat.completions.create = AsyncMock(side_effect=conn_err)
    client1.close = AsyncMock()

    client2 = MagicMock()
    client2.chat.completions.create = AsyncMock(return_value=mock_resp)
    client2.close = AsyncMock()

    with patch("openai.AsyncOpenAI", side_effect=[client1, client2]) as mock_ctor, \
         patch("app.services.llm_client.asyncio.sleep", new=AsyncMock()) as mock_sleep:
        res = await LLMClient._call_openai(
            api_key="fake-key",
            model_name="deepseek-chat",
            system_instruction="Test",
            messages=[{"role": "user", "content": "hi"}],
            temperature=0.2,
            timeout=10.0,
        )

    assert res == "Recovered on retry"
    assert mock_ctor.call_count == 2
    mock_sleep.assert_awaited_once()
    client1.close.assert_awaited_once()
    client2.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_call_openai_retries_at_most_once_on_persistent_connect_error():
    import httpx

    connect_err = httpx.ConnectError("TLS handshake hiccup")
    client1 = MagicMock()
    client1.chat.completions.create = AsyncMock(side_effect=connect_err)
    client1.close = AsyncMock()

    client2 = MagicMock()
    client2.chat.completions.create = AsyncMock(side_effect=connect_err)
    client2.close = AsyncMock()

    with patch("openai.AsyncOpenAI", side_effect=[client1, client2]) as mock_ctor, \
         patch("app.services.llm_client.asyncio.sleep", new=AsyncMock()):
        with pytest.raises(RuntimeError, match="OPENAI API Error"):
            await LLMClient._call_openai(
                api_key="fake-key",
                model_name="deepseek-chat",
                system_instruction="Test",
                messages=[{"role": "user", "content": "hi"}],
                temperature=0.2,
                timeout=10.0,
            )

    assert mock_ctor.call_count == 2
    client1.close.assert_awaited_once()
    client2.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_call_openai_does_not_retry_on_timeout_error():
    import httpx
    from openai import APITimeoutError

    req = httpx.Request("POST", "https://api.deepseek.com/chat/completions")
    timeout_err = APITimeoutError(request=req)

    mock_client = MagicMock()
    mock_client.chat.completions.create = AsyncMock(side_effect=timeout_err)
    mock_client.close = AsyncMock()

    with patch("openai.AsyncOpenAI", return_value=mock_client) as mock_ctor, \
         patch("app.services.llm_client.asyncio.sleep", new=AsyncMock()) as mock_sleep:
        with pytest.raises(RuntimeError, match="OPENAI API Error"):
            await LLMClient._call_openai(
                api_key="fake-key",
                model_name="deepseek-chat",
                system_instruction="Test",
                messages=[{"role": "user", "content": "hi"}],
                temperature=0.2,
                timeout=5.0,
            )

    assert mock_ctor.call_count == 1
    mock_sleep.assert_not_awaited()
    mock_client.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_call_openai_uses_verified_system_ca_http_client():
    import ssl
    import httpx

    mock_async_client = MagicMock()
    mock_msg = MagicMock(tool_calls=None, content="Verified TLS reply")
    mock_resp = MagicMock(choices=[MagicMock(message=mock_msg)])
    mock_async_client.chat.completions.create = AsyncMock(return_value=mock_resp)
    mock_async_client.close = AsyncMock()

    with patch("openai.AsyncOpenAI", return_value=mock_async_client) as mock_ctor:
        res = await LLMClient._call_openai(
            api_key="fake-openai-key",
            model_name="deepseek-chat",
            system_instruction="Test system",
            messages=[{"role": "user", "content": "hi"}],
            temperature=0.2,
            timeout=10.0,
        )

    assert res == "Verified TLS reply"
    http_client = mock_ctor.call_args.kwargs.get("http_client")
    assert isinstance(http_client, httpx.AsyncClient)
    # Cleaned up in finally even when AsyncOpenAI is mocked
    assert http_client.is_closed is True

    ssl_ctx = http_client._transport._pool._ssl_context
    assert isinstance(ssl_ctx, ssl.SSLContext)
    assert ssl_ctx.verify_mode == ssl.CERT_REQUIRED
    assert ssl_ctx.check_hostname is True
    assert ssl_ctx is LLMClient._get_ssl_context()
