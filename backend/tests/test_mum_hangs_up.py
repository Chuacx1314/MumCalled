# Ticket 05 (call-realism). Written by the orchestrator; builders must not edit this file.
from app.agents.victim_agent import VictimAgent
from app.services.scenario_service import scenario_service
from app.services.call_service import call_service


def _prompt():
    sc = scenario_service.get_scenario("pdrm_saman_vbs_zip")
    state = call_service.create_call("pdrm_saman_vbs_zip").state
    return VictimAgent.build_system_prompt(sc, state).lower()


def test_prompt_covers_rudeness_warning_then_hangup():
    p = _prompt()
    assert "end_call" in p
    assert "rude" in p or "insult" in p
    assert "warn" in p


def test_prompt_covers_hanging_up_when_told_to_act():
    p = _prompt()
    assert "hang up" in p
    assert "bank" in p
