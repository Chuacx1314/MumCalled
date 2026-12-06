import asyncio
import inspect
import os
import json
import ssl
import contextlib
from dataclasses import dataclass, field
from typing import List, Dict, Optional, Any, Union, Tuple
from app.config import resolve_llm_credentials

@dataclass
class ToolCall:
    """Represents a tool call invoked by an LLM."""
    name: str
    arguments: Dict[str, Any] = field(default_factory=dict)

    def __getitem__(self, item: str) -> Any:
        if item == "name":
            return self.name
        if item in ("arguments", "args"):
            return self.arguments
        raise KeyError(item)

    def get(self, item: str, default: Any = None) -> Any:
        if item == "name":
            return self.name
        if item in ("arguments", "args"):
            return self.arguments
        return default

class ToolCallList(list):
    """A list of ToolCall objects that optionally holds any accompanying message text."""
    def __init__(self, tool_calls: Optional[List[ToolCall]] = None, text: Optional[str] = None):
        super().__init__(tool_calls or [])
        self.text: Optional[str] = text

class ScriptedFakeLLM:
    """
    Scripted Fake LLM for deterministic tests without requiring real API keys.
    Can be loaded with a sequence of strings, ToolCall lists, or exceptions.
    """
    def __init__(
        self,
        responses: Optional[List[Union[str, List[ToolCall], List[Dict[str, Any]], Exception]]] = None
    ):
        self.responses: List[Any] = []
        if responses:
            self.set_responses(responses)
        self.calls: List[Dict[str, Any]] = []
        self.default_response: Union[str, List[ToolCall]] = "Default fake LLM response"

    def set_responses(
        self,
        responses: List[Union[str, List[ToolCall], List[Dict[str, Any]], Exception]]
    ) -> None:
        converted: List[Any] = []
        for r in responses:
            if isinstance(r, list):
                calls = []
                for item in r:
                    if isinstance(item, dict) and "name" in item:
                        calls.append(ToolCall(
                            name=item["name"],
                            arguments=item.get("arguments", item.get("args", {}))
                        ))
                    else:
                        calls.append(item)
                text_attr = getattr(r, "text", None)
                converted.append(ToolCallList(calls, text=text_attr))
            else:
                converted.append(r)
        self.responses = converted

    @property
    def last_call(self) -> Optional[Dict[str, Any]]:
        return self.calls[-1] if self.calls else None

    async def generate_response(self, **kwargs) -> Union[str, List[ToolCall]]:
        self.calls.append(kwargs)
        if not self.responses:
            return self.default_response
        next_resp = self.responses.pop(0)
        if isinstance(next_resp, Exception):
            raise next_resp
        return next_resp

