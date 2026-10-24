import re
from typing import Optional, Dict, Any, List, Tuple

class PrivacyService:
    """
    Privacy masking service ensuring all personal identifying information (PII)
    is redacted before sending to any cloud LLM.
    
    Protects Malaysian user data:
    1. Malaysian NRIC / IC numbers
    2. Phone numbers (mobile & landlines)
    3. Bank account numbers
    4. Email addresses
    """

    EMAIL_PATTERN = re.compile(
        r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b'
    )

    # Malaysian IC: 6 digits (YYMMDD) - 2 digits (PB) - 4 digits (e.g. 850102-14-5566 or with space/bare)
    IC_PATTERN = re.compile(
        r'\b\d{6}[-\s]\d{2}[-\s]\d{4}\b'
    )
    # IC with explicit prefix or 12 continuous digits with valid date pattern
    IC_PREFIX_PATTERN = re.compile(
        r'(?i)\b(?:ic|nric|mykad|kp)[\s:#]*(\d{12})\b'
    )

    # Phone: Malaysian formats (+601x, 01x, 03-, +603-, etc.)
    PHONE_PATTERN = re.compile(
        r'\b(?:\+?60[- ]?|0)(?:1[0-46-9][- ]?\d{3,4}[- ]?\d{4}|1[0-46-9][- ]?\d{7,8}|[3-9][- ]?\d{7,8})\b'
    )

    # Bank Account numbers: 10 to 16 digits, or preceded by 'account' / 'acc' / 'bank'
    ACCOUNT_KEYWORD_PATTERN = re.compile(
        r'(?i)\b(?:account|acc|acct|bank\s*acc(?:ount)?)(?:\s*(?:no\.?|number))?[\s:#]*(\d{7,18})\b'
    )
    # Standalone 10 to 16 digits (excluding numbers already masked)
    ACCOUNT_STANDALONE_PATTERN = re.compile(
        r'\b\d{10,16}\b'
    )
    # Card / chunked account formats: 1234-5678-9012
    ACCOUNT_CHUNKED_PATTERN = re.compile(
        r'\b\d{4}[-\s]\d{4}[-\s]\d{4}(?:[-\s]\d{4})?\b'
    )

    @classmethod
    def fallback_mask(cls, text: str) -> str:
        """
        Built-in deterministic regex masker.
        Covers email, IC, phone, and bank account numbers.
        """
        if not text:
            return ""

        result = text

        # 1. Email masking
        result = cls.EMAIL_PATTERN.sub("[EMAIL MASKED]", result)

        # 2. IC masking
        result = cls.IC_PATTERN.sub("[IC MASKED]", result)
        result = cls.IC_PREFIX_PATTERN.sub(lambda m: m.group(0).replace(m.group(1), "[IC MASKED]"), result)

        # 3. Phone masking
        result = cls.PHONE_PATTERN.sub("[PHONE MASKED]", result)

        # 4. Bank account masking
        # First keyword-based accounts
        result = cls.ACCOUNT_KEYWORD_PATTERN.sub(lambda m: m.group(0).replace(m.group(1), "[ACCOUNT MASKED]"), result)
        # Next chunked accounts
        result = cls.ACCOUNT_CHUNKED_PATTERN.sub("[ACCOUNT MASKED]", result)
        # Next standalone 10-16 digit numbers
        result = cls.ACCOUNT_STANDALONE_PATTERN.sub("[ACCOUNT MASKED]", result)

        return result

    @classmethod
    async def mask_text_with_source_async(cls, text: str) -> Tuple[str, str]:
        """
        Same as mask_text_async, but also reports who produced the output:
        "gateway" only when the DLP gateway answered and its output was used,
        otherwise "regex" (no gateway set, gateway error/timeout, or empty text).
        """
        if not text:
            return "", "regex"

        from app.config import settings
        gateway_url = settings.DLP_GATEWAY_URL

        if gateway_url:
            try:
                import httpx
                async with httpx.AsyncClient(timeout=1.0) as client:
                    resp = await client.post(gateway_url, json={"text": text})
                    if resp.status_code == 200:
                        data = resp.json()
                        masked = data.get("masked_text", data.get("text"))
                        if masked is not None:
                            return str(masked), "gateway"
            except Exception:
                # Gateway unreachable: fall through to fallback_mask
                pass

        return cls.fallback_mask(text), "regex"

    @classmethod
    async def mask_text_async(cls, text: str) -> str:
        """
        Masks personal data before sending to any cloud LLM.
        First attempts to pass text through the DLP gateway if configured;
        if the gateway is unreachable or fails, falls back to the built-in regex masker.
        """
        masked, _ = await cls.mask_text_with_source_async(text)
        return masked
