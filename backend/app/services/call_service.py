import re
import uuid
from typing import Dict, Optional, List, Any
from app.schemas.call import CallEvent, CallState, StartCallResponse, CallTurnResponse, PrivacyPreview
from app.services.privacy import PrivacyService
from app.services.scenario_service import scenario_service

class CallService:
    def __init__(self):
        self._calls: Dict[str, CallState] = {}
        self._call_histories: Dict[str, List[Dict[str, str]]] = {}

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

    def record_event(self, call_id: str, event: CallEvent) -> CallEvent:
        state = self.get_call(call_id)
        if not state:
            raise ValueError(f"Call '{call_id}' not found")
        state.events.append(event)
        return event

    async def process_turn(
        self,
        call_id: str,
        user_message: str,
        t_ms: int = 0,
        conversation_history: Optional[List[Dict[str, Any]]] = None,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None,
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
            header_model=header_model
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
        call_hist.append({"role": "user", "content": user_message})
        call_hist.append({"role": "assistant", "content": response.reply})

        return response

    def resume_call(self, call_id: str) -> Optional[CallState]:
        state = self._calls.get(call_id)
        if not state:
            return None
        state.ended = False
        return state

    def reset_calls(self):
        self._calls.clear()
        self._call_histories.clear()

call_service = CallService()
