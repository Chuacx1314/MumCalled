import asyncio
import re
import uuid
from typing import Dict, Optional, List, Any
from app.schemas.call import CallEvent, CallState, StartCallResponse, CallTurnResponse, PrivacyPreview, PressureEventOut, PressureResponse
from app.services.privacy import PrivacyService
from app.services.scenario_service import scenario_service
from app.services.pressure_service import write_event_text, fallback_text

class CallService:
    def __init__(self):
        self._calls: Dict[str, CallState] = {}
        self._call_histories: Dict[str, List[Dict[str, str]]] = {}
        # One lock per call: helper turns and pressure turns for the same call run one at a time.
        self._locks: Dict[str, asyncio.Lock] = {}

    def _call_lock(self, call_id: str) -> asyncio.Lock:
        return self._locks.setdefault(call_id, asyncio.Lock())

    def parse_initial_loss(self, loss_str: str) -> float:
        if not loss_str:
            return 0.0
        # Extract numeric characters and decimal point
        match = re.search(r"[\d,]+(?:\.\d+)?", loss_str)
        if not match:
            return 0.0
        clean_num = match.group(0).replace(",", "")
        try:
            return float(clean_num)
        except ValueError:
            return 0.0

    def create_call(self, scenario_id: str) -> StartCallResponse:
        scenario = scenario_service.get_scenario(scenario_id)
        if not scenario:
            raise ValueError(f"Scenario '{scenario_id}' not found")

        call_id = f"call_{uuid.uuid4().hex[:12]}"
        initial_loss = self.parse_initial_loss(scenario.initial_loss)

        call_state = CallState(
            call_id=call_id,
            scenario_id=scenario_id,
            disclosed_facts=[],
            actions_taken=[],
            money_lost=initial_loss,
            frozen=False,
            ended=False
        )
        self._calls[call_id] = call_state

        opening = scenario.initial_call_opener or scenario.initial_call_opener_en or "Hello? Ah boy ah!!"
        self._call_histories[call_id] = [{"role": "assistant", "content": opening}]

        return StartCallResponse(
            call_id=call_id,
            scenario_id=scenario_id,
            opening_line=opening,
            initial_loss=initial_loss,
            state=call_state
        )

    def get_call(self, call_id: str) -> Optional[CallState]:
        return self._calls.get(call_id)

    @staticmethod
    def _is_duplicate_event(
        existing: CallEvent,
        incoming: CallEvent,
        opener_texts: Optional[set] = None,
    ) -> bool:
        if existing.type != incoming.type or existing.actor != incoming.actor:
            return False
        if (existing.t_ms or 0) != (incoming.t_ms or 0):
            return False
        if existing.payload == incoming.payload:
            return True
        if (
            incoming.type == "message"
            and (incoming.t_ms or 0) == 0
            and isinstance(existing.payload.get("text"), str)
            and isinstance(incoming.payload.get("text"), str)
        ):
            existing_text = existing.payload["text"].strip()
            incoming_text = incoming.payload["text"].strip()
            if existing_text == incoming_text:
                return True
            if (
                incoming.actor == "mum"
                and opener_texts
                and existing_text in opener_texts
                and incoming_text in opener_texts
            ):
                return True
        return False

    def record_event(self, call_id: str, event: CallEvent) -> CallEvent:
        state = self.get_call(call_id)
        if not state:
            raise ValueError(f"Call '{call_id}' not found")

        opener_texts: Optional[set] = None
        if event.type == "message" and event.actor == "mum" and (event.t_ms or 0) == 0:
            scenario = scenario_service.get_scenario(state.scenario_id)
            if scenario:
                opener_texts = {
                    t.strip()
                    for t in (scenario.initial_call_opener, scenario.initial_call_opener_en)
                    if isinstance(t, str) and t.strip()
                }

        duplicate = next(
            (ev for ev in state.events if self._is_duplicate_event(ev, event, opener_texts)),
            None,
        )
        if duplicate is None:
            state.events.append(event)

        if event.type == "call_ended":
            lock = self._locks.get(call_id)
            if lock is None or not lock.locked():
                self._locks.pop(call_id, None)
        return duplicate or event

    async def process_turn(
        self,
        call_id: str,
        user_message: str,
        t_ms: int = 0,
        conversation_history: Optional[List[Dict[str, Any]]] = None,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None,
        interrupted_text: Optional[str] = None,
    ) -> CallTurnResponse:
        async with self._call_lock(call_id):
            return await self._process_turn_locked(
                call_id, user_message, t_ms, conversation_history,
                header_api_key, header_provider, header_model, interrupted_text,
            )

    async def _process_turn_locked(
        self,
        call_id: str,
        user_message: str,
        t_ms: int,
        conversation_history: Optional[List[Dict[str, Any]]],
        header_api_key: Optional[str],
        header_provider: Optional[str],
        header_model: Optional[str],
        interrupted_text: Optional[str],
    ) -> CallTurnResponse:
        call_state = self.get_call(call_id)
        if not call_state:
            raise ValueError(f"Call '{call_id}' not found")

        scenario = scenario_service.get_scenario(call_state.scenario_id)
        if not scenario:
            raise ValueError(f"Scenario '{call_state.scenario_id}' not found")

        history = conversation_history or self._call_histories.get(call_id, [])

        from app.agents.victim_agent import VictimAgent
        response = await VictimAgent.process_call_turn(
            call_state=call_state,
            scenario=scenario,
            user_message=user_message,
            conversation_history=history,
            t_ms=t_ms,
            header_api_key=header_api_key,
            header_provider=header_provider,
            header_model=header_model,
            interrupted_text=interrupted_text,
        )

        # Privacy preview: what the AI received for this message after DLP masking.
        # Optional and best-effort; a masking error must not fail the turn.
        try:
            masked_text, masked_by = await PrivacyService.mask_text_with_source_async(user_message)
            response.privacy_preview = PrivacyPreview(masked_text=masked_text, masked_by=masked_by)
        except Exception:
            response.privacy_preview = None

        # Update server-side call history
        call_hist = self._call_histories.setdefault(call_id, [])
        if interrupted_text:
            # Mum's last line was cut off: keep only the words she actually got out.
            for entry in reversed(call_hist):
                if entry.get("role") == "assistant":
                    entry["content"] = interrupted_text
                    break
        call_hist.append({"role": "user", "content": user_message})
        call_hist.append({"role": "assistant", "content": response.reply})

        return response

    async def process_pressure(
        self,
        call_id: str,
        t_ms: int = 0,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None,
    ) -> PressureResponse:
        """
        Deliver scripted pressure events that are due at t_ms (each exactly once), then run one
        victim turn so Mum reacts to them out loud.
        """
        async with self._call_lock(call_id):
            return await self._process_pressure_locked(
                call_id, t_ms, header_api_key, header_provider, header_model,
            )

    async def _process_pressure_locked(
        self,
        call_id: str,
        t_ms: int,
        header_api_key: Optional[str],
        header_provider: Optional[str],
        header_model: Optional[str],
    ) -> PressureResponse:
        call_state = self.get_call(call_id)
        if not call_state:
            raise ValueError(f"Call '{call_id}' not found")
        scenario = scenario_service.get_scenario(call_state.scenario_id)
        if not scenario:
            raise ValueError(f"Scenario '{call_state.scenario_id}' not found")
        # Ended calls get no pressure, and the events stay due in case the call is resumed.
        if call_state.ended:
            return PressureResponse(events=[], reply=None, state=call_state, events_raw=[])

        due = [
            ev for ev in scenario.pressure_events
            if ev.at_s * 1000 <= t_ms and ev.id not in call_state.delivered_pressure_ids
        ]
        if not due:
            return PressureResponse(events=[], reply=None, state=call_state, events_raw=[])

        history = self._call_histories.setdefault(call_id, [])
        delivered: List[PressureEventOut] = []
        for ev in due:
            call_state.delivered_pressure_ids.append(ev.id)
            try:
                text = await write_event_text(
                    ev, scenario, call_state, history,
                    header_api_key=header_api_key,
                    header_provider=header_provider,
                    header_model=header_model,
                )
            except (ValueError, RuntimeError):
                # LLMClient raises RuntimeError on API failure and ValueError on empty output.
                text = fallback_text(ev)
            delivered.append(PressureEventOut(id=ev.id, kind=ev.kind, sender=ev.sender, subject=ev.subject, text=text))

        if call_state.ended:
            return PressureResponse(events=delivered, reply=None, state=call_state, events_raw=[])

        lines = []
        for item in delivered:
            head = f"{item.kind.replace('_', ' ')} from {item.sender}"
            if item.subject:
                head += f" (subject: {item.subject})"
            lines.append(f'- {head}: "{item.text}"')
        risky = [ev.risk_action_id for ev in due if ev.risk_action_id]
        risky_line = (
            f"Action ids you may use with take_action ONLY if your trigger guidance applies: {', '.join(risky)}.\n"
            if risky else ""
        )
        reaction_input = (
            "[Your phone just received new messages or a call. Your child cannot see them. "
            "React out loud to your child in character, in one or two short sentences.]\n"
            + "\n".join(lines) + "\n" + risky_line
        )

        from app.agents.victim_agent import VictimAgent
        turn = await VictimAgent.process_call_turn(
            call_state=call_state,
            scenario=scenario,
            user_message=reaction_input,
            conversation_history=list(history),
            t_ms=t_ms,
            header_api_key=header_api_key,
            header_provider=header_provider,
            header_model=header_model,
        )
        history.append({"role": "user", "content": reaction_input})
        history.append({"role": "assistant", "content": turn.reply})
        return PressureResponse(
            events=delivered,
            reply=turn.reply,
            state=call_state,
            events_raw=turn.events,
        )

    def acts_alone(self, call_id: str, t_ms: int = 0) -> CallTurnResponse:
        call_state = self.get_call(call_id)
        if not call_state:
            raise ValueError(f"Call '{call_id}' not found")

        if call_state.ended:
            return CallTurnResponse(
                call_id=call_state.call_id,
                reply="The call has already ended.",
                events=[],
                state=call_state,
            )

        if call_state.actions_taken is None:
            call_state.actions_taken = []

        t_ms = max(0, t_ms) if t_ms is not None else 0
        if call_state.events:
            last_event_t = max((ev.t_ms or 0 for ev in call_state.events), default=0)
            t_ms = max(t_ms, last_event_t)

        scenario = scenario_service.get_scenario(call_state.scenario_id)
        if not scenario:
            raise ValueError(f"Scenario '{call_state.scenario_id}' not found")

        def _action_id(act: Any) -> str:
            if isinstance(act, dict):
                return str(act.get("id") or "")
            return str(getattr(act, "id", None) or "")

        actions = (scenario.get("actions", []) if isinstance(scenario, dict) else getattr(scenario, "actions", [])) or []
        target_action = next(
            (act for act in actions if _action_id(act).startswith("transfer_") and _action_id(act) not in call_state.actions_taken),
            None,
        )
        if target_action is None:
            target_action = next(
                (act for act in actions if _action_id(act) and _action_id(act) not in call_state.actions_taken),
                None,
            )

        events: List[CallEvent] = []

        if target_action:
            target_id = _action_id(target_action)
            if target_id not in call_state.actions_taken:
                call_state.actions_taken.append(target_id)
            val = getattr(target_action, "money_effect", None)
            if val is None and isinstance(target_action, dict):
                val = target_action.get("money_effect")
            try:
                money_effect = float(val) if val is not None else 0.0
            except (ValueError, TypeError):
                money_effect = self.parse_initial_loss(str(val)) if val is not None else 0.0
            if money_effect:
                call_state.money_lost = money_effect

            sms_alert = getattr(target_action, "sms_alert", None)
            if sms_alert is None and isinstance(target_action, dict):
                sms_alert = target_action.get("sms_alert")

            if hasattr(target_action, "model_dump"):
                act_dict = target_action.model_dump()
            elif hasattr(target_action, "dict"):
                act_dict = target_action.dict()
            elif isinstance(target_action, dict):
                act_dict = dict(target_action)
            else:
                act_dict = {}

            events.append(CallEvent(
                type="action_taken",
                actor="mum",
                payload={
                    "action_id": target_id,
                    "action": act_dict,
                    "sms_alert": sms_alert,
                    "money_effect": money_effect,
                    "money_lost": call_state.money_lost,
                },
                t_ms=t_ms,
            ))

        call_state.ended = True
        events.append(CallEvent(
            type="call_ended",
            actor="mum",
            payload={"reason": "acted_alone"},
            t_ms=t_ms,
        ))

        for ev in events:
            self.record_event(call_id, ev)

        reply_text = "You're not answering, boy... the police officer is on the other line, I'll just do what he says. Bye first."
        call_hist = self._call_histories.setdefault(call_id, [])
        call_hist.append({"role": "assistant", "content": reply_text})

        return CallTurnResponse(
            call_id=call_state.call_id,
            reply=reply_text,
            events=events,
            state=call_state,
        )

    def resume_call(self, call_id: str) -> Optional[CallState]:
        state = self._calls.get(call_id)
        if not state:
            return None
        state.ended = False
        return state

    def reset_calls(self):
        self._calls.clear()
        self._call_histories.clear()
        self._locks.clear()

call_service = CallService()
