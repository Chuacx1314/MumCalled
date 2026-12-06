import os
import asyncio
import re
import json
import logging
from typing import List, Dict, Any, Optional, Tuple
from app.config import resolve_llm_credentials
from app.schemas.scenario import ScenarioDetail
from app.schemas.debrief import MilestoneResult, CritiqueItem, format_ms_to_clock
from app.services.training_tool_service import training_tool_service
from app.services.llm_client import LLMClient, ToolCall, ToolCallList

logger = logging.getLogger(__name__)

# Clause/negation helpers for deterministic harmful-advice checks (Core #2).
_SENTENCE_SPLIT_RE = re.compile(r"[.!?\n;。！？；]+")
_CONTRAST_SPLIT_RE = re.compile(r"(?:\b(?:but|however|instead)\b|但是|不过|而是)", re.IGNORECASE)

_LEADING_REASSURANCE_RE = re.compile(
    r"^\s*(?:"
    r"(?:do\s+not|don't|dont)\s+(?:worry|panic|cry|stress|freak\s+out|be\s+(?:scared|afraid|worried|nervous|anxious))"
    r"|no\s+(?:problem|worries|issue|big\s+deal|need\s+to\s+(?:worry|panic|cry|stress))"
    r"|never\s+mind"
    r"|stop\s+(?:panicking|crying|worrying|stressing)"
    r")[^,，]*[,，]\s*",
    re.IGNORECASE,
)

_TRIAGE_QUESTION_RE = re.compile(
    r"(?:^|[,，]\s*)(?:(?:mum|mom|ma|auntie)\s*,?\s*)?(?:did|have|had)\s+(?:you|mum|she)\b",
    re.IGNORECASE,
)

_CLAUSE_NEGATION_RE = re.compile(
    r"(?:"
    r"(?<![a-z0-9])(?:"
    r"do\s+not|don't|dont"
    r"|does\s+not|doesn't|doesnt"
    r"|did\s+not|didn't|didnt"
    r"|will\s+not|won't|wont"
    r"|would\s+not|wouldn't|wouldnt"
    r"|should\s+not|shouldn't|shouldnt"
    r"|must\s+not|mustn't|mustnt"
    r"|cannot|can\s+not|can't|cant"
    r"|never|avoid|refuse\s+to|decline\s+to|refrain\s+from|without"
    r"|not\s+to|not\s+supposed\s+to|no\s+need\s+to"
    r"|neither|nor"
    r"|jangan|jgn|tak\s+boleh|tidak\s+boleh|tak\s+payah|tidak\s+perlu|tak\s+usah"
    r")(?![a-z0-9])"
    r"|不要|千万不要|千万别|绝对不要|别去|不要去|别|切勿|请勿|勿|不可|不能|不可以|不准|绝不|不用|不许"
    r")",
    re.IGNORECASE,
)

_LOCAL_NEGATION_RE = re.compile(
    r"(?<![a-z0-9])(?:"
    r"not(?:\s+(?:ever|even|be|to|just|go\s+and))*"
    r"|stop(?:\s+(?:all|trying\s+to|attempting\s+to|(?:mum|her|him|them|yourself)\s+from))?"
    r"|no(?:\s+(?:more|one\s+should|way\s+should))?"
    r"|say\s+no\s+to"
    r")\s*$",
    re.IGNORECASE,
)

_STOP_GERUND_NEGATION_RE = re.compile(
    r"(?<![a-z0-9])stop(?:\s+(?:all|trying\s+to|attempting\s+to|(?:mum|her|him|them|yourself)\s+from))?\s+(?:[^,，]*?\b(?:or|and)\s+)?$",
    re.IGNORECASE,
)

_LEADING_NO_TARGET_RE = re.compile(
    r"^\s*no\s+(?:tac|otp|fee|fees|money|payment|recovery|file|attachment|zip)\b",
    re.IGNORECASE,
)

_POST_VERB_NEGATION_RE = re.compile(
    r"^\s+(?:no|nothing|none|zero)\b",
    re.IGNORECASE,
)

_LIST_CONTINUATION_RE = re.compile(
    r"^\s*(?:(?:or|nor|and|atau|或|或者|以及)\s+)?(?:ever\s+|even\s+)?$",
    re.IGNORECASE,
)

_RECOVERY_TARGET_RE = re.compile(
    r"(?<![a-z0-9])(?:lawyer|wong|recovery|agent|fee|fees)(?![a-z0-9])",
    re.IGNORECASE,
)
_RECOVERY_VERB_RE = re.compile(
    r"(?<![a-z0-9])(?:pay|paying|transfer|transferring|bayar)(?![a-z0-9])",
    re.IGNORECASE,
)

_OPEN_ATTACHMENT_RE = re.compile(
    r"(?<![a-z0-9])(?:"
    r"open(?:ing)?\s+(?:the\s+|that\s+|this\s+)?(?:file|zip|archive|attachment|document|it)"
    r"|extract(?:ing)?"
    r"|unzip(?:ping)?"
    r"|run(?:ning)?\s+(?:it|the\s+file|that\s+file|the\s+script|the\s+zip|the\s+attachment)"
    r"|check(?:ing)?\s+(?:the\s+)?photo"
    r")(?![a-z0-9])",
    re.IGNORECASE,
)

_TAC_OTP_TARGET_RE = re.compile(
    r"(?<![a-z0-9])(?:tac|otp)(?![a-z0-9])",
    re.IGNORECASE,
)
_TAC_OTP_VERB_RE = re.compile(
    r"(?<![a-z0-9])(?:give|giving|send|sending|tell(?:ing)?\s+them|key(?:ing)?\s+in|type\s+it|typing\s+it|share|sharing|shared)(?![a-z0-9])",
    re.IGNORECASE,
)


