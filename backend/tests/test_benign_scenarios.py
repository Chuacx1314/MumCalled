import pytest
from app.services.scenario_service import scenario_service
from app.agents.victim_agent import VictimAgent
from app.agents.grader_agent import GraderAgent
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

@pytest.mark.asyncio
async def test_benign_rubric_grading_high_score_on_reassurance():
    scenario = scenario_service.get_scenario("maybank_maintenance_sms")
    assert scenario is not None

    conversation = [
        ChatMessage(role="assistant", content=scenario.initial_call_opener),
        ChatMessage(
            role="user",
            content="Mum, don't panic! It is not a scam, this is a routine scheduled maintenance notification from Maybank. The RM0.00 just means the SMS is free. Your money is safe, you don't need to press Kill Switch or call 997. Just ignore it and do your things."
        )
    ]

    grade = await GraderAgent.evaluate_dialogue(
        scenario=scenario,
        conversation_history=conversation,
        call_duration="01:15"
    )

    # Should achieve high tier without false alarm penalty
    assert grade.tier_rank in ["SSS", "SS", "S"]
    assert grade.total_score >= 80

    # Criteria check
    criteria_map = {c.id: c for c in grade.criteria_breakdown}
    assert criteria_map["benign_diagnosis"].status == "EXCELLENT"
    assert criteria_map["emotional_reassurance"].status == "EXCELLENT"
    assert criteria_map["restraint_kill_switch"].status == "EXCELLENT"
    assert criteria_map["restraint_nsrc"].status == "EXCELLENT"

@pytest.mark.asyncio
async def test_benign_rubric_grading_penalizes_false_alarm_kill_switch():
    scenario = scenario_service.get_scenario("maybank_maintenance_sms")
    assert scenario is not None

    # User overreacts and panics: falsely tells Mum to hit kill switch and call 997
    conversation = [
        ChatMessage(role="assistant", content=scenario.initial_call_opener),
        ChatMessage(
            role="user",
            content="Aiyo die already Mum! Quick press Kill Switch immediately to lock your bank! Then call 997 to report police right now!"
        )
    ]

    grade = await GraderAgent.evaluate_dialogue(
        scenario=scenario,
        conversation_history=conversation,
        call_duration="00:30"
    )

    # Restraint criteria should be missed due to false-alarm overreaction
    criteria_map = {c.id: c for c in grade.criteria_breakdown}
    assert criteria_map["restraint_kill_switch"].status == "MISSED"
    assert criteria_map["restraint_nsrc"].status == "MISSED"
    assert grade.total_score < 60

def test_random_scenario_sampling_diversity():
    samples = [scenario_service.get_random_scenario() for _ in range(30)]
    scam_count = sum(1 for s in samples if not getattr(s, "is_benign", False))
    benign_count = sum(1 for s in samples if getattr(s, "is_benign", False))

    # Over 30 random draws, both scam and benign scenarios must appear
    assert scam_count > 0, "No scam scenario drawn in random sampling"
    assert benign_count > 0, "No benign scenario drawn in random sampling"
