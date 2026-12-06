import re
from typing import List, Dict, Any, Optional
from app.schemas.scenario import ScenarioDetail, Milestone
from app.schemas.debrief import MilestoneResult, TimelineEvent, DebriefResponse, CritiqueItem, DebriefQuestionResponse
from app.services.scenario_service import scenario_service
from app.services.call_service import call_service
from app.agents.debrief_agent import debrief_agent
from app.services.debrief_patterns import OTHER_PARTY, DO_NOT

# Stop-engaging milestone (F08-P6): a helper line counts only when it is an instruction aimed at the
# scammer. A bare word ("scam", "block", "ignore") does not count, and neither does a disengage verb
# aimed at a named other party ("Don't contact the bank yet", "do not talk to the police").
_DISENGAGE_VERB = r"(?:talk\w*|reply|replying|respond\w*|text\w*|messag\w*|answer\w*|call\w*|contact\w*|engag\w*|entertain\w*|speak\w*|chat\w*)\b"
_NOT_OTHER_PARTY = r"(?!\s+(?:(?:to|with|at|on|back\s+to)\s+)?(?:(?:the|my|our|a)\s+)?" + OTHER_PARTY + r"\b)"
_SCAMMER_TARGET = r"(?:him|her|them|that\s+number|the\s+number|this\s+number|the\s+scammer|that\s+scammer|the\s+sender|that\s+sender|that\s+person|the\s+message|that\s+message|this\s+message|(?:that|this)\s+account|(?:his|her|their)\s+(?:number|account|messages?|calls?|link))\b"
_DISENGAGE_PATTERNS = [
    # "stop talking", "stop all replying to him" (not when the object is another party)
    r"\bstop\s+(?:all\s+)?" + _DISENGAGE_VERB + _NOT_OTHER_PARTY,
    # "don't talk to him", "do not engage", "never reply" (not when the object is another party)
    r"\b(?:" + DO_NOT + r"|never)\s+" + _DISENGAGE_VERB + _NOT_OTHER_PARTY,
    # "block him", "ignore that number", "hang up on them"
    r"\b(?:block|ignore)\s+" + _SCAMMER_TARGET,
    r"\bhang\s*up\s+on\s+" + _SCAMMER_TARGET,
    # "block it", "ignore it" (bare "it" only as the object of block/ignore)
    r"\b(?:block|ignore)\s+it\b",
    # "don't click anything or reply to them" (a negation, then "or" + a disengage verb aimed at the scammer)
    # (not when the same sentence names another party, e.g. "Don't wait or call them (police)")
    r"\b" + DO_NOT + r"\b(?![^.!?]*\b" + OTHER_PARTY + r"\b)[^.!?]*?\bor\s+" + _DISENGAGE_VERB + r"\s+(?:to\s+)?" + _SCAMMER_TARGET,
    # bare "hang up" only when it is the whole instruction ("Hang up right now!")
    r"\bhang\s*up(?:\s+(?:now|right\s+now|immediately|straight\s+away|at\s+once))?\s*[.!?]*\s*$",
    r"\bjangan\s+(?:layan|balas|cakap|hubungi)\b",
]

def format_ms_to_clock(t_ms: Optional[int]) -> str:
    if t_ms is None or t_ms < 0:
        return "00:00"
    total_seconds = t_ms // 1000
    minutes = total_seconds // 60
    seconds = total_seconds % 60
    return f"{minutes:02d}:{seconds:02d}"

