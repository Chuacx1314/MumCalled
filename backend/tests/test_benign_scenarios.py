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
async def test_benign_scenario_dialogue_reassurance_resolves_mum():
    scenario = scenario_service.get_scenario("maybank_maintenance_sms")
    assert scenario is not None

    # Turn 1: User calms Mum down and explains RM0.00 is just free SMS notice
    res = await VictimAgent.process_turn(
        scenario=scenario,
        user_message="Mum, don't worry, relax! The RM0.00 is just the bank's system maintenance broadcast notice. Your money is completely safe in your account, no hacker took it.",
        conversation_history=[],
        disclosed_fact_ids=[],
        turn_count=1,
        language="english"
    )
    # Mum should be relieved and resolved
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