class LLMClient:
    """
    Unified LLM wrapper supporting Google Gemini, OpenCode Zen, and OpenAI-compatible endpoints.
    Supports function calling / tool use and pluggable scripted fake LLMs for testing.
    """
    _fake: Optional[ScriptedFakeLLM] = None
    _ssl_context_cache: Optional[Tuple[Optional[str], ssl.SSLContext]] = None

    @classmethod
    def _get_ssl_context(cls) -> ssl.SSLContext:
        """
        Return a cached, fully verified SSLContext backed by the OS trust store
        (Windows/macOS/Linux system CAs) supplemented with certifi's CA bundle
        and optional SSL_CERT_FILE. Preserves CERT_REQUIRED and check_hostname=True.
        """
        ssl_cert_file = (os.getenv("SSL_CERT_FILE") or "").strip() or None
        if cls._ssl_context_cache is not None and cls._ssl_context_cache[0] == ssl_cert_file:
            return cls._ssl_context_cache[1]

        ctx = ssl.create_default_context()
        ctx.check_hostname = True
        ctx.verify_mode = ssl.CERT_REQUIRED
        try:
            import certifi
            cafile = certifi.where()
            if cafile and os.path.exists(cafile):
                ctx.load_verify_locations(cafile=cafile)
        except Exception:
            pass
        if ssl_cert_file and os.path.exists(ssl_cert_file):
            try:
                ctx.load_verify_locations(cafile=ssl_cert_file)
            except Exception:
                pass

        cls._ssl_context_cache = (ssl_cert_file, ctx)
        return ctx

    @classmethod
    def set_fake(cls, fake: Optional[ScriptedFakeLLM]) -> None:
        cls._fake = fake

    @classmethod
    def reset_fake(cls) -> None:
        cls._fake = None

    @classmethod
    @contextlib.contextmanager
    def fake_context(cls, fake_or_responses: Any = None):
        if isinstance(fake_or_responses, ScriptedFakeLLM):
            fake = fake_or_responses
        elif isinstance(fake_or_responses, list) or fake_or_responses is not None:
            fake = ScriptedFakeLLM(fake_or_responses)
        else:
            fake = ScriptedFakeLLM()
        old_fake = cls._fake
        cls.set_fake(fake)
        try:
            yield fake
        finally:
            cls.set_fake(old_fake)

    @classmethod
    async def generate_response(
        cls,
        messages: List[Dict[str, str]],
        system_instruction: str = "",
        temperature: float = 0.7,
        max_output_tokens: Optional[int] = None,
        response_format: Optional[str] = None,
        tools: Optional[List[Dict[str, Any]]] = None,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None,
        header_base_url: Optional[str] = None,
        for_authoring: bool = False,
        timeout: Optional[float] = None
    ) -> Union[str, List[ToolCall]]:
        from app.services.privacy import PrivacyService

        # DLP privacy masking: all text sent to LLM passes through DLP gateway / fallback masker first.
        # This covers the system instruction and every string inside message content, including
        # non-string parts and tool results (spec S3).
        async def _mask(value: Any) -> Any:
            if isinstance(value, str):
                return await PrivacyService.mask_text_async(value) if value else value
            if isinstance(value, list):
                return [await _mask(v) for v in value]
            if isinstance(value, dict):
                return {k: await _mask(v) for k, v in value.items()}
            return value

        masked_messages = []
        for m in messages:
            masked_messages.append({**m, "content": await _mask(m.get("content", ""))} if "content" in m else m)
        system_instruction = await _mask(system_instruction) if system_instruction else system_instruction

        if cls._fake is not None:
            return await cls._fake.generate_response(
                messages=masked_messages,
                system_instruction=system_instruction,
                temperature=temperature,
                max_output_tokens=max_output_tokens,
                response_format=response_format,
                tools=tools,
                header_api_key=header_api_key,
                header_provider=header_provider,
                header_model=header_model,
                header_base_url=header_base_url,
                for_authoring=for_authoring,
                timeout=timeout,
            )

        provider, api_key, model_name, base_url = resolve_llm_credentials(
            header_api_key=header_api_key,
            header_provider=header_provider,
            header_model=header_model,
            header_base_url=header_base_url,
            for_authoring=for_authoring
        )

        if not api_key:
            raise ValueError(
                f"No API Key configured for provider '{provider}'. Please set {provider.upper()}_API_KEY in backend/.env."
            )

        if provider == "gemini":
            return await cls._call_gemini(
                api_key=api_key,
                model_name=model_name or ("gemini-3.5-flash" if for_authoring else "gemini-3.5-flash-lite"),
                system_instruction=system_instruction,
                messages=masked_messages,
                temperature=temperature,
                max_output_tokens=max_output_tokens,
                response_format=response_format,
                tools=tools,
                for_authoring=for_authoring,
                timeout=timeout
            )
        else:
            return await cls._call_openai(
                api_key=api_key,
                model_name=model_name or ("gpt-4o" if for_authoring else "gpt-4o-mini"),
                system_instruction=system_instruction,
                messages=masked_messages,
                temperature=temperature,
                max_output_tokens=max_output_tokens,
                response_format=response_format,
                tools=tools,
                base_url=base_url,
                provider_name=provider,
                timeout=timeout
            )

    @classmethod
    async def _call_gemini(
        cls,
        api_key: str,
        model_name: str,
        system_instruction: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_output_tokens: Optional[int] = None,
        response_format: Optional[str] = None,
        tools: Optional[List[Dict[str, Any]]] = None,
        for_authoring: bool = False,
        timeout: Optional[float] = None
    ) -> Union[str, List[ToolCall]]:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=api_key)

            # Build Gemini content history
            formatted_contents = []
            for m in messages:
                role = "user" if m.get("role") in ["user", "system"] else "model"
                formatted_contents.append(
                    types.Content(
                        role=role,
                        parts=[types.Part.from_text(text=m.get("content", ""))]
                    )
                )

            config_kwargs: Dict[str, Any] = {
                "temperature": temperature,
                "max_output_tokens": max_output_tokens or 250,
                "system_instruction": system_instruction if system_instruction else None
            }
            if response_format == "json":
                config_kwargs["response_mime_type"] = "application/json"

            if tools:
                declarations = []
                for t in tools:
                    if isinstance(t, dict):
                        fn_info = t.get("function", t)
                        declarations.append(types.FunctionDeclaration(
                            name=fn_info.get("name"),
                            description=fn_info.get("description"),
                            parameters=fn_info.get("parameters")
                        ))
                    elif isinstance(t, types.FunctionDeclaration):
                        declarations.append(t)
                if declarations:
                    config_kwargs["tools"] = [types.Tool(function_declarations=declarations)]

            config = types.GenerateContentConfig(**config_kwargs)

            # Candidate 3.x model list with automatic fallbacks for 503/429
            candidate_models = [model_name]
            fallback_list = (
                ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.5-flash-lite"]
                if for_authoring
                else ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.8-flash"]
            )
            for fallback in fallback_list:
                if fallback not in candidate_models:
                    candidate_models.append(fallback)

            cand_timeout = timeout or (10.0 if for_authoring else 4.5)
            last_error = None
            for cand_model in candidate_models:
                try:
                    response = await asyncio.wait_for(
                        asyncio.to_thread(
                            client.models.generate_content,
                            model=cand_model,
                            contents=formatted_contents,
                            config=config
                        ),
                        timeout=cand_timeout
                    )
                    if response:
                        if getattr(response, "function_calls", None):
                            parsed_calls = []
                            for fc in response.function_calls:
                                args = dict(fc.args) if fc.args else {}
                                parsed_calls.append(ToolCall(name=fc.name or "", arguments=args))
                            text_content = None
                            try:
                                parts_text = []
                                for cand in (getattr(response, "candidates", []) or []):
                                    if cand.content and cand.content.parts:
                                        for p in cand.content.parts:
                                            if hasattr(p, "text") and p.text:
                                                parts_text.append(p.text)
                                if parts_text:
                                    text_content = "".join(parts_text).strip()
                            except Exception:
                                text_content = None
                            return ToolCallList(parsed_calls, text=text_content)
                        try:
                            if response.text:
                                return response.text.strip()
                        except Exception:
                            pass
                except Exception as cand_err:
                    last_error = cand_err
                    print(f"[LLMClient] Candidate {cand_model} failed/timed out: {cand_err}, trying next fallback...")
                    continue

            if last_error:
                raise last_error
            return "Aiyo boy ah, line very noisy I cannot hear you clearly... what you say ah?"

        except Exception as e:
            raise RuntimeError(f"Gemini API Error: {str(e)}")

    @classmethod
    def _is_transient_connection_error(cls, err: Exception) -> bool:
        """
        Return True for transient network/TLS connection errors (excluding timeouts)
        where a single fast retry on a fresh connection is safe and helpful.
        """
        try:
            from openai import APIConnectionError, APITimeoutError
            if isinstance(err, APITimeoutError):
                return False
            if isinstance(err, APIConnectionError):
                return True
        except Exception:
            pass
        try:
            import httpx
            if isinstance(err, (httpx.ConnectError, httpx.RemoteProtocolError)):
                return True
        except Exception:
            pass
        if isinstance(err, ConnectionError):
            return True
        return False

    @classmethod
    async def _close_client_safely(cls, client: Any) -> None:
        close_fn = getattr(client, "close", None)
        if callable(close_fn):
            try:
                closed = close_fn()
                if inspect.isawaitable(closed):
                    await closed
            except Exception:
                pass

    @classmethod
    async def _call_openai(
        cls,
        api_key: str,
        model_name: str,
        system_instruction: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_output_tokens: Optional[int] = None,
        response_format: Optional[str] = None,
        tools: Optional[List[Dict[str, Any]]] = None,
        base_url: Optional[str] = None,
        provider_name: str = "openai",
        timeout: Optional[float] = None
    ) -> Union[str, List[ToolCall]]:
        try:
            from openai import AsyncOpenAI

            resolved_base_url = base_url or os.getenv("OPENAI_BASE_URL")

            formatted_messages = []
            if system_instruction:
                instruction_text = system_instruction
                if response_format == "json" and "json" not in instruction_text.lower():
                    instruction_text += "\nRespond strictly in valid JSON format."
                formatted_messages.append({"role": "system", "content": instruction_text})

            for m in messages:
                role = m.get("role", "user")
                if role not in ["user", "assistant", "system"]:
                    role = "user"
                formatted_messages.append({"role": role, "content": m.get("content", "")})

            kwargs: Dict[str, Any] = {
                "model": model_name,
                "messages": formatted_messages,
                "temperature": temperature,
                "max_tokens": max_output_tokens or 250
            }
            if timeout is not None:
                kwargs["timeout"] = timeout
            if response_format == "json":
                kwargs["response_format"] = {"type": "json_object"}

            if tools:
                formatted_tools = []
                for t in tools:
                    if isinstance(t, dict):
                        if t.get("type") == "function":
                            formatted_tools.append(t)
                        else:
                            formatted_tools.append({
                                "type": "function",
                                "function": {
                                    "name": t.get("name"),
                                    "description": t.get("description", ""),
                                    "parameters": t.get("parameters", {})
                                }
                            })
                if formatted_tools:
                    kwargs["tools"] = formatted_tools

            import httpx

            ssl_ctx = cls._get_ssl_context()
            http_client_kwargs: Dict[str, Any] = {"verify": ssl_ctx}
            if timeout is not None:
                http_client_kwargs["timeout"] = timeout

            client_kwargs: Dict[str, Any] = {
                "api_key": api_key,
                "base_url": resolved_base_url if resolved_base_url else None,
                "max_retries": 0,
            }
            if timeout is not None:
                client_kwargs["timeout"] = timeout

            response = None
            max_attempts = 2  # initial attempt + 1 fast retry on transient connection errors
            for attempt in range(max_attempts):
                http_client = httpx.AsyncClient(**http_client_kwargs)
                client = AsyncOpenAI(**client_kwargs, http_client=http_client)
                try:
                    try:
                        response = await client.chat.completions.create(**kwargs)
                    except Exception as call_err:
                        # Fallback: some open-source models do not support response_format={"type": "json_object"}
                        if "response_format" in str(call_err).lower() and "response_format" in kwargs:
                            del kwargs["response_format"]
                            response = await client.chat.completions.create(**kwargs)
                        else:
                            raise call_err
                    break
                except Exception as attempt_err:
                    if attempt < max_attempts - 1 and cls._is_transient_connection_error(attempt_err):
                        await asyncio.sleep(0.25)
                        continue
                    raise attempt_err
                finally:
                    await cls._close_client_safely(client)
                    if not getattr(http_client, "is_closed", False):
                        try:
                            await http_client.aclose()
                        except Exception:
                            pass

            if response and response.choices:
                msg = response.choices[0].message
                if getattr(msg, "tool_calls", None):
                    parsed_calls = []
                    for tc in msg.tool_calls:
                        fn_name = tc.function.name
                        raw_args = tc.function.arguments
                        if isinstance(raw_args, str):
                            try:
                                args = json.loads(raw_args)
                            except Exception:
                                args = {"raw": raw_args}
                        else:
                            args = raw_args or {}
                        parsed_calls.append(ToolCall(name=fn_name, arguments=args))
                    text_content = msg.content.strip() if msg.content else None
                    return ToolCallList(parsed_calls, text=text_content)
                elif msg.content:
                    return msg.content.strip()

            return "Aiyo boy ah... what did you say just now? Line breaking up!"

        except Exception as e:
            raise RuntimeError(f"[{provider_name.upper()} API Error] {str(e)}")
