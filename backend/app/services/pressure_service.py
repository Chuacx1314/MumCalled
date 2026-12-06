"""
Scripted scammer pressure: timing and kind of each event come from the scenario (deterministic).
Only the wording is generated, once per event, by one LLM call. Any failure uses the scripted fallback.
"""
from typing import List, Dict, Any, Optional
from app.schemas.scenario import ScenarioDetail, PressureEvent
from app.schemas.call import CallState
from app.services.llm_client import LLMClient

WORDING_SYSTEM = """You write the exact text of ONE scam message that reaches a Malaysian mother's phone during a phone call with her child.
Rules:
- Output ONLY the message text. No quotes, no labels, no explanation.
- English with light Malaysian flavour. Maximum 45 words for an SMS, 80 words for an email body.
- Sound like a real scam: official-sounding, urgent, a deadline, no personal details beyond the scenario.
- If you include any URL, domain, email address, or attachment filename, ONLY use the exact ones provided in the message brief or allowed indicators list. Never invent new URLs, domains, or filenames.
- Never mention that it is a scam or a test."""


def _allowed_indicators(event: PressureEvent, scenario: ScenarioDetail) -> List[str]:
    """Collects known scenario/event domains, URLs, and filenames so wording stays grounded."""
    seen: List[str] = []

    def _add(val: Optional[str]) -> None:
        v = (val or "").strip()
        if v and v not in seen:
            seen.append(v)

    if "@" in (event.sender or ""):
        _add(event.sender)
        _add(event.sender.split("@", 1)[-1])

    for ev in getattr(scenario, "evidence", []) or []:
        truth = getattr(ev, "tool_truth", None) or {}
        if "domain_lookup" in truth and truth["domain_lookup"].get("domain"):
            _add(truth["domain_lookup"]["domain"])
        if "file_scan" in truth and truth["file_scan"].get("filename"):
            _add(truth["file_scan"]["filename"])

    return seen


def fallback_text(event: PressureEvent) -> str:
    return event.fallback_text


def _clean(raw: Any) -> str:
    if not isinstance(raw, str):
        return ""
    text = raw.strip().strip('"').strip("'").strip()
    return " ".join(text.split())


async def write_event_text(
    event: PressureEvent,
    scenario: ScenarioDetail,
    call_state: CallState,
    history: List[Dict[str, str]],
    header_api_key: Optional[str] = None,
    header_provider: Optional[str] = None,
    header_model: Optional[str] = None,
) -> str:
    """Return the wording for one event. Raises on LLM failure; the caller falls back."""
    escalate = bool(call_state.disclosed_facts) or any(
        getattr(e, "type", None) == "tool_rejected" for e in call_state.events
    )
    recent = "\n".join(f"{m.get('role', 'user')}: {m.get('content', '')}" for m in history[-6:]) or "(call just started)"
    tone = (
        "The helper has been doing well and Mum has started to see the truth, so push harder: more urgent and threatening."
        if escalate
        else "Keep the pressure steady and believable."
    )
    kind_label = {"sms": "SMS", "email": "email", "call_waiting": "incoming call notification"}[event.kind]
    subject_line = f"Subject: {event.subject}\n" if event.subject else ""
    indicators = _allowed_indicators(event, scenario)
    indicators_line = (
        f"Allowed domains/files if referenced (do not invent others): {', '.join(indicators)}\n"
        if indicators else ""
    )
    prompt = (
        f"Scenario: {scenario.incident_outline}\n\n"
        f"Message type: {kind_label}\n"
        f"Sender shown on the phone: {event.sender}\n"
        f"{subject_line}"
        f"{indicators_line}"
        f"What this message must achieve: {event.brief}\n"
        f"Tone: {tone}\n\n"
        f"Recent call transcript:\n{recent}\n\n"
        "Write the message text now."
    )
    raw = await LLMClient.generate_response(
        messages=[{"role": "user", "content": prompt}],
        system_instruction=WORDING_SYSTEM,
        temperature=0.8,
        max_output_tokens=160,
        header_api_key=header_api_key,
        header_provider=header_provider,
        header_model=header_model,
    )
    text = _clean(raw)
    if not text:
        raise ValueError("empty wording")
    return text
