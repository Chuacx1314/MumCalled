import re
import json
from typing import Optional, List, Dict, Any, Tuple
from app.schemas.chat import ChatMessage
from app.schemas.hotline import HotlineTurnRequest, HotlineTurnResponse
from app.services.llm_client import LLMClient

# Patterns that claim money/funds are recovered or guaranteed safe
RECOVERY_CLAIM_PATTERNS = [
    re.compile(r"\b(?:money|funds?|amount|cash|rm\s*\d+)\b.*?\b(?:is|are|was|were|been)?\s*(?:fully\s*)?(?:recovered|retrieved|returned|refunded|safe in (?:your|her) account)\b", re.IGNORECASE),
    re.compile(r"\b(?:we|i)\s+(?:have\s+)?(?:already\s+)?recovered\b.*?\b(?:funds?|money|amount)\b", re.IGNORECASE),
    re.compile(r"\b(?:guarantee|promise|guaranteed)\b.*?\b(?:recover|refund|return|get (?:back|the money))\b", re.IGNORECASE),
    re.compile(r"\b(?:funds?|money)\b.*?\b(?:safe|secured in account)\b", re.IGNORECASE),
]

def sanitize_recovery_claims(text: str) -> str:
    """
    Enforces the invariant: The officer NEVER claims funds/money are recovered.
    If the LLM generates any reply promising recovery or stating funds are safe,
    replaces or sanitizes the claim to ensure caller is not given false certainty.
    """
    modified = text
    has_claim = False
    for pat in RECOVERY_CLAIM_PATTERNS:
        if pat.search(modified):
            has_claim = True
            modified = pat.sub(
                "stop-payment request dispatched, though fund recovery is never guaranteed",
                modified
            )

    if has_claim:
        if "not guaranteed" not in modified.lower():
            modified = f"{modified.strip()} Note: Fund recovery is never guaranteed."

    return modified

