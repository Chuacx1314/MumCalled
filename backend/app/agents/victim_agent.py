import asyncio
import re
import json
from typing import List, Dict, Tuple, Optional, Any
from app.schemas.scenario import ScenarioDetail, HiddenFact
from app.schemas.call import CallState, CallEvent, CallTurnResponse
from app.schemas.chat import ChatMessage, ChatTurnResponse
from app.services.llm_client import LLMClient, ToolCall, ToolCallList

TOOL_DIRECTIVE_RE = re.compile(
    r"\[(?P<name>set_mood|reveal_fact|send_sms|end_call|take_action)"
    r"(?:\s*(?::|=)\s*(?P<colon_arg>[^\]]+)|\s*\((?P<paren_arg>[^)]*)\))?\s*\]",
    re.IGNORECASE,
)
LEADING_BARE_TOOL_RE = re.compile(
    r"^\s*(?P<name>set_mood|reveal_fact|send_sms|end_call|take_action)"
    r"(?:\s*(?::|=)\s*(?P<colon_arg>[^\n]+)|\s*\((?P<paren_arg>[^)]*)\))\s*[:\-]?\s*",
    re.IGNORECASE,
)

MUM_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "set_mood",
            "description": "Report Mum's emotional mood each turn as the conversation progresses.",
            "parameters": {
                "type": "object",
                "properties": {
                    "mood": {
                        "type": "string",
                        "enum": ["panicked", "anxious", "calmer", "calm"],
                        "description": "Mum's current mood: panicked, anxious, calmer, or calm."
                    }
                },
                "required": ["mood"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "reveal_fact",
            "description": "Disclose a hidden fact from memory to the helper when they ask relevant diagnostic questions.",
            "parameters": {
                "type": "object",
                "properties": {
                    "fact_id": {
                        "type": "string",
                        "description": "The exact id of the hidden fact to disclose."
                    }
                },
                "required": ["fact_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "send_sms",
            "description": "Forward a suspicious SMS, message, link, or evidence item to the helper's chat when requested.",
            "parameters": {
                "type": "object",
                "properties": {
                    "evidence_id": {
                        "type": "string",
                        "description": "The exact id of the evidence item to send."
                    }
                },
                "required": ["evidence_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "end_call",
            "description": "Hang up only under the hang-up rules: reason 'rude' when the child is rude to Mum again after one warning, or reason 'told_to_act' when the child tells Mum to hang up and go do something off the phone (call the bank, go to the bank). Never hang up for any other reason.",
            "parameters": {
                "type": "object",
                "properties": {
                    "reason": {
                        "type": "string",
                        "description": "Reason for ending the call."
                    }
                },
                "required": ["reason"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "take_action",
            "description": "Take an action defined in the scenario (such as paying a fee or extracting a file) when advice is slow or wrong.",
            "parameters": {
                "type": "object",
                "properties": {
                    "action_id": {
                        "type": "string",
                        "description": "The exact id of the scenario action to execute."
                    }
                },
                "required": ["action_id"]
            }
        }
    }
]

class VictimAgent:
    """
    Victim Persona Agent: Autonomous tool-using agent portraying a distressed
    Malaysian mother ("Mum"). Guided by scenario facts and call state.
    Each turn Mum replies in character and may call set_mood, reveal_fact, send_sms, end_call or take_action.
    Never gives instructions to the helper. Speaks English with light Manglish.
    """

    @staticmethod
    def build_system_prompt(scenario: ScenarioDetail, call_state: CallState) -> str:
        facts = scenario.hidden_facts or scenario.ground_truth_facts or []
        facts_lines = []
        for f in facts:
            status = "already disclosed" if f.id in call_state.disclosed_facts else "hidden in your memory (disclose ONLY if helper asks)"
            facts_lines.append(f"- ID: {f.id} | [{status}]: {f.fact}")
        facts_summary = "\n".join(facts_lines) if facts_lines else "None"

        evidence_lines = []
        for ev in scenario.evidence:
            evidence_lines.append(f"- ID: {ev.id} | Type: {ev.type} | Title: {ev.title} | Content: {ev.content}")
        evidence_summary = "\n".join(evidence_lines) if evidence_lines else "None"

        actions_lines = []
        for act in scenario.actions:
            guidance = f" | Trigger: {act.trigger_guidance}" if act.trigger_guidance else ""
            status = "already taken" if act.id in call_state.actions_taken else "available"
            actions_lines.append(f"- ID: {act.id} | [{status}] | Desc: {act.description} | Loss: RM {act.money_effect}{guidance}")
        actions_summary = "\n".join(actions_lines) if actions_lines else "None"

        if getattr(call_state, "mood", "panicked") in ("calmer", "calm"):
            voice_rule = "5. VOICE: put 1 to 2 ElevenLabs audio tags in each reply, such as [sighs], [relieved], [sniffles], [whispers]. The audio tag goes inside the spoken line, in square brackets. Speak in a noticeably calmer, reassured tone: more complete sentences, steady breathing, listening attentively to your child."
        else:
            voice_rule = '5. VOICE: put 1 to 2 ElevenLabs audio tags in each reply, such as [gasps], [panicked], [crying], [sighs], [whispers]. The audio tag goes inside the spoken line, in square brackets. Speak like an anxious, distressed person: short broken sentences, repeats ("aiyo... aiyo"), trailing off mid-sentence.'

        return f"""You are "Mum", a distressed Malaysian mother in an emergency crisis phone call with your child (the helper).
You speak natural English with light colloquial Manglish expressions ("Aiyo", "lah", "lor", "mah", "alamak", "die already"). Keep your spoken lines short (1 to 2 punchy sentences, under 30 words total).

CRITICAL CONVERSATION RULES:
1. You are the victim seeking guidance from your child. You NEVER tell the helper what to do, never give solutions, and never unprompted ask them to dial 997 or activate the kill switch.
2. English with light Manglish only. No Chinese characters.
3. You have tools:
   - set_mood(mood): Call set_mood EVERY turn. Valid moods: "panicked", "anxious", "calmer", "calm". You start panicked. Calm, clear advice lowers your mood one step (panicked -> anxious -> calmer -> calm). Pressure, rudeness, or confusion raises it.
   - reveal_fact(fact_id): Call this ONLY when your child asks relevant diagnostic questions about what happened.
   - send_sms(evidence_id): Call this ONLY when your child asks to see or forward the message, link, file, or transaction alert.
   - end_call(reason): Call this ONLY to hang up. Hang-up rules:
     a. RUDE: if your child is rude to you, insults you, or talks nonsense, first warn them ONCE in character, e.g. "If you talk to mummy like that I hang up ah!". If they do it again, say one short line and call end_call(reason="rude").
     b. TOLD TO ACT: if your child tells you to hang up and go do something (call the bank, go to the bank, switch off the laptop), say one short okay line and call end_call(reason="told_to_act").
     c. Do NOT hang up otherwise. Keep talking to your child while the call is still going.
   - take_action(action_id): Call this ONLY if you execute an action under panic or bad advice.
4. Always reply in character to your child.
{voice_rule}

=== CURRENT MOOD ===
Your current mood is: {getattr(call_state, "mood", "panicked")}

=== CHARACTER PROFILE ===
{scenario.victim_persona}

=== WHAT HAPPENED ===
{scenario.incident_outline}

=== FACTS IN YOUR MEMORY (Call reveal_fact to disclose when asked) ===
{facts_summary}

=== EVIDENCE ITEMS (Call send_sms to forward when asked) ===
{evidence_summary}

=== ACTIONS POSSIBLE ===
{actions_summary}
"""

    @staticmethod
    def _parse_inline_tool_arg(name: str, raw_arg: Optional[str]) -> Dict[str, Any]:
        if not raw_arg:
            return {"reason": "Call ended"} if name == "end_call" else {}
        arg_str = raw_arg.strip()
        key_map = {
            "set_mood": "mood",
            "reveal_fact": "fact_id",
            "send_sms": "evidence_id",
            "end_call": "reason",
            "take_action": "action_id",
        }
        target_key = key_map.get(name, "value")
        # Handle key=value or key: value forms like mood="panicked"
        m = re.match(r"^(?:mood|fact_id|evidence_id|reason|action_id)\s*[:=]\s*(.+)$", arg_str, flags=re.IGNORECASE)
        if m:
            arg_str = m.group(1).strip()
        arg_str = arg_str.strip().strip('"\'“”‘’')
        if not arg_str:
            return {"reason": "Call ended"} if name == "end_call" else {}
        return {target_key: arg_str}

    @classmethod
    def _extract_and_strip_inline_directives(
        cls,
        reply_text: str,
        existing_tools: List[ToolCall],
    ) -> Tuple[str, List[ToolCall]]:
        if not reply_text:
            return reply_text, []

        extracted: List[ToolCall] = []
        existing_names = {tc.name for tc in existing_tools}

        def _record(name_raw: str, raw_arg: Optional[str]) -> None:
            name = name_raw.lower()
            args = cls._parse_inline_tool_arg(name, raw_arg)
            if name not in existing_names and not any(t.name == name for t in extracted):
                extracted.append(ToolCall(name=name, arguments=args))

        def _repl_bracket(match: re.Match) -> str:
            _record(match.group("name"), match.group("colon_arg") or match.group("paren_arg"))
            return " "

        cleaned = TOOL_DIRECTIVE_RE.sub(_repl_bracket, reply_text)
        m_bare = LEADING_BARE_TOOL_RE.match(cleaned)
        if m_bare:
            _record(m_bare.group("name"), m_bare.group("colon_arg") or m_bare.group("paren_arg"))
            cleaned = cleaned[m_bare.end():]

        cleaned = re.sub(r" {2,}", " ", cleaned).strip()
        return cleaned, extracted

    @classmethod
    async def process_call_turn(
        cls,
        call_state: CallState,
        scenario: ScenarioDetail,
        user_message: str,
        conversation_history: Optional[List[Dict[str, str]]] = None,
        t_ms: int = 0,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None,
        interrupted_text: Optional[str] = None,
    ) -> CallTurnResponse:
        if call_state.ended:
            return CallTurnResponse(
                call_id=call_state.call_id,
                reply="The call has already ended.",
                events=[],
                state=call_state
            )

        system_instruction = cls.build_system_prompt(scenario, call_state)

        llm_messages: List[Dict[str, str]] = []
        if conversation_history:
            for m in conversation_history[-8:]:
                role = "user" if m.get("role") in ["user", "helper"] else "assistant"
                llm_messages.append({"role": role, "content": m.get("content", "")})

        turn_content = user_message
        if interrupted_text:
            turn_content = (
                f"[You were cut off mid-sentence after saying: '{interrupted_text}'. "
                "React naturally to being interrupted, e.g. 'Okay okay, I'm listening.']\n"
                + user_message
            )
        llm_messages.append({"role": "user", "content": turn_content})

        # LLM call with 1 retry on failure
        raw_response = None
        for attempt in range(2):
            try:
                raw_response = await asyncio.wait_for(
                    LLMClient.generate_response(
                        messages=llm_messages,
                        system_instruction=system_instruction,
                        temperature=0.7,
                        tools=MUM_TOOLS,
                        header_api_key=header_api_key,
                        header_provider=header_provider,
                        header_model=header_model,
                        timeout=4.5
                    ),
                    timeout=5.0
                )
                break
            except Exception as exc:
                if attempt == 1:
                    # Retry also failed -> neutral fallback with debug warning
                    err_str = str(exc)
                    warning = None
                    if "429" in err_str or "RESOURCE_EXHAUSTED" in err_str or "quota" in err_str.lower():
                        warning = "Gemini quota limit reached (429 RESOURCE_EXHAUSTED). Switched to offline response."
                    elif isinstance(exc, asyncio.TimeoutError):
                        warning = "Gemini response timed out (>4.5s). Switched to offline response."
                    elif "503" in err_str:
                        warning = "Gemini service temporarily unavailable (503). Switched to offline response."
                    return CallTurnResponse(
                        call_id=call_state.call_id,
                        reply="Sorry, line bad, say again?",
                        events=[],
                        state=call_state,
                        debug_warning=warning
                    )

        tool_calls: List[ToolCall] = []
        reply_text = ""

        if isinstance(raw_response, (list, ToolCallList)):
            for item in raw_response:
                if isinstance(item, ToolCall):
                    tool_calls.append(item)
                elif isinstance(item, dict) and "name" in item:
                    tool_calls.append(ToolCall(name=item["name"], arguments=item.get("arguments", item.get("args", {}))))
            reply_text = getattr(raw_response, "text", None) or ""
        elif isinstance(raw_response, str):
            cleaned = raw_response.strip()
            if cleaned.startswith("```"):
                cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
                cleaned = re.sub(r"\s*```$", "", cleaned).strip()
            # If model output raw JSON format
            if cleaned.startswith("{") and cleaned.endswith("}"):
                try:
                    data = json.loads(cleaned)
                    if "reply" in data or "text" in data:
                        reply_text = str(data.get("reply") or data.get("text") or "")
                    if "tool_calls" in data and isinstance(data["tool_calls"], list):
                        for tc in data["tool_calls"]:
                            tool_calls.append(ToolCall(name=tc.get("name", ""), arguments=tc.get("arguments", tc.get("args", {}))))
                    elif "name" in data and isinstance(data["name"], str):
                        tool_calls.append(ToolCall(name=data["name"], arguments=data.get("arguments", data.get("args", {}))))
                except Exception:
                    reply_text = cleaned
            else:
                reply_text = cleaned

        if reply_text:
            reply_text, inline_tools = cls._extract_and_strip_inline_directives(reply_text, tool_calls)
            if inline_tools:
                tool_calls.extend(inline_tools)

        if not reply_text and tool_calls:
            # Update mood and refresh system prompt before fallback speech generation
            for tc in tool_calls:
                if tc.name == "set_mood":
                    tc_args = tc.arguments or {}
                    if isinstance(tc_args, str):
                        try:
                            tc_parsed = json.loads(tc_args)
                            if isinstance(tc_parsed, (dict, str)):
                                tc_args = tc_parsed
                        except Exception:
                            pass
                    if isinstance(tc_args, dict):
                        mood_val = tc_args.get("mood")
                    elif isinstance(tc_args, str):
                        mood_val = tc_args
                    else:
                        mood_val = None
                    norm_val = mood_val.strip().lower() if isinstance(mood_val, str) else None
                    if norm_val in {"panicked", "anxious", "calmer", "calm"}:
                        call_state.mood = norm_val
                        system_instruction = cls.build_system_prompt(scenario, call_state)
                        break

            # Attempt to get spoken reply if model returned only tool calls
            try:
                follow_msgs = list(llm_messages) + [
                    {"role": "assistant", "content": f"Called tools: {[t.name for t in tool_calls]}"},
                    {"role": "user", "content": "Speak to your child in character now in 1 sentence."}
                ]
                follow_res = await asyncio.wait_for(
                    LLMClient.generate_response(
                        messages=follow_msgs,
                        system_instruction=system_instruction,
                        temperature=0.7,
                        header_api_key=header_api_key,
                        header_provider=header_provider,
                        header_model=header_model,
                        timeout=3.5
                    ),
                    timeout=4.0
                )
                if isinstance(follow_res, str):
                    reply_text = follow_res
                elif getattr(follow_res, "text", None):
                    reply_text = follow_res.text
                if reply_text:
                    reply_text, _ = cls._extract_and_strip_inline_directives(reply_text, tool_calls)
            except Exception:
                pass

            if not reply_text:
                # Fast in-character speech synthesis when model emits only tool calls (0.000s)
                mood = getattr(call_state, "mood", "panicked")
                tc_names = [tc.name for tc in tool_calls]
                if "end_call" in tc_names:
                    reply_text = "Okay okay, I go do what you say now, hanging up now ah!"
                elif "send_sms" in tc_names:
                    reply_text = "I sent the screenshot to your WhatsApp already, go check your phone!"
                elif "reveal_fact" in tc_names:
                    reply_text = "Wait, let me tell you... that is what happened just now!"
                elif mood == "calm":
                    reply_text = "Okay, thank goodness you're here. I feel much safer now."
                elif mood == "calmer":
                    reply_text = "Okay okay, I'm listening to you. Tell me what to do step by step."
                elif mood == "anxious":
                    reply_text = "Aiyoh, I'm so worried... are you sure my bank account will be okay?"
                else:
                    reply_text = "Aiyoh so scary ah! My hands are shaking! What should I do?!" 

        # Validate and apply tool calls
        events: List[CallEvent] = []
        facts = scenario.hidden_facts or scenario.ground_truth_facts or []

        for tc in tool_calls:
            name = tc.name
            args = tc.arguments or {}
            if isinstance(args, str):
                try:
                    parsed_args = json.loads(args)
                    if isinstance(parsed_args, (dict, str)):
                        args = parsed_args
                except Exception:
                    pass

            if name == "reveal_fact":
                fact_id = args.get("fact_id") if isinstance(args, dict) else None
                fact_obj = next((f for f in facts if f.id == fact_id), None)
                if fact_obj:
                    if fact_id not in call_state.disclosed_facts:
                        call_state.disclosed_facts.append(fact_id)
                    events.append(CallEvent(
                        type="fact_revealed",
                        actor="mum",
                        payload={"fact_id": fact_id, "fact": fact_obj.fact},
                        t_ms=t_ms
                    ))
                else:
                    events.append(CallEvent(
                        type="tool_rejected",
                        actor="system",
                        payload={"tool": "reveal_fact", "reason": f"Unknown fact_id '{fact_id}'"},
                        t_ms=t_ms
                    ))

            elif name == "send_sms":
                evidence_id = args.get("evidence_id") if isinstance(args, dict) else None
                ev_obj = next((e for e in scenario.evidence if e.id == evidence_id), None)
                if ev_obj:
                    ev_dict = ev_obj.model_dump() if hasattr(ev_obj, "model_dump") else ev_obj.dict()
                    events.append(CallEvent(
                        type="evidence_sent",
                        actor="mum",
                        payload={"evidence_id": evidence_id, "evidence": ev_dict},
                        t_ms=t_ms
                    ))
                else:
                    events.append(CallEvent(
                        type="tool_rejected",
                        actor="system",
                        payload={"tool": "send_sms", "reason": f"Unknown evidence_id '{evidence_id}'"},
                        t_ms=t_ms
                    ))

            elif name == "set_mood":
                if isinstance(args, dict):
                    mood_arg = args.get("mood")
                elif isinstance(args, str):
                    mood_arg = args
                else:
                    mood_arg = None
                norm_mood = mood_arg.strip().lower() if isinstance(mood_arg, str) else None
                if norm_mood in {"panicked", "anxious", "calmer", "calm"}:
                    call_state.mood = norm_mood
                else:
                    events.append(CallEvent(
                        type="tool_rejected",
                        actor="system",
                        payload={"tool": "set_mood", "reason": f"Unknown mood '{mood_arg}'"},
                        t_ms=t_ms
                    ))

            elif name == "end_call":
                reason = args.get("reason", "Call ended") if isinstance(args, dict) else "Call ended"
                call_state.ended = True
                events.append(CallEvent(
                    type="call_ended",
                    actor="mum",
                    payload={"reason": reason},
                    t_ms=t_ms
                ))

            elif name == "take_action":
                action_id = args.get("action_id") if isinstance(args, dict) else None
                act_obj = next((a for a in scenario.actions if a.id == action_id), None)
                if act_obj:
                    if action_id not in call_state.actions_taken:
                        call_state.actions_taken.append(action_id)
                        if act_obj.money_effect:
                            call_state.money_lost += act_obj.money_effect
                    act_dict = act_obj.model_dump() if hasattr(act_obj, "model_dump") else act_obj.dict()
                    events.append(CallEvent(
                        type="action_taken",
                        actor="mum",
                        payload={
                            "action_id": action_id,
                            "action": act_dict,
                            "sms_alert": act_obj.sms_alert,
                            "money_effect": act_obj.money_effect,
                            "money_lost": call_state.money_lost
                        },
                        t_ms=t_ms
                    ))
                else:
                    events.append(CallEvent(
                        type="tool_rejected",
                        actor="system",
                        payload={"tool": "take_action", "reason": f"Unknown action_id '{action_id}'"},
                        t_ms=t_ms
                    ))

        if not reply_text:
            if call_state.ended:
                reply_text = "Okay boy, mummy do what you say, bye bye."
            elif call_state.mood in ("calmer", "calm"):
                reply_text = "Okay boy, mummy listening to you."
            else:
                reply_text = "Aiyo boy ah, help me please!"

        return CallTurnResponse(
            call_id=call_state.call_id,
            reply=reply_text,
            events=events,
            state=call_state
        )

    @classmethod
    async def process_turn(
        cls,
        scenario: ScenarioDetail,
        user_message: str,
        conversation_history: List[ChatMessage],
        disclosed_fact_ids: List[str],
        turn_count: int,
        call_mode: bool = True,
        language: str = "english",
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None,
        call_id: Optional[str] = None,
        mood: Optional[str] = "panicked",
    ) -> ChatTurnResponse:
        """
        Backward-compatible adapter for /api/chat/turn callers.
        Uses process_call_turn under the hood.
        """
        # No keyword overrides: Mum's own reply and end_call decide how the call goes (spec S4).
        MOOD_MAP = {
            "panicked": ("PANIC_MAX", "Panicked", 90),
            "anxious": ("ANXIOUS", "Anxious", 60),
            "calmer": ("PANIC_ANXIOUS", "Calmer", 35),
            "calm": ("CALM", "Calm", 10),
        }
        norm_mood = mood.strip().lower() if isinstance(mood, str) else None
        seed_mood = norm_mood if norm_mood in MOOD_MAP else "panicked"

        dummy_state = CallState(
            call_id=call_id or "legacy_call",
            scenario_id=scenario.id,
            disclosed_facts=list(disclosed_fact_ids),
            actions_taken=[],
            money_lost=0.0,
            frozen=False,
            ended=False,
            mood=seed_mood
        )

        history_dicts = [{"role": m.role, "content": m.content} for m in conversation_history]
        turn_res = await cls.process_call_turn(
            call_state=dummy_state,
            scenario=scenario,
            user_message=user_message,
            conversation_history=history_dicts,
            t_ms=0,
            header_api_key=header_api_key,
            header_provider=header_provider,
            header_model=header_model
        )

        new_disclosed = [
            e.payload["fact_id"] for e in turn_res.events if e.type == "fact_revealed" and "fact_id" in e.payload
        ]
        evidence_sent = any(e.type == "evidence_sent" for e in turn_res.events)
        suggest_hangup = turn_res.state.ended

        current_mood = turn_res.state.mood if turn_res.state.mood in MOOD_MAP else "panicked"
        mood_state, mood_label, mood_panic_index = MOOD_MAP[current_mood]

        return ChatTurnResponse(
            reply=turn_res.reply,
            emotional_state="RESOLVED" if suggest_hangup else mood_state,
            emotional_label="Secured" if suggest_hangup else mood_label,
            panic_index=5 if suggest_hangup else mood_panic_index,
            status_capsule="Call Ended" if suggest_hangup else "Awaiting Guidance",
            new_disclosed_fact_ids=new_disclosed,
            recovery_trap_active=False,
            suggest_hangup=suggest_hangup,
            detected_intents=[],
            crisis_escalated=False,
            evidence_collected=evidence_sent,
            file_forwarded=evidence_sent,
            events=[e.model_dump() if hasattr(e, "model_dump") else e.dict() for e in turn_res.events],
            mood=current_mood,
            debug_warning=turn_res.debug_warning,
        )