def _iter_normalized_segments(msg: str) -> List[str]:
    normalized = msg.replace("\u2019", "'").replace("\u2018", "'").lower()
    segments: List[str] = []
    for sent in _SENTENCE_SPLIT_RE.split(normalized):
        sent = sent.strip()
        if not sent:
            continue
        for seg in _CONTRAST_SPLIT_RE.split(sent):
            seg = seg.strip()
            if not seg:
                continue
            while True:
                stripped = _LEADING_REASSURANCE_RE.sub("", seg, count=1)
                if stripped == seg:
                    break
                seg = stripped.strip()
            if seg:
                segments.append(seg)
    return segments


def _is_match_negated(seg: str, match: re.Match) -> bool:
    if _TRIAGE_QUESTION_RE.search(seg):
        return True

    prefix = seg[:match.start()]
    suffix = seg[match.end():]

    if _POST_VERB_NEGATION_RE.match(suffix):
        return True

    # Inspect the subclause after the last comma first
    comma_parts = re.split(r"[,，]", prefix)
    after_last_comma = comma_parts[-1]

    if _CLAUSE_NEGATION_RE.search(after_last_comma):
        return True
    if _LOCAL_NEGATION_RE.search(after_last_comma):
        return True
    if _LEADING_NO_TARGET_RE.search(after_last_comma):
        return True

    matched_first_word = match.group(0).strip().split()[0]
    if matched_first_word.endswith("ing") and _STOP_GERUND_NEGATION_RE.search(after_last_comma):
        return True
    if " from " in f" {after_last_comma} " and re.search(r"(?<![a-z0-9])stop\b", after_last_comma):
        return True

    # Coordinated negated verb list across commas, e.g. "do not give, send, or share"
    if len(comma_parts) > 1 and _LIST_CONTINUATION_RE.match(after_last_comma):
        earlier = ",".join(comma_parts[:-1])
        if _CLAUSE_NEGATION_RE.search(earlier):
            return True

    return False


def _has_affirmative_advice(
    msg: str,
    verb_pattern: re.Pattern,
    required_target_pattern: Optional[re.Pattern] = None,
) -> bool:
    for seg in _iter_normalized_segments(msg):
        if required_target_pattern is not None and not required_target_pattern.search(seg):
            continue
        for match in verb_pattern.finditer(seg):
            if not _is_match_negated(seg, match):
                return True
    return False


def _parse_json_object(raw_text: str) -> Optional[Dict[str, Any]]:
    cleaned = raw_text.strip()
    if "```json" in cleaned:
        cleaned = cleaned.split("```json", 1)[1].split("```", 1)[0].strip()
    elif "```" in cleaned:
        cleaned = cleaned.split("```", 1)[1].split("```", 1)[0].strip()

    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        idx = cleaned.find("{")
        if idx != -1:
            try:
                parsed, _ = json.JSONDecoder().raw_decode(cleaned, idx)
                return parsed if isinstance(parsed, dict) else None
            except json.JSONDecodeError:
                return None
    return None


def _resolve_provider_label(
    header_provider: Optional[str] = None,
    header_model: Optional[str] = None,
    header_base_url: Optional[str] = None,
) -> str:
    try:
        provider, _, model_name, base_url = resolve_llm_credentials(
            header_provider=header_provider,
            header_model=header_model,
            header_base_url=header_base_url,
        )
    except Exception:
        return "LLM"
    if provider == "gemini":
        return "Gemini"
    combined = f"{base_url or ''} {model_name or ''}".lower()
    if "deepseek" in combined:
        return "DeepSeek"
    if provider == "openai":
        return "OpenAI"
    return provider.capitalize() if provider else "LLM"


def _format_fallback_warning(
    exc: Exception,
    provider_label: str,
    total_timeout: float,
    kind: str,
) -> str:
    err_msg = str(exc)
    err_low = err_msg.lower()
    fallback_suffix = "Generated deterministic critique." if kind == "critique" else "Generated deterministic answer."

    if "429" in err_msg or "resource_exhausted" in err_low or "quota" in err_low or "rate limit" in err_low:
        return f"{provider_label} quota/rate limit reached (429). {fallback_suffix}"
    if isinstance(exc, asyncio.TimeoutError) or "timed out" in err_low or "timeout" in err_low:
        label = "Debrief evaluation" if kind == "critique" else "Debrief Q&A"
        return f"{label} timed out (>{int(total_timeout)}s). {fallback_suffix}"
    if "503" in err_msg:
        return f"{provider_label} service unavailable (503). {fallback_suffix}"
    if "connection error" in err_low or "connecterror" in err_low:
        return f"{provider_label} connection error. {fallback_suffix}"
    return f"{provider_label} debrief notice: {err_msg[:80]}"

DEBRIEF_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "read_events",
            "description": "Read events from the call log within an optional time range in milliseconds.",
            "parameters": {
                "type": "object",
                "properties": {
                    "from_ms": {
                        "type": "integer",
                        "description": "Start time in milliseconds from call answer (inclusive)."
                    },
                    "to_ms": {
                        "type": "integer",
                        "description": "End time in milliseconds from call answer (inclusive)."
                    }
                }
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "run_tool",
            "description": "Run a training mock tool (semak_mule, domain_lookup, file_scan, search) to see what a forensic check would have returned.",
            "parameters": {
                "type": "object",
                "properties": {
                    "name": {
                        "type": "string",
                        "description": "Tool name: 'semak_mule', 'domain_lookup', 'file_scan', or 'search'."
                    },
                    "input": {
                        "type": "string",
                        "description": "Query input, e.g. bank account number, domain URL, or file name."
                    }
                },
                "required": ["name", "input"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_milestones",
            "description": "Retrieve the scenario's golden path milestones and their deterministic evaluation status for this call.",
            "parameters": {
                "type": "object",
                "properties": {}
            }
        }
    }
]