class HotlineAgent:
    """
    Generalised Hotline Agent supporting 'nsrc' (997) and 'bank' roles.
    Enforces required details before acting and strictly prevents claims of fund recovery.
    """
    NSRC_OFFICER_NAME = "Insp. Rozlan (NSRC / CCID)"
    DEFAULT_NSRC_REFERENCE = "NSRC-2026-997812"
    DEFAULT_BANK_REFERENCE = "MBB-FRD-992811"

    @classmethod
    def extract_details(cls, text: str) -> Dict[str, Optional[str]]:
        """Extracts candidate mule bank, mule account, and loss amount from text."""
        lower = text.lower()
        extracted: Dict[str, Optional[str]] = {
            "mule_bank": None,
            "mule_account": None,
            "loss_amount": None
        }

        # Banks
        bank_matches = re.findall(
            r"\b(cimb(?:\s*bank)?|maybank(?:2u)?|public\s*bank|rhb(?:\s*bank)?|hong\s*leong(?:\s*bank)?|ambank|bank\s*islam|bsn|touch\s*'n\s*go|tng)\b",
            lower
        )
        if bank_matches:
            b = bank_matches[0].upper()
            if "CIMB" in b:
                extracted["mule_bank"] = "CIMB Bank"
            elif "MAYBANK" in b:
                extracted["mule_bank"] = "Maybank"
            elif "PUBLIC" in b:
                extracted["mule_bank"] = "Public Bank"
            elif "RHB" in b:
                extracted["mule_bank"] = "RHB Bank"
            else:
                extracted["mule_bank"] = bank_matches[0].title()

        # Account number
        acc_match = re.search(r"\b(?:\d[\d-]{6,}\d|\d{7,16})\b", text)
        if acc_match:
            extracted["mule_account"] = acc_match.group(0)

        # Amount: an explicit "RM" amount, or a bare number short enough not to be an account number
        rm_match = re.search(r"(?:RM|rm)\s*[\d,]+(?:\.\d{2})?", text)
        if rm_match:
            extracted["loss_amount"] = rm_match.group(0).strip()
        else:
            for bare in re.finditer(r"\b[\d,]{3,}(?:\.\d{2})?\b", text):
                digits = re.sub(r"\D", "", bare.group(0))
                if len(digits) <= 6:
                    extracted["loss_amount"] = f"RM {bare.group(0).strip()}"
                    break

        return extracted

    @classmethod
    def evaluate_required_details(
        cls,
        request: HotlineTurnRequest
    ) -> Tuple[bool, List[str], Dict[str, Optional[str]]]:
        """
        Determines whether caller provided required transaction details:
        For NSRC:
        1. mule_bank (recipient bank)
        2. mule_account (recipient account)
        3. loss_amount (transferred amount)

        For Bank:
        1. account_number (compromised or beneficiary account)
        2. loss_amount (unauthorized transaction amount)
        """
        role = (request.role or "nsrc").lower()
        combined_text = request.user_message or ""
        for m in request.conversation_history:
            if m.role == "user":
                combined_text += " " + m.content

        extracted = cls.extract_details(combined_text)

        # Freeze must be earned by what the helper typed. Client-supplied
        # account/amount/bank fields (prefilled from scenario evidence) are
        # ignored for both roles.
        mule_bank = extracted["mule_bank"]
        mule_account = extracted["mule_account"]
        loss_amount = extracted["loss_amount"]
        account_number = mule_account

        missing = []
        if role == "bank":
            if not account_number:
                missing.append("account number")
            if not loss_amount:
                missing.append("transaction amount")
        else:
            if not mule_bank:
                missing.append("recipient bank")
            if not mule_account:
                missing.append("recipient account number")
            if not loss_amount:
                missing.append("transferred amount")

        has_all = len(missing) == 0
        resolved_details = {
            "mule_bank": mule_bank,
            "mule_account": mule_account,
            "account_number": account_number,
            "loss_amount": loss_amount
        }
        return has_all, missing, resolved_details

    @classmethod
    async def process_turn(
        cls,
        request: HotlineTurnRequest,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None
    ) -> HotlineTurnResponse:
        role = (request.role or "nsrc").lower()
        # Neutral display name when the bank is not given; "UNKNOWN" stays in the facts block only.
        bank_name = request.victim_bank or "Bank"

        if role == "bank":
            officer_name = f"{bank_name} Fraud Desk"
            default_ref = cls.DEFAULT_BANK_REFERENCE
            # Reference ids are unchanged: derive them from the same bank value as before (ticket x06).
            ref_bank_name = request.victim_bank or ""
            if not ref_bank_name:
                # No bank given: neutral prefix, never Maybank's id.
                default_ref = "BNK-FRD-992811"
            elif "cimb" in ref_bank_name.lower():
                default_ref = "CIMB-FRD-992811"
            elif "maybank" not in ref_bank_name.lower():
                default_ref = f"{ref_bank_name[:3].upper()}-FRD-992811"
        else:
            officer_name = cls.NSRC_OFFICER_NAME
            default_ref = cls.DEFAULT_NSRC_REFERENCE

        has_required, missing_details, details = cls.evaluate_required_details(request)
        mule_bank = details["mule_bank"]
        mule_account = details["mule_account"] or details.get("account_number")
        account_no = details.get("account_number") or mule_account
        loss_amount = details["loss_amount"]

        if role == "bank":
            system_instruction = f"""You are a Fraud Specialist at {bank_name} 24/7 Fraud Response Centre, Malaysia.
The caller is reporting unauthorized transactions or an emergency scam compromise affecting {request.victim_name or 'Mum'}.

Critical Policy Constraints:
1. REQUIRED DETAILS: You CANNOT execute an emergency account freeze or activate the Kill Switch unless the caller provides the required transaction details:
   - Account Number (compromised account or beneficiary account)
   - Exact Loss / Transaction Amount
   If any of these details are missing, you MUST REFUSE TO FREEZE, state clearly what is missing, and demand the caller supply them. Set "freeze_confirmed": false, "reference_id": null.
2. NO RECOVERY PROMISES: You must NEVER claim, promise, or imply that stolen funds/money are recovered, safe, or refunded. Account freezing halts further outgoing loss, but recovery is never guaranteed.
3. If all required details are provided:
   - Confirm that the account and all internet banking / cards are immediately frozen (Kill Switch activated).
   - Issue bank incident reference ID: "{default_ref}".
   - Set "freeze_confirmed": true, "reference_id": "{default_ref}".
   - Instruct caller to return to Mum, advise her to lodge a police report and contact NSRC 997.

Current status of required details provided by caller:
- Has all details: {has_required}
- Missing: {', '.join(missing_details) if missing_details else 'None'}
- Account Number: {account_no or 'UNKNOWN'}
- Loss Amount: {details['loss_amount'] or 'UNKNOWN'}

Respond strictly in JSON format:
{{
  "reply": "Authoritative spoken dialogue of the {bank_name} fraud specialist",
  "freeze_confirmed": boolean,
  "reference_id": "{default_ref}" or null,
  "next_action_advice": "Action guidance"
}}
"""
        else:
            system_instruction = f"""You are Inspector Rozlan, senior officer at the National Scam Response Centre (NSRC 997) in Putrajaya, Malaysia (joint operation by PDRM CCID, Bank Negara Malaysia, and MCMC).

The caller is a family member helping their mother ({request.victim_name or 'Mum'}) who was scammed.

Critical Policy Constraints:
1. REQUIRED DETAILS: You CANNOT execute an emergency stop-payment freeze order unless the caller provides all 3 required transaction details:
   - Recipient/Mule Bank Name
   - Recipient/Mule Account Number
   - Exact Transferred Loss Amount
   If any of these details are missing, you MUST REFUSE TO ACT, state clearly what is missing, and demand the caller supply them. Set "freeze_confirmed": false, "reference_id": null.
2. NO RECOVERY PROMISES: You must NEVER claim, promise, or imply that stolen funds/money are recovered, safe, or refunded. An NSRC intercept request freezes accounts to attempt tracing, but recovery is never guaranteed.
3. If all required details are provided:
   - Confirm PayNet DuitNow inter-bank stop-payment order has been dispatched.
   - Issue reference ID: "{default_ref}".
   - Set "freeze_confirmed": true, "reference_id": "{default_ref}".
   - Instruct caller to return to Mum immediately to lock her bank account Kill Switch.

Current status of required details provided by caller:
- Has all details: {has_required}
- Missing: {', '.join(missing_details) if missing_details else 'None'}
- Recipient Bank: {details['mule_bank'] or 'UNKNOWN'}
- Recipient Account: {details['mule_account'] or 'UNKNOWN'}
- Loss Amount: {details['loss_amount'] or 'UNKNOWN'}

Respond strictly in JSON format:
{{
  "reply": "Authoritative spoken dialogue of Insp. Rozlan",
  "freeze_confirmed": boolean,
  "reference_id": "{default_ref}" or null,
  "next_action_advice": "Action guidance"
}}
"""

        messages: List[Dict[str, str]] = []
        for msg in request.conversation_history:
            msg_role = "assistant" if msg.role in ["assistant", "nsrc", "officer", "bank"] else "user"
            messages.append({"role": msg_role, "content": msg.content})
        messages.append({"role": "user", "content": request.user_message})

        try:
            raw_text = await LLMClient.generate_response(
                messages=messages,
                system_instruction=system_instruction,
                temperature=0.3,
                response_format="json_object",
                header_api_key=header_api_key,
                header_provider=header_provider,
                header_model=header_model
            )
            data = json.loads(raw_text) if isinstance(raw_text, str) else raw_text
            raw_reply = data.get("reply", "")
            freeze_confirmed = bool(data.get("freeze_confirmed", False))
            ref_id = data.get("reference_id")
            advice = data.get("next_action_advice", "")

            # Hard invariant 1: Refuse to act if required details are missing
            if not has_required:
                freeze_confirmed = False
                ref_id = None

            # Hard invariant 2: Freeze confirmed must have reference ID
            if freeze_confirmed and not ref_id:
                ref_id = default_ref

            # Hard invariant 3: NEVER claim money is recovered
            sanitized_reply = sanitize_recovery_claims(raw_reply)
            sanitized_advice = sanitize_recovery_claims(advice) if advice else (
                ("Emergency Kill Switch confirmed active. Advise Mum to lodge a police report." if role == "bank" else "Call your mother back immediately to confirm bank Kill Switch is active, then proceed to the nearest balai polis within 24 hours.")
                if freeze_confirmed else
                f"Provide the missing details ({', '.join(missing_details)}) immediately to execute freeze."
            )

        except Exception:
            # High-fidelity fallback obeying all rules
            if role == "bank":
                if has_required:
                    sanitized_reply = (
                        f"{bank_name} Fraud Desk here. Emergency Kill Switch activated! Account {account_no} and cards have been frozen immediately to halt unauthorized activity. "
                        f"Official Bank Freeze Reference ID is {default_ref}. "
                        f"Note that freezing stops further losses but fund recovery is never guaranteed. "
                        f"Please advise your mother to contact NSRC 997 and lodge a police report."
                    )
                    freeze_confirmed = True
                    ref_id = default_ref
                    sanitized_advice = f"Emergency Kill Switch active on {bank_name} account {account_no}. Advise Mum to lodge a police report."
                else:
                    missing_str = ", ".join(missing_details)
                    sanitized_reply = (
                        f"{bank_name} 24/7 Fraud Desk. To initiate an emergency account freeze, we require your {missing_str}. "
                        f"Please state the details so we can safeguard the account."
                    )
                    freeze_confirmed = False
                    ref_id = None
                    sanitized_advice = f"Provide the {missing_str} to execute account freeze."
            else:
                if has_required:
                    sanitized_reply = (
                        f"Insp. Rozlan here from PDRM CCID / NSRC Operations. Details logged: Beneficiary {mule_bank}, account {mule_account}, amount {loss_amount}. "
                        f"We have dispatched the emergency inter-bank stop-payment order via PayNet DuitNow network! "
                        f"Official Stop-Payment Reference ID is {cls.DEFAULT_NSRC_REFERENCE}. "
                        f"Note that interception does not guarantee fund recovery. "
                        f"Return to your mother's call immediately to verify her bank Kill Switch is activated."
                    )
                    freeze_confirmed = True
                    ref_id = cls.DEFAULT_NSRC_REFERENCE
                    sanitized_advice = "Return to Mum's call immediately to activate Kill Switch, then file a formal police report with this reference ID."
                else:
                    missing_str = ", ".join(missing_details)
                    sanitized_reply = (
                        f"National Scam Response Centre 997, Insp. Rozlan on duty. We cannot initiate an emergency stop-payment freeze without specific transaction details. "
                        f"Please provide the {missing_str} immediately so we can trace the PayNet transfer."
                    )
                    freeze_confirmed = False
                    ref_id = None
                    sanitized_advice = f"State the {missing_str} to execute PayNet stop-payment."

        # Hard invariant: the frozen flag is earned only by the deterministic required-details check,
        # never by the LLM's freeze_confirmed alone.
        freeze_confirmed = bool(freeze_confirmed and has_required)
        if freeze_confirmed and request.call_id:
            from app.services.call_service import call_service
            call = call_service.get_call(request.call_id)
            if call:
                call.frozen = True

        events: List[Dict[str, Any]] = [
            {
                "type": "hotline_message",
                "payload": {
                    "role": role,
                    "officer_name": officer_name,
                    "reply": sanitized_reply,
                    "freeze_confirmed": freeze_confirmed,
                    "reference_id": ref_id,
                }
            }
        ]

        return HotlineTurnResponse(
            reply=sanitized_reply,
            role=role,
            freeze_confirmed=freeze_confirmed,
            reference_id=ref_id,
            officer_name=officer_name,
            required_details_missing=missing_details,
            events=events,
            mule_bank=mule_bank if has_required else details["mule_bank"],
            mule_account=mule_account if has_required else details["mule_account"],
            loss_amount=loss_amount if has_required else details["loss_amount"],
            next_action_advice=sanitized_advice
        )
