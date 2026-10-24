import re
import uuid
from typing import Dict, Optional, Any
from app.schemas.call import CallState, StartCallResponse
from app.services.scenario_service import scenario_service

class CallService:
    def __init__(self):
        self._calls: Dict[str, CallState] = {}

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
        return StartCallResponse(
            call_id=call_id,
            scenario_id=scenario_id,
            opening_line=opening,
            initial_loss=initial_loss,
            state=call_state
        )

    def get_call(self, call_id: str) -> Optional[CallState]:
        return self._calls.get(call_id)

    def record_event(self, call_id: str, event_data: Dict[str, Any]) -> Dict[str, Any]:
        state = self.get_call(call_id)
        if not state:
            raise ValueError(f"Call '{call_id}' not found")
        state.events.append(event_data)
        return event_data

    def reset_calls(self):
        self._calls.clear()

call_service = CallService()
