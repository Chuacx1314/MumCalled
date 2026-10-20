import os
from typing import List, Dict, Optional, Any
from app.config import resolve_llm_credentials

class LLMClient:
    """
    Unified LLM wrapper supporting Google Gemini, OpenCode Zen, and OpenAI-compatible endpoints.
    Zero-DB stateless execution with .env dynamic hot-reloading.
    """
    
    @staticmethod
    async def generate_response(
        messages: List[Dict[str, str]],
        system_instruction: str = "",
        temperature: float = 0.7,
        max_output_tokens: Optional[int] = None,
        response_format: Optional[str] = None,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None,
        header_base_url: Optional[str] = None,
        for_authoring: bool = False
    ) -> str:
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
            return await LLMClient._call_gemini(
                api_key=api_key,
                model_name=model_name or ("gemini-3.5-flash" if for_authoring else "gemini-3.5-flash-lite"),
                system_instruction=system_instruction,
                messages=messages,
                temperature=temperature,
                max_output_tokens=max_output_tokens,
                response_format=response_format,
                for_authoring=for_authoring
            )
        else:
            return await LLMClient._call_openai(
                api_key=api_key,
                model_name=model_name or ("gpt-4o" if for_authoring else "gpt-4o-mini"),
                system_instruction=system_instruction,
                messages=messages,
                temperature=temperature,
                max_output_tokens=max_output_tokens,
                response_format=response_format,
                base_url=base_url,
                provider_name=provider
            )

    @staticmethod
    async def _call_gemini(
        api_key: str,
        model_name: str,
        system_instruction: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_output_tokens: Optional[int] = None,
        response_format: Optional[str] = None,
        for_authoring: bool = False
    ) -> str:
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

            config_kwargs = {
                "temperature": temperature,
                "max_output_tokens": max_output_tokens or 250,
                "system_instruction": system_instruction if system_instruction else None
            }
            if response_format == "json":
                config_kwargs["response_mime_type"] = "application/json"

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

            last_error = None
            for cand_model in candidate_models:
                try:
                    response = client.models.generate_content(
                        model=cand_model,
                        contents=formatted_contents,
                        config=config
                    )
                    if response and response.text:
                        return response.text.strip()
                except Exception as cand_err:
                    last_error = cand_err
                    print(f"[LLMClient] Candidate {cand_model} failed: {cand_err}, trying next fallback...")
                    continue

            if last_error:
                raise last_error
            return "Aiyo boy ah, line very noisy I cannot hear you clearly... what you say ah?"

        except Exception as e:
            raise RuntimeError(f"Gemini API Error: {str(e)}")

    @staticmethod
    async def _call_openai(
        api_key: str,
        model_name: str,
        system_instruction: str,
        messages: List[Dict[str, str]],
        temperature: float,
        max_output_tokens: Optional[int] = None,
        response_format: Optional[str] = None,
        base_url: Optional[str] = None,
        provider_name: str = "openai"
    ) -> str:
        try:
            from openai import AsyncOpenAI

            resolved_base_url = base_url or os.getenv("OPENAI_BASE_URL")
            client = AsyncOpenAI(api_key=api_key, base_url=resolved_base_url if resolved_base_url else None)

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
            if response_format == "json":
                kwargs["response_format"] = {"type": "json_object"}

            try:
                response = await client.chat.completions.create(**kwargs)
            except Exception as call_err:
                # Fallback: some open-source models do not support response_format={"type": "json_object"}
                if "response_format" in str(call_err).lower() and "response_format" in kwargs:
                    del kwargs["response_format"]
                    response = await client.chat.completions.create(**kwargs)
                else:
                    raise call_err

            if response.choices and response.choices[0].message.content:
                return response.choices[0].message.content.strip()
            return "Aiyo boy ah... what did you say just now? Line breaking up!"

        except Exception as e:
            raise RuntimeError(f"[{provider_name.upper()} API Error] {str(e)}")