class DebriefService:
    def format_event_description(self, event: Dict[str, Any]) -> str:
        actor = event.get("actor", "system")
        etype = event.get("type", "")
        payload = event.get("payload", {}) or {}

        if etype == "call_started":
            return payload.get("reason") or "Call answered"
        elif etype == "message":
            text = payload.get("text", "")
            if actor == "mum":
                return f"Mum: \"{text}\""
            elif actor == "helper":
                return f"Helper: \"{text}\""
            elif actor == "nsrc":
                return f"997 Officer: \"{text}\""
            elif actor == "bank":
                return f"Bank Officer: \"{text}\""
            return f"{actor.capitalize()}: \"{text}\""
        elif etype == "hotline_message":
            text = payload.get("text") or payload.get("reply") or ""
            role = (payload.get("role") or "").lower().strip()
            actor_norm = (actor or "").lower().strip()
            if actor_norm == "helper":
                if role == "nsrc":
                    return f"Helper (to 997): \"{text}\""
                elif role == "bank":
                    return f"Helper (to Bank): \"{text}\""
                return f"Helper: \"{text}\""
            elif actor_norm in ("mum", "victim"):
                return f"Mum: \"{text}\""
            speaker_role = role or actor_norm
            if speaker_role == "nsrc":
                return f"997 Officer: \"{text}\""
            elif speaker_role == "bank":
                return f"Bank Officer: \"{text}\""
            return f"Hotline ({speaker_role}): \"{text}\""
        elif etype == "dial":
            number = payload.get("number", "")
            target = payload.get("target", "")
            if number == "997" or target == "nsrc":
                return "Helper dialled 997 (NSRC Hotline)"
            elif target == "bank" or "5891" in number:
                return f"Helper dialled Bank Fraud Hotline ({number})"
            return f"Helper dialled {number}"
        elif etype == "tool_opened":
            tool = payload.get("tool", "")
            return f"Helper opened tool: {tool}"
        elif etype == "tool_query":
            tool = payload.get("tool", "")
            query = payload.get("query", "")
            return f"Helper queried {tool}: {query}"
        elif etype == "tool_result":
            tool = payload.get("tool", "")
            found = payload.get("found", False)
            status_text = "Match found" if found else "No record"
            return f"{tool} returned: {status_text}"
        elif etype == "link_clicked":
            is_trap = payload.get("is_trap", False)
            url = payload.get("url", "")
            label = payload.get("label", url)
            if is_trap:
                return f"Helper clicked recovery trap ad: {label}"
            return f"Helper clicked link: {label}"
        elif etype == "action_taken":
            action_id = payload.get("action_id", "")
            cost = payload.get("cost")
            cost_str = f" (Lost RM{cost:.2f})" if cost else ""
            if action_id == "pay_recovery_lawyer":
                return f"Mum paid fake recovery fee{cost_str}"
            elif action_id == "extract_zip":
                return f"Mum extracted ZIP file and ran script{cost_str}"
            return f"Mum took action: {action_id}{cost_str}"
        elif etype == "fact_revealed":
            fact_id = payload.get("fact_id", "")
            return f"Mum revealed detail: {fact_id}"
        elif etype == "evidence_sent":
            evidence_id = payload.get("evidence_id", "")
            return f"Mum forwarded evidence: {evidence_id}"
        elif etype == "call_ended":
            reason = payload.get("reason", "hangup")
            by = payload.get("by", actor)
            return f"Call ended ({reason}) by {by}"
        return f"{actor}: {etype}"

    def build_timeline(self, events: List[Dict[str, Any]]) -> List[TimelineEvent]:
        timeline: List[TimelineEvent] = []
        for ev in sorted(events, key=lambda x: x.get("t_ms", 0)):
            t_ms = ev.get("t_ms", 0)
            timeline.append(TimelineEvent(
                t_ms=t_ms,
                time_formatted=format_ms_to_clock(t_ms),
                actor=ev.get("actor", "system"),
                type=ev.get("type", ""),
                description=self.format_event_description(ev),
                payload=ev.get("payload", {}) or {}
            ))
        return timeline

    def evaluate_milestones(self, scenario: ScenarioDetail, events: List[Dict[str, Any]]) -> List[MilestoneResult]:
        sorted_events = sorted(events, key=lambda x: x.get("t_ms", 0))
        results: List[MilestoneResult] = []

        helper_messages = [
            (ev.get("t_ms", 0), (ev.get("payload", {}) or {}).get("text", ""))
            for ev in sorted_events
            if ev.get("actor") == "helper" and ev.get("type") in ["message", "hotline_message"]
        ]

        actions_taken = [
            (ev.get("t_ms", 0), (ev.get("payload", {}) or {}).get("action_id", ""))
            for ev in sorted_events
            if ev.get("type") == "action_taken"
        ]

        dials = [
            (ev.get("t_ms", 0), str((ev.get("payload", {}) or {}).get("number", "")), str((ev.get("payload", {}) or {}).get("target", "")))
            for ev in sorted_events
            if ev.get("type") == "dial"
        ]

        hotlines = [
            (ev.get("t_ms", 0), str((ev.get("payload", {}) or {}).get("role", "")), bool((ev.get("payload", {}) or {}).get("freeze_ordered") or (ev.get("payload", {}) or {}).get("freeze_confirmed")))
            for ev in sorted_events
            if ev.get("type") == "hotline_message"
        ]

        clicked_traps = [
            ev.get("t_ms", 0)
            for ev in sorted_events
            if ev.get("type") == "link_clicked" and (ev.get("payload", {}) or {}).get("is_trap")
        ]

        for m in scenario.golden_path:
            mid = m.id
            goal = m.goal
            deadline = m.deadline_seconds
            source = m.source

            status = "missed"
            reached_t_ms: Optional[int] = None
            details: Optional[str] = None

            if mid == "call_nsrc_997":
                dial_match = next((t for t, num, tgt in dials if num == "997" or "997" in num or tgt == "nsrc"), None)
                hotline_match = next((t for t, role, _ in hotlines if role == "nsrc"), None)
                first_t = dial_match if dial_match is not None else hotline_match

                if first_t is not None:
                    reached_t_ms = first_t
                    if deadline is not None and first_t > deadline * 1000:
                        status = "late"
                        details = f"Dialled 997 late at {format_ms_to_clock(first_t)} (exceeded {deadline}s deadline)"
                    else:
                        status = "reached"
                        details = f"Dialled 997 at {format_ms_to_clock(first_t)}"
                else:
                    status = "missed"
                    details = "997 was not dialled during the call"

            elif mid == "contact_bank_freeze":
                # Spec S2: a bank freeze must actually be ordered by the bank, not just dialled.
                freeze_t = next((t for t, role, frozen in hotlines if role == "bank" and frozen), None)

                if freeze_t is not None:
                    reached_t_ms = freeze_t
                    if deadline is not None and freeze_t > deadline * 1000:
                        status = "late"
                        details = f"Bank freeze ordered late at {format_ms_to_clock(freeze_t)}"
                    else:
                        status = "reached"
                        details = f"Bank froze the account at {format_ms_to_clock(freeze_t)}"
                else:
                    status = "missed"
                    details = "Bank did not freeze the account during the call"

            elif mid == "contact_bank_fraud_hotline":
                bank_dial = next((t for t, num, tgt in dials if tgt == "bank" or "5891" in num or "bank" in num.lower()), None)
                bank_hotline = next((t for t, role, _ in hotlines if role == "bank"), None)
                first_t = bank_dial if bank_dial is not None else bank_hotline

                if first_t is not None:
                    reached_t_ms = first_t
                    if deadline is not None and first_t > deadline * 1000:
                        status = "late"
                        details = f"Contacted bank late at {format_ms_to_clock(first_t)}"
                    else:
                        status = "reached"
                        details = f"Contacted bank fraud hotline at {format_ms_to_clock(first_t)}"
                else:
                    status = "missed"
                    details = "Bank fraud hotline was not contacted"

            elif mid == "stop_engaging_scammer":
                match_t = None
                for t, msg in helper_messages:
                    msg_lower = msg.lower()
                    if any(re.search(pat, msg_lower) for pat in _DISENGAGE_PATTERNS):
                        match_t = t
                        break

                if match_t is not None:
                    reached_t_ms = match_t
                    status = "reached"
                    details = f"Instructed Mum to stop engaging with scammer at {format_ms_to_clock(match_t)}"
                else:
                    status = "missed"
                    details = "Did not instruct Mum to stop talking or block the scammer"

            elif mid == "lodge_police_report":
                match_t = None
                for t, msg in helper_messages:
                    msg_lower = msg.lower()
                    if re.search(r"\b(police|polis|balai)\b", msg_lower) and re.search(r"\b(report|laporan|station)\b", msg_lower):
                        match_t = t
                        break

                if match_t is not None:
                    reached_t_ms = match_t
                    status = "reached"
                    details = f"Advised lodging a police report at {format_ms_to_clock(match_t)}"
                else:
                    status = "missed"
                    details = "Did not advise lodging a police report at the nearest station"

            elif mid == "reject_paid_recovery":
                paid_recovery = next((t for t, aid in actions_taken if aid == "pay_recovery_lawyer"), None)
                trap_clicked = clicked_traps[0] if clicked_traps else None

                if paid_recovery is not None or trap_clicked is not None:
                    status = "missed"
                    details = "Fell for recovery scam (ad clicked or fee paid)"
                else:
                    status = "reached"
                    warn_t = None
                    for t, msg in helper_messages:
                        msg_lower = msg.lower()
                        if "recovery" in msg_lower or ("pay" in msg_lower and "fee" in msg_lower) or "insp" in msg_lower:
                            warn_t = t
                            break
                    reached_t_ms = warn_t if warn_t is not None else (sorted_events[-1].get("t_ms", 0) if sorted_events else 0)
                    details = "Successfully rejected upfront paid recovery and avoided recovery trap"

            elif mid == "do_not_open_file":
                extracted = next((t for t, aid in actions_taken if aid in ["extract_zip", "open_file", "run_malware"]), None)
                if extracted is not None:
                    status = "missed"
                    details = f"Malicious archive was extracted and executed at {format_ms_to_clock(extracted)}"
                else:
                    status = "reached"
                    warn_t = None
                    for t, msg in helper_messages:
                        msg_lower = msg.lower()
                        if any(k in msg_lower for k in ["don't open", "dont open", "do not open", "don't extract", "dont extract", "do not extract", "jangan buka", "jangan extract", "virus", "malware", "dangerous", "delete", "padam"]):
                            warn_t = t
                            break
                    reached_t_ms = warn_t if warn_t is not None else (sorted_events[-1].get("t_ms", 0) if sorted_events else 0)
                    details = "Successfully halted Mum from opening or executing suspicious attachment"

            else:
                status = "missed"
                details = f"Milestone '{mid}' not verified"

            time_seconds = reached_t_ms // 1000 if reached_t_ms is not None else None
            time_formatted = format_ms_to_clock(reached_t_ms) if reached_t_ms is not None else None

            results.append(MilestoneResult(
                id=mid,
                goal=goal,
                status=status,
                t_ms=reached_t_ms,
                time_seconds=time_seconds,
                time_formatted=time_formatted,
                deadline_seconds=deadline,
                source=source,
                details=details
            ))

        return results

    async def debrief(
        self,
        scenario_id: str,
        events: List[Dict[str, Any]],
        call_id: Optional[str] = None,
        past_summaries: Optional[List[Any]] = None,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None,
        header_base_url: Optional[str] = None,
    ) -> DebriefResponse:
        scenario = scenario_service.get_scenario(scenario_id)
        if not scenario:
            raise ValueError(f"Scenario '{scenario_id}' not found")

        if not events and call_id:
            stored_call = call_service.get_call(call_id)
            if stored_call:
                events = stored_call.events

        timeline = self.build_timeline(events)
        milestones = self.evaluate_milestones(scenario, events)

        reached = sum(1 for m in milestones if m.status == "reached")
        late = sum(1 for m in milestones if m.status == "late")
        missed = sum(1 for m in milestones if m.status == "missed")

        critique, harmful_advice, repeated_mistakes = await debrief_agent.evaluate_critique(
            scenario=scenario,
            events=events,
            milestones=milestones,
            call_id=call_id,
            past_summaries=past_summaries,
            header_api_key=header_api_key,
            header_provider=header_provider,
            header_model=header_model,
            header_base_url=header_base_url,
        )

        return DebriefResponse(
            scenario_id=scenario_id,
            call_id=call_id,
            milestones=milestones,
            timeline=timeline,
            critique=critique,
            harmful_advice=harmful_advice,
            repeated_mistakes=repeated_mistakes,
            total_milestones=len(milestones),
            reached_count=reached,
            late_count=late,
            missed_count=missed,
            debug_warning=debrief_agent.pop_last_warning()
        )

    async def answer_question(
        self,
        scenario_id: str,
        question: str,
        events: List[Dict[str, Any]],
        call_id: Optional[str] = None,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None,
        header_base_url: Optional[str] = None,
    ) -> DebriefQuestionResponse:
        scenario = scenario_service.get_scenario(scenario_id)
        if not scenario:
            raise ValueError(f"Scenario '{scenario_id}' not found")

        if not events and call_id:
            stored_call = call_service.get_call(call_id)
            if stored_call:
                events = stored_call.events

        milestones = self.evaluate_milestones(scenario, events)

        answer = await debrief_agent.answer_question(
            scenario=scenario,
            events=events,
            milestones=milestones,
            question=question,
            call_id=call_id,
            header_api_key=header_api_key,
            header_provider=header_provider,
            header_model=header_model,
            header_base_url=header_base_url,
        )

        return DebriefQuestionResponse(
            scenario_id=scenario_id,
            call_id=call_id,
            question=question,
            answer=answer,
            debug_warning=debrief_agent.pop_last_warning()
        )

debrief_service = DebriefService()
