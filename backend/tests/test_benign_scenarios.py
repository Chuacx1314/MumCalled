import pytest
from app.services.scenario_service import scenario_service
from app.agents.victim_agent import VictimAgent
from app.schemas.chat import ChatMessage

def test_benign_presets_exist_and_validate():
    expected_ids = [
        "maybank_maintenance_sms",
        "pos_laju_guardhouse_parcel",
        "relative_wedding_ecard",
        "klinik_kesihatan_appointment"
    ]
    for sid in expected_ids:
        scenario = scenario_service.get_scenario(sid)
        assert scenario is not None, f"Scenario {sid} failed to load"
        assert scenario.is_benign is True, f"Scenario {sid} is not marked benign"
        assert scenario.phase == "pre_incident"
        assert scenario.forensic_blueprint is not None
        assert scenario.forensic_blueprint.threat_score == 0
        assert scenario.forensic_blueprint.risk_level == "SAFE"
        assert len(scenario.ground_truth_facts) >= 2
        assert scenario.rubric_benchmarks is not None

@pytest.mark.asyncio
async def test_benign_scenario_reassurance_is_judged_by_mum_not_keywords(fake_llm):
    """
    Spec S4: the legacy /api/chat/turn adapter has no keyword overrides. A reassurance
    message does not resolve the call by itself; Mum's own reply (and end_call) decide.
    """
    from app.services.llm_client import ToolCall, ToolCallList
    scenario = scenario_service.get_scenario("maybank_maintenance_sms")
    assert scenario is not None

    fake_llm.set_responses([
        ToolCallList([], text="Are you sure? Why did RM0.00 come up on my phone then?")
    ])
    res = await VictimAgent.process_turn(
        scenario=scenario,
        user_message="Mum, don't worry, relax! The RM0.00 is just the bank's system maintenance broadcast notice.",
        conversation_history=[],
        disclosed_fact_ids=[],
        turn_count=1,
        language="english"
    )
    assert res.reply == "Are you sure? Why did RM0.00 come up on my phone then?"
    assert res.suggest_hangup is False
    assert res.emotional_state != "RESOLVED"


@pytest.mark.asyncio
async def test_benign_scenario_mum_hangs_up_via_end_call_after_reassurance(fake_llm):
    """
    Spec S4: when Mum is satisfied she hangs up through the end_call tool, and the
    legacy adapter reports the call as resolved.
    """
    from app.services.llm_client import ToolCall, ToolCallList
    scenario = scenario_service.get_scenario("maybank_maintenance_sms")
    assert scenario is not None

    fake_llm.set_responses([
        ToolCallList([ToolCall(name="end_call", arguments={"reason": "Reassured it is only a notice"})],
                     text="Ok ok, I trust you. Bye bye!")
    ])
    res = await VictimAgent.process_turn(
        scenario=scenario,
        user_message="Mum, don't worry, relax! The RM0.00 is just the bank's system maintenance broadcast notice.",
        conversation_history=[],
        disclosed_fact_ids=[],
        turn_count=1,
        language="english"
    )
    assert res.reply == "Ok ok, I trust you. Bye bye!"
    assert res.emotional_state == "RESOLVED"
    assert res.suggest_hangup is True
    assert res.crisis_escalated is False


def test_random_scenario_sampling_diversity():
    samples = [scenario_service.get_random_scenario() for _ in range(30)]
    scam_count = sum(1 for s in samples if not getattr(s, "is_benign", False))
    benign_count = sum(1 for s in samples if getattr(s, "is_benign", False))

    # Over 30 random draws, both scam and benign scenarios must appear
    assert scam_count > 0, "No scam scenario drawn in random sampling"
    assert benign_count > 0, "No benign scenario drawn in random sampling"
