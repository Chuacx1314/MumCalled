# Ticket 27 (call-realism). Written by the orchestrator; builders must not edit this file.
import asyncio
from app.schemas.call import CallState, CallEvent
from app.services import pressure_service
from app.services.scenario_service import scenario_service


def _prompt_for(state, monkeypatch):
    seen = {}

    async def fake(messages, **kw):
        seen["prompt"] = messages[0]["content"]
        return "Pay now"

    monkeypatch.setattr(pressure_service.LLMClient, "generate_response", staticmethod(fake))
    sc = scenario_service.get_scenario("pos_laju_fpx")
    asyncio.run(pressure_service.write_event_text(sc.pressure_events[0], sc, state, []))
    return seen["prompt"]


def test_blocked_risky_action_escalates(monkeypatch):
    st = CallState(call_id="c", scenario_id="pos_laju_fpx",
                   events=[CallEvent(type="tool_rejected", actor="victim", payload={})])
    assert "push harder" in _prompt_for(st, monkeypatch)


def test_calm_call_stays_steady(monkeypatch):
    st = CallState(call_id="c", scenario_id="pos_laju_fpx")
    assert "push harder" not in _prompt_for(st, monkeypatch)