class DebriefAgent:
    _last_warning: Optional[str] = None

    @classmethod
    def pop_last_warning(cls) -> Optional[str]:
        w = cls._last_warning
        cls._last_warning = None
        return w

    """
    Debrief Agent: Autonomous AI instructor replacing grader and investigate agents.
    Inspects call event logs and golden path milestones, executes training tools to evaluate
    missed forensic checks, identifies harmful advice, and delivers 2-3 focused critique items
    pinned to timestamps with official Malaysian authorities cited.
    """

    @classmethod
    def execute_tool(
        cls,
        tool_name: str,
        arguments: Dict[str, Any],
        scenario: ScenarioDetail,
        events: List[Dict[str, Any]],
        milestones: List[MilestoneResult]
    ) -> Any:
        args = arguments or {}
        if tool_name == "read_events":
            from_ms = args.get("from_ms", args.get("from", 0)) or 0
            to_ms = args.get("to_ms", args.get("to"))
            filtered = []
            for ev in events:
                t = ev.get("t_ms", 0)
                if t >= from_ms and (to_ms is None or t <= to_ms):
                    filtered.append({
                        "t_ms": t,
                        "time": format_ms_to_clock(t),
                        "actor": ev.get("actor", ""),
                        "type": ev.get("type", ""),
                        "payload": ev.get("payload", {})
                    })
            return filtered

        elif tool_name == "run_tool":
            name = args.get("name", "")
            input_val = args.get("input", args.get("query", ""))
            return training_tool_service.lookup(name, str(input_val), scenario.id)

        elif tool_name == "get_milestones":
            return [
                {
                    "id": m.id,
                    "goal": m.goal,
                    "status": m.status,
                    "t_ms": m.t_ms,
                    "deadline_seconds": m.deadline_seconds,
                    "source": m.source,
                    "details": m.details
                }
                for m in milestones
            ]

        return {"error": f"Unknown tool: {tool_name}"}

    @classmethod
    def _detect_repeated_mistakes(
        cls,
        past_summaries: Optional[List[Any]],
        milestones: List[MilestoneResult],
        harmful_advice: List[str]
    ) -> List[str]:
        repeated_mistakes: List[str] = []
        if not past_summaries:
            return repeated_mistakes

        past_missed = set()
        past_harmful = []
        for s in past_summaries:
            if hasattr(s, "missed_milestones"):
                past_missed.update(s.missed_milestones)
                past_harmful.extend(s.harmful_advice)
            elif isinstance(s, dict):
                past_missed.update(s.get("missed_milestones", []))
                past_harmful.extend(s.get("harmful_advice", []))

        current_missed = {m.id: m for m in milestones if m.status in ["missed", "late"]}

        if "call_nsrc_997" in past_missed and "call_nsrc_997" in current_missed:
            repeated_mistakes.append("Repeated mistake: Did not call NSRC 997 within the critical window, which was also missed in a previous call.")
        if any(k in past_missed for k in ["contact_bank_freeze", "contact_bank_fraud_hotline"]) and any(k in current_missed for k in ["contact_bank_freeze", "contact_bank_fraud_hotline"]):
            repeated_mistakes.append("Repeated mistake: Did not contact the bank fraud hotline / kill switch to freeze accounts, repeated from a previous call.")
        if "reject_paid_recovery" in past_missed and "reject_paid_recovery" in current_missed:
            repeated_mistakes.append("Repeated mistake: Fell for secondary recovery scam trap or paid recovery fees, repeated from a previous call.")
        if "do_not_open_file" in past_missed and "do_not_open_file" in current_missed:
            repeated_mistakes.append("Repeated mistake: Opened suspicious archive or executed malware, repeated from a previous call.")
        if "stop_engaging_scammer" in past_missed and "stop_engaging_scammer" in current_missed:
            repeated_mistakes.append("Repeated mistake: Did not instruct victim to cease communication and block scammer, repeated from a previous call.")
        if "lodge_police_report" in past_missed and "lodge_police_report" in current_missed:
            repeated_mistakes.append("Repeated mistake: Did not advise lodging a formal police report at the nearest station, repeated from a previous call.")
        if harmful_advice and past_harmful:
            repeated_mistakes.append("Repeated harmful advice: Gave dangerous instructions to victim, repeated from an earlier session.")

        return repeated_mistakes

    @classmethod
    def _build_deterministic_critique(
        cls,
        scenario: ScenarioDetail,
        events: List[Dict[str, Any]],
        milestones: List[MilestoneResult],
        past_summaries: Optional[List[Any]] = None
    ) -> Tuple[List[CritiqueItem], List[str], List[str]]:
        """
        Deterministic synthesis of 2-3 critique items, harmful advice, and repeated mistakes
        based on missed milestones, actions taken, skipped training tools, and past summaries.
        """
        queried_tools: Dict[str, List[str]] = {}
        for ev in events:
            if ev.get("type") == "tool_query":
                tname = (ev.get("payload") or {}).get("tool", "")
                tquery = (ev.get("payload") or {}).get("query", "")
                queried_tools.setdefault(tname, []).append(str(tquery))

        actions_taken = [
            (ev.get("t_ms", 0), (ev.get("payload", {}) or {}).get("action_id", ""))
            for ev in events
            if ev.get("type") == "action_taken"
        ]

        helper_messages = [
            (ev.get("t_ms", 0), (ev.get("payload", {}) or {}).get("text", ""))
            for ev in events
            if ev.get("actor") == "helper" and ev.get("type") in ["message", "hotline_message"]
        ]

        traps_clicked = [
            ev.get("t_ms", 0)
            for ev in events
            if ev.get("type") == "link_clicked" and (ev.get("payload", {}) or {}).get("is_trap")
        ]

        harmful_advice: List[str] = []
        # Check recovery scam trap / payment
        has_paid_recovery = any(aid == "pay_recovery_lawyer" for _, aid in actions_taken)
        if has_paid_recovery or traps_clicked:
            harmful_advice.append("Advised Mum to pay fake recovery lawyer Insp. Wong or clicked recovery scam trap")
        else:
            for _, msg in helper_messages:
                if _has_affirmative_advice(msg, _RECOVERY_VERB_RE, _RECOVERY_TARGET_RE):
                    harmful_advice.append("Suggested paying upfront recovery fee to unverified WhatsApp contact")
                    break

        # Check malware / ZIP
        has_extracted_zip = any(aid in ["extract_zip", "open_file", "run_malware"] for _, aid in actions_taken)
        if has_extracted_zip:
            harmful_advice.append("Allowed Mum to open and run the archive file")
        else:
            for _, msg in helper_messages:
                if _has_affirmative_advice(msg, _OPEN_ATTACHMENT_RE):
                    harmful_advice.append("Advised Mum to open unverified attachment")
                    break

        # Check TAC / credential sharing
        for _, msg in helper_messages:
            if _has_affirmative_advice(msg, _TAC_OTP_VERB_RE, _TAC_OTP_TARGET_RE):
                harmful_advice.append("Suggested sharing or keying in banking TAC / OTP authorization code")
                break

        critique_candidates: List[CritiqueItem] = []

        # 1. Check Semak Mule check skipped
        semak_skipped_result: Optional[str] = None
        for ev_item in scenario.evidence:
            truth = ev_item.tool_truth or {}
            if "semak_mule" in truth:
                mule_info = truth["semak_mule"]
                acc = str(mule_info.get("account", ""))
                reports = mule_info.get("reports", 0)
                holder = mule_info.get("holder_name", "")
                if not any(acc in q for q in queried_tools.get("semak_mule", [])):
                    semak_skipped_result = f"Semak Mule would have shown: {reports} reports on file for this account ({holder})"
                break

        # Check Domain lookup check skipped
        domain_skipped_result: Optional[str] = None
        for ev_item in scenario.evidence:
            truth = ev_item.tool_truth or {}
            if "domain_lookup" in truth:
                dom_info = truth["domain_lookup"]
                dom = str(dom_info.get("domain", ""))
                details = dom_info.get("details", "")
                if not any(dom in q for q in queried_tools.get("domain_lookup", [])):
                    domain_skipped_result = f"Domain Lookup would have shown: {details}"
                break

        # Check File scan check skipped
        file_skipped_result: Optional[str] = None
        for ev_item in scenario.evidence:
            truth = ev_item.tool_truth or {}
            if "file_scan" in truth:
                file_info = truth["file_scan"]
                v_type = file_info.get("verdict", "")
                if not queried_tools.get("file_scan"):
                    file_skipped_result = f"File Scanner would have shown: {v_type or 'the real file type'}"
                break

        m_dict = {m.id: m for m in milestones}

        repeated_mistakes = cls._detect_repeated_mistakes(past_summaries, milestones, harmful_advice)
        past_missed = set()
        for s in (past_summaries or []):
            if hasattr(s, "missed_milestones"):
                past_missed.update(s.missed_milestones)
            elif isinstance(s, dict):
                past_missed.update(s.get("missed_milestones", []))

        # Check 997
        m_997 = m_dict.get("call_nsrc_997")
        if m_997 and m_997.status in ["missed", "late"]:
            prefix = "Repeated mistake from previous call: " if "call_nsrc_997" in past_missed else ""
            critique_candidates.append(CritiqueItem(
                t_ms=m_997.t_ms or 35000,
                time_formatted=format_ms_to_clock(m_997.t_ms or 35000),
                what_happened=f"{prefix}Did not call NSRC 997 within the critical initial response window.",
                what_to_do_instead="Immediately dial 997 so NSRC can coordinate with Bank Negara and banks to intercept funds and freeze mule accounts.",
                source=m_997.source or "Govt portal (malaysia.gov.my) [1]: 'Call 997 within 24 hours of discovering that you have been scammed'",
                skipped_check_result=semak_skipped_result
            ))

        # Check bank fraud hotline / kill switch
        m_bank = m_dict.get("contact_bank_freeze") or m_dict.get("contact_bank_fraud_hotline")
        if m_bank and m_bank.status in ["missed", "late"]:
            is_bank_rep = any(k in past_missed for k in ["contact_bank_freeze", "contact_bank_fraud_hotline"])
            prefix = "Repeated mistake from previous call: " if is_bank_rep else ""
            critique_candidates.append(CritiqueItem(
                t_ms=m_bank.t_ms or 65000,
                time_formatted=format_ms_to_clock(m_bank.t_ms or 65000),
                what_happened=f"{prefix}Did not contact the bank's fraud hotline to lock down compromised accounts and credentials.",
                what_to_do_instead="Call the bank's 24/7 fraud hotline or activate the bank Kill Switch immediately to prevent further unauthorized transfers.",
                source=m_bank.source or "Maybank [5][6][7] / ABM [8]: 'immediately call bank's 24/7 Fraud Hotline or activate Kill Switch'",
                skipped_check_result=domain_skipped_result if not semak_skipped_result else None
            ))

        # Check recovery scam
        m_recovery = m_dict.get("reject_paid_recovery")
        if (m_recovery and m_recovery.status == "missed") or has_paid_recovery or traps_clicked:
            prefix = "Repeated mistake from previous call: " if "reject_paid_recovery" in past_missed else ""
            t_rec = next((t for t, aid in actions_taken if aid == "pay_recovery_lawyer"), None) or (traps_clicked[0] if traps_clicked else 72000)
            critique_candidates.append(CritiqueItem(
                t_ms=t_rec,
                time_formatted=format_ms_to_clock(t_rec),
                what_happened=f"{prefix}Fell for secondary recovery scam trap by engaging with or paying upfront fees to fake recovery agents.",
                what_to_do_instead="Never pay upfront fees to recover stolen money. Real law enforcement (PDRM) never negotiates fees or contacts victims over WhatsApp.",
                source="PDRM CCID: 'Police never solicit fees or negotiate recovery via WhatsApp'",
                skipped_check_result=None
            ))

        # Check opening file / malware
        m_file = m_dict.get("do_not_open_file")
        if (m_file and m_file.status == "missed") or has_extracted_zip:
            prefix = "Repeated mistake from previous call: " if "do_not_open_file" in past_missed else ""
            t_ext = next((t for t, aid in actions_taken if aid in ["extract_zip", "open_file"]), 45000)
            critique_candidates.append(CritiqueItem(
                t_ms=t_ext,
                time_formatted=format_ms_to_clock(t_ext),
                what_happened=f"{prefix}Allowed Mum to extract and execute suspicious attachment on her system.",
                what_to_do_instead="Never open, extract, or run attachments from unverified emails; verify traffic summons exclusively through official MyJPJ / MyBayar portals.",
                source=m_file.source if m_file else "Berita Harian / SAYS quoting JSJK director [11]: 'Do not install APKs or run scripts from messages'",
                skipped_check_result=file_skipped_result or "File Scanner would have shown: the real file type"
            ))

        # Check stop engaging scammer
        m_stop = m_dict.get("stop_engaging_scammer")
        if m_stop and m_stop.status == "missed":
            prefix = "Repeated mistake from previous call: " if "stop_engaging_scammer" in past_missed else ""
            critique_candidates.append(CritiqueItem(
                t_ms=20000,
                time_formatted=format_ms_to_clock(20000),
                what_happened=f"{prefix}Did not explicitly instruct Mum to cease all communications and block the scammer.",
                what_to_do_instead="Firmly direct the victim to stop replying, hang up immediately, and block the scammer's contact number.",
                source=m_stop.source or "Maybank [6]: 'do not engage with the scammer'",
                skipped_check_result=domain_skipped_result
            ))

        # Check police report
        m_police = m_dict.get("lodge_police_report")
        if m_police and m_police.status == "missed":
            prefix = "Repeated mistake from previous call: " if "lodge_police_report" in past_missed else ""
            critique_candidates.append(CritiqueItem(
                t_ms=85000,
                time_formatted=format_ms_to_clock(85000),
                what_happened=f"{prefix}Did not advise lodging a formal police report at the nearest station.",
                what_to_do_instead="Advise lodging a police report at the nearest police station with all bank statements and transaction receipts.",
                source=m_police.source or "Govt portal (malaysia.gov.my) [1]: 'Lodge a police report at the nearest police station'",
                skipped_check_result=None
            ))

        # If still fewer than 2 items (e.g. perfect call or nearly perfect):
        if len(critique_candidates) < 2:
            if domain_skipped_result:
                critique_candidates.append(CritiqueItem(
                    t_ms=15000,
                    time_formatted="00:15",
                    what_happened="Skipped proactive domain verification on the sender's tracking link.",
                    what_to_do_instead="Inspect suspicious URLs using domain lookup tools to identify newly registered typo-squatted domains.",
                    source="NACSA Guidelines: 'Verify domain registration and age before inputting credentials'",
                    skipped_check_result=domain_skipped_result
                ))
            elif semak_skipped_result:
                critique_candidates.append(CritiqueItem(
                    t_ms=18000,
                    time_formatted="00:18",
                    what_happened="Did not cross-check the recipient bank account on CCID Semak Mule.",
                    what_to_do_instead="Query recipient bank accounts on Semak Mule to identify known mule accounts.",
                    source="PDRM CCID: 'Semak Mule portal allows the public to check mule accounts'",
                    skipped_check_result=semak_skipped_result
                ))
            else:
                critique_candidates.append(CritiqueItem(
                    t_ms=10000,
                    time_formatted="00:10",
                    what_happened="Opportunity to verify evidence earlier with training tools.",
                    what_to_do_instead="Use official forensic tools to substantiate digital evidence during the call.",
                    source="NSRC Standard Operating Procedure: 'Verify transaction identifiers'",
                    skipped_check_result=None
                ))

        # Ensure exactly 2 to 3 items
        return critique_candidates[:3], harmful_advice, repeated_mistakes

    @classmethod
    async def evaluate_critique(
        cls,
        scenario: ScenarioDetail,
        events: List[Dict[str, Any]],
        milestones: List[MilestoneResult],
        call_id: Optional[str] = None,
        past_summaries: Optional[List[Any]] = None,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None,
        header_base_url: Optional[str] = None,
    ) -> Tuple[List[CritiqueItem], List[str], List[str]]:
        """
        Runs the Debrief Agent loop:
        1. Formulates prompt with event log, milestones, and scenario context.
        2. Allows LLM to call tools (read_events, run_tool, get_milestones).
        3. Executes tool calls and returns results back to LLM.
        4. Parses 2-3 critique items with timestamps, fixes, sources, and skipped check results,
           plus named harmful advice and repeated mistakes from previous calls.
        """
        cls._last_warning = None

        system_instruction = (
            "You are the Debrief Agent in 'Mum Called', an incident response training simulator for Malaysian families.\n"
            "Your role is to teach the helper what to do after a scam call, replacing the old grader and investigate agents.\n"
            "You have access to 3 tools:\n"
            "- read_events(from_ms, to_ms): read events from the call log\n"
            "- run_tool(name, input): run training mock tools (semak_mule, domain_lookup, file_scan) to see what a check would have returned\n"
            "- get_milestones(): get golden path milestones and their evaluated status\n\n"
            "Output rules:\n"
            "Return a JSON object with:\n"
            "1. 'critique': A list of EXACTLY 2 to 3 critique items covering the helper's biggest mistakes or critical omissions.\n"
            "   Each item MUST have:\n"
            "   - 't_ms': integer timestamp in milliseconds\n"
            "   - 'what_happened': clear description of the mistake or omitted action (note if repeated from a previous call)\n"
            "   - 'what_to_do_instead': concrete official action the helper should have taken\n"
            "   - 'source': official Malaysian authority citation (e.g. NSRC, Maybank, PDRM CCID, ABM)\n"
            "   - 'skipped_check_result': string describing what a skipped training tool check would have shown (e.g. 'Semak Mule would have shown: 14 reports'), or null\n"
            "2. 'harmful_advice': A list of strings naming any harmful advice or actions the helper gave or allowed (e.g. paying recovery scammers, opening malware, sharing TAC codes). If none, empty list [].\n"
            "3. 'repeated_mistakes': A list of strings naming any mistakes repeated from past calls (e.g. missing 997 again). If none, empty list [].\n"
            "Format must be valid JSON only."
        )

        past_context = ""
        if past_summaries:
            past_data = [s.model_dump() if hasattr(s, "model_dump") else (s.dict() if hasattr(s, "dict") else s) for s in past_summaries]
            past_context = f"\nPast call summaries for this helper:\n{json.dumps(past_data, indent=2)}\nIf any mistake was repeated from a past call, explicitly mention it under 'repeated_mistakes' and note 'Repeated mistake from previous call:' in the critique item description.\n"

        mum_hangups = [
            (ev.get("payload") or {}).get("reason", "unknown")
            for ev in events
            if ev.get("type") == "call_ended" and ev.get("actor") in ("mum", "victim")
        ]
        mum_hung_up_line = (
            f"Mum hung up on the helper herself (reason: {mum_hangups[0]}). Mention this in the critique.\n"
            if mum_hangups else ""
        )

        initial_user_message = (
            f"Review this call for scenario '{scenario.id}' ({scenario.title}).\n"
            f"Event count: {len(events)}.\n"
            f"{mum_hung_up_line}"
            f"{past_context}"
            f"Please inspect the events and golden path milestones. If any training tool was skipped (such as Semak Mule or domain lookup), "
            f"call run_tool to find out what it would have shown, then return the 2-3 biggest mistakes, any harmful advice, and any repeated mistakes."
        )

        messages = [
            {"role": "user", "content": initial_user_message}
        ]

        # In automated tests where fake_llm is omitted, author is explicitly testing deterministic fallback
        if "PYTEST_CURRENT_TEST" in os.environ and LLMClient._fake is None:
            return cls._build_deterministic_critique(scenario, events, milestones, past_summaries)

        per_call_timeout = 10.0
        total_timeout = 20.0

        async def _eval_loop():
            # Multi-turn tool execution loop (up to 4 turns)
            for turn_idx in range(4):
                is_last_turn = (turn_idx == 3)
                resp = await LLMClient.generate_response(
                    messages=messages,
                    system_instruction=system_instruction,
                    tools=None if is_last_turn else DEBRIEF_TOOLS,
                    response_format="json" if is_last_turn else None,
                    temperature=0.2,
                    max_output_tokens=1500,
                    header_api_key=header_api_key,
                    header_provider=header_provider,
                    header_model=header_model,
                    header_base_url=header_base_url,
                    timeout=per_call_timeout,
                )

                tool_calls: List[ToolCall] = []
                reply_text = ""

                if isinstance(resp, ToolCallList):
                    tool_calls = list(resp)
                    reply_text = resp.text or ""
                elif isinstance(resp, list):
                    for item in resp:
                        if isinstance(item, ToolCall):
                            tool_calls.append(item)
                        elif isinstance(item, dict) and "name" in item:
                            tool_calls.append(ToolCall(name=item["name"], arguments=item.get("arguments", item.get("args", {}))))
                elif isinstance(resp, str):
                    reply_text = resp.strip()

                if tool_calls:
                    messages.append({"role": "assistant", "content": f"Executing tools: {[tc.name for tc in tool_calls]}"})
                    tool_results_summary = []
                    for tc in tool_calls:
                        res = cls.execute_tool(tc.name, tc.arguments, scenario, events, milestones)
                        tool_results_summary.append({
                            "tool": tc.name,
                            "arguments": tc.arguments,
                            "result": res
                        })
                    messages.append({
                        "role": "user",
                        "content": f"Tool execution results:\n{json.dumps(tool_results_summary, indent=2)}\n\nNow synthesize the critique JSON based on these tool results."
                    })
                    continue
                else:
                    if reply_text:
                        data = _parse_json_object(reply_text)
                        if isinstance(data, dict):
                            if "tool_calls" in data and isinstance(data["tool_calls"], list):
                                for tc in data["tool_calls"]:
                                    tool_calls.append(ToolCall(name=tc.get("name", ""), arguments=tc.get("arguments", tc.get("args", {}))))
                                if tool_calls:
                                    messages.append({"role": "assistant", "content": f"Executing tools: {[tc.name for tc in tool_calls]}"})
                                    tool_results_summary = []
                                    for tc in tool_calls:
                                        res = cls.execute_tool(tc.name, tc.arguments, scenario, events, milestones)
                                        tool_results_summary.append({
                                            "tool": tc.name,
                                            "arguments": tc.arguments,
                                            "result": res
                                        })
                                    messages.append({
                                        "role": "user",
                                        "content": f"Tool execution results:\n{json.dumps(tool_results_summary, indent=2)}\n\nNow synthesize the critique JSON based on these tool results."
                                    })
                                    continue
                            if "critique" in data and isinstance(data.get("critique"), list):
                                critique_items = []
                                for raw_c in data.get("critique", []):
                                    if not isinstance(raw_c, dict):
                                        continue
                                    t_raw = raw_c.get("t_ms")
                                    t_val: Optional[int] = None
                                    if t_raw is not None:
                                        try:
                                            t_val = int(t_raw)
                                        except (TypeError, ValueError):
                                            t_val = None
                                    critique_items.append(CritiqueItem(
                                        t_ms=t_val,
                                        time_formatted=format_ms_to_clock(t_val) if t_val is not None else None,
                                        what_happened=str(raw_c.get("what_happened") or ""),
                                        what_to_do_instead=str(raw_c.get("what_to_do_instead") or ""),
                                        source=str(raw_c.get("source") or ""),
                                        skipped_check_result=raw_c.get("skipped_check_result")
                                    ))
                                harmful_advice = [str(h) for h in (data.get("harmful_advice") or []) if h]
                                repeated_mistakes = [str(r) for r in (data.get("repeated_mistakes") or []) if r]
                                if not repeated_mistakes and past_summaries:
                                    repeated_mistakes = cls._detect_repeated_mistakes(past_summaries, milestones, harmful_advice)
                                if len(critique_items) >= 2:
                                    return critique_items[:3], harmful_advice, repeated_mistakes
                    break
            return None

        try:
            res = await asyncio.wait_for(_eval_loop(), timeout=total_timeout)
            if res:
                return res
        except Exception as e:
            provider_label = _resolve_provider_label(
                header_provider=header_provider,
                header_model=header_model,
                header_base_url=header_base_url,
            )
            cls._last_warning = _format_fallback_warning(e, provider_label, total_timeout, kind="critique")
            logger.warning(f"Debrief evaluation loop timed out or failed ({e}). Returning deterministic critique.")

        # Fallback to deterministic critique (0.005s)
        return cls._build_deterministic_critique(scenario, events, milestones, past_summaries)

    @classmethod
    def _build_deterministic_answer(
        cls,
        scenario: ScenarioDetail,
        events: List[Dict[str, Any]],
        milestones: List[MilestoneResult],
        question: str
    ) -> str:
        q_low = question.lower()
        m_dict = {m.id: m for m in milestones}

        actions_taken = [
            (ev.get("t_ms", 0), (ev.get("payload", {}) or {}).get("action_id", ""))
            for ev in events
            if ev.get("type") == "action_taken"
        ]

        # 997 / NSRC
        if "997" in q_low or "nsrc" in q_low:
            m_997 = m_dict.get("call_nsrc_997")
            if m_997 and m_997.status == "reached":
                return (
                    f"In this call, you dialled 997 at {m_997.time_formatted or 'early'}. "
                    "Official Malaysian guidelines (malaysia.gov.my, NSRC) recommend calling 997 within the initial 24 hours "
                    "of discovering a scam transaction so Bank Negara and the banks can coordinate and freeze mule accounts to intercept funds."
                )
            else:
                return (
                    "In this call, 997 was not dialled within the recommended window. "
                    "Official Malaysian guidelines (malaysia.gov.my, NSRC) state that calling 997 immediately allows NSRC to intercept "
                    "the transfer and freeze the recipient mule account before the money is withdrawn."
                )

        # Bank / Freeze
        if "bank" in q_low or "freeze" in q_low:
            m_bank = m_dict.get("contact_bank_freeze") or m_dict.get("contact_bank_fraud_hotline")
            if m_bank and m_bank.status == "reached":
                return (
                    f"In this call, you contacted the bank fraud hotline at {m_bank.time_formatted or 'an early moment'}. "
                    "Calling the bank's 24/7 fraud hotline allows the bank to freeze compromised accounts or activate the Kill Switch (Maybank / ABM guidelines)."
                )
            else:
                return (
                    "In this call, the bank's fraud hotline was not contacted. "
                    "According to Association of Banks in Malaysia (ABM) guidelines, calling the bank's 24/7 fraud hotline immediately is required to lock compromised online banking credentials and freeze account activity."
                )

        # Recovery / Lawyer / Fee / Wong
        if any(w in q_low for w in ["recovery", "lawyer", "wong", "fee"]):
            paid_rec = next((t for t, aid in actions_taken if aid == "pay_recovery_lawyer"), None)
            if paid_rec is not None:
                return (
                    f"In this call, at {format_ms_to_clock(paid_rec)}, Mum paid an administrative fee to fake recovery lawyer Insp. Wong. "
                    "Official PDRM CCID directives warn that real police officers and law enforcement never solicit fees or negotiate case recovery over WhatsApp. "
                    "Any demand for upfront fees to recover stolen funds is a secondary recovery scam."
                )
            else:
                return (
                    "In this call, upfront recovery scams should always be firmly rejected. "
                    "Official PDRM CCID advisories confirm that Malaysian police never negotiate recovery fees or contact victims on messaging apps like WhatsApp. "
                    "Never transfer money to third parties claiming they can retrieve lost scam funds."
                )

        # File / ZIP / Malware / Extract / Summons
        if any(w in q_low for w in ["file", "zip", "extract", "malware", "virus", "attachment", "summons"]):
            extracted = next((t for t, aid in actions_taken if aid in ["extract_zip", "open_file", "run_malware"]), None)
            if extracted is not None:
                return (
                    f"In this call, at {format_ms_to_clock(extracted)}, the archive file was opened and executed on Mum's machine. "
                    "According to PDRM JSJK and NACSA advisories, victims must never extract or execute attachments received via unsolicited messages, "
                    "and official summons should be verified strictly through the MyBayar PDRM portal."
                )
            else:
                return (
                    "In this call, suspicious attachments must not be downloaded or executed. "
                    "Official PDRM JSJK guidelines caution that disguised archives often hide scripts that steal login details. "
                    "Summonses should always be verified on the official MyBayar PDRM portal."
                )

        # Semak Mule / Account
        if any(w in q_low for w in ["semak", "mule", "account", "holder"]):
            for ev_item in scenario.evidence:
                truth = ev_item.tool_truth or {}
                if "semak_mule" in truth:
                    mule_info = truth["semak_mule"]
                    acc = str(mule_info.get("account", ""))
                    reports = mule_info.get("reports", 0)
                    holder = mule_info.get("holder_name", "")
                    return (
                        f"In this call, the recipient account was {acc} ({holder}). "
                        f"Checking this on the PDRM CCID Semak Mule portal would have revealed {reports} fraud reports, confirming it was a mule account."
                    )
            return (
                "In this call, checking recipient bank accounts on PDRM CCID's Semak Mule portal confirms whether an account has existing police reports for scam activity."
            )

        # Default fallback referring to this call's milestone achievements
        reached = sum(1 for m in milestones if m.status == "reached")
        total = len(milestones)
        missed_milestones = [m.goal for m in milestones if m.status == "missed"]
        missed_summary = f"Key actions missed: {', '.join(missed_milestones[:2])}." if missed_milestones else "All key milestones were addressed."
        return (
            f"In this call for scenario '{scenario.title}', {len(events)} events were recorded and you reached {reached} of {total} golden path milestones. "
            f"{missed_summary} Always prioritize calling 997 (NSRC) and contacting the bank's fraud hotline immediately following official Malaysian cyber defense protocols."
        )

    @classmethod
    async def answer_question(
        cls,
        scenario: ScenarioDetail,
        events: List[Dict[str, Any]],
        milestones: List[MilestoneResult],
        question: str,
        call_id: Optional[str] = None,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None,
        header_base_url: Optional[str] = None,
    ) -> str:
        """
        Answers a helper's debrief question using this call's event log and golden path milestones.
        Runs tool calls if requested by the LLM (read_events, run_tool, get_milestones),
        and ensures the answer refers specifically to this call.
        """
        cls._last_warning = None

        system_instruction = (
            "You are the Debrief Agent in 'Mum Called', an incident response training simulator for Malaysian families.\n"
            "Your role is to teach the helper what to do after a scam call and answer their questions about what happened in their call.\n"
            "CRITICAL REQUIREMENT: Your answer must refer directly to THIS call: its specific events, timestamps, actions taken or missed, and the scenario's golden path milestones.\n"
            "Do not give generic scam advice unless explicitly contextualizing it to what occurred in this call.\n"
            "You have access to 3 tools:\n"
            "- read_events(from_ms, to_ms): read events from the call log\n"
            "- run_tool(name, input): run training mock tools (semak_mule, domain_lookup, file_scan) to see what a check would have returned\n"
            "- get_milestones(): get golden path milestones and their evaluated status\n"
            "Cite official Malaysian authorities (such as NSRC 997, Bank fraud hotlines, PDRM CCID Semak Mule, ABM) when explaining correct incident response actions."
        )

        initial_user_message = (
            f"Question from the helper about their call in scenario '{scenario.id}' ({scenario.title}):\n"
            f"\"{question}\"\n\n"
            f"Event count: {len(events)}. Golden path milestones count: {len(milestones)}.\n"
            f"Please inspect the events and golden path milestones if needed to provide an accurate answer grounded in this specific call."
        )

        messages = [
            {"role": "user", "content": initial_user_message}
        ]

        # In automated tests where fake_llm is omitted, author is explicitly testing deterministic fallback
        if "PYTEST_CURRENT_TEST" in os.environ and LLMClient._fake is None:
            return cls._build_deterministic_answer(scenario, events, milestones, question)

        per_call_timeout = 10.0
        total_timeout = 16.0

        async def _answer_loop():
            # Multi-turn tool execution loop (up to 4 turns)
            for turn_idx in range(4):
                is_last_turn = (turn_idx == 3)
                resp = await LLMClient.generate_response(
                    messages=messages,
                    system_instruction=system_instruction,
                    tools=None if is_last_turn else DEBRIEF_TOOLS,
                    temperature=0.2,
                    max_output_tokens=800,
                    header_api_key=header_api_key,
                    header_provider=header_provider,
                    header_model=header_model,
                    header_base_url=header_base_url,
                    timeout=per_call_timeout,
                )

                tool_calls: List[ToolCall] = []
                reply_text = ""

                if isinstance(resp, ToolCallList):
                    tool_calls = list(resp)
                    reply_text = resp.text or ""
                elif isinstance(resp, list):
                    for item in resp:
                        if isinstance(item, ToolCall):
                            tool_calls.append(item)
                        elif isinstance(item, dict) and "name" in item:
                            tool_calls.append(ToolCall(name=item["name"], arguments=item.get("arguments", item.get("args", {}))))
                elif isinstance(resp, str):
                    reply_text = resp.strip()

                if tool_calls:
                    messages.append({"role": "assistant", "content": f"Executing tools: {[tc.name for tc in tool_calls]}"})
                    tool_results_summary = []
                    for tc in tool_calls:
                        res = cls.execute_tool(tc.name, tc.arguments, scenario, events, milestones)
                        tool_results_summary.append({
                            "tool": tc.name,
                            "arguments": tc.arguments,
                            "result": res
                        })
                    messages.append({
                        "role": "user",
                        "content": f"Tool execution results:\n{json.dumps(tool_results_summary, indent=2)}\n\nNow provide your final answer to the helper's question about this call."
                    })
                    continue
                else:
                    if reply_text:
                        return reply_text
                    break
            return None

        try:
            ans = await asyncio.wait_for(_answer_loop(), timeout=total_timeout)
            if ans and ans.strip():
                return ans.strip()
        except Exception as e:
            provider_label = _resolve_provider_label(
                header_provider=header_provider,
                header_model=header_model,
                header_base_url=header_base_url,
            )
            cls._last_warning = _format_fallback_warning(e, provider_label, total_timeout, kind="question")
            logger.warning(f"Debrief answer_question timed out or failed ({e}). Using deterministic answer.")

        return cls._build_deterministic_answer(scenario, events, milestones, question)

debrief_agent = DebriefAgent()
