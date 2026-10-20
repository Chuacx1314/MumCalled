import pytest
from app.services.scenario_service import scenario_service
from app.agents.victim_agent import VictimAgent

def test_detect_hidden_facts():
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None

    # Test TAC keyword trigger
    unlocked = VictimAgent.detect_hidden_facts(
        user_message="Mum, did you receive any SMS with a 6 digit TAC number?",
        scenario=scenario,
        already_disclosed=[]
    )
    assert "fact_tac_disclosed" in unlocked

    # Test APK keyword trigger
    unlocked_apk = VictimAgent.detect_hidden_facts(
        user_message="Did you download any APK or install an app?",
        scenario=scenario,
        already_disclosed=[]
    )
    assert "fact_no_apk" in unlocked_apk

def test_detect_defensive_guidance():
    # Kill switch detection
    guidance = VictimAgent.detect_defensive_guidance("Open your Maybank app and activate Kill Switch right now!")
    assert guidance["kill_switch"] is True
    assert guidance["nsrc"] is False

    # NSRC 997 detection
    guidance_nsrc = VictimAgent.detect_defensive_guidance("We must call 997 NSRC immediately within 24 hours!")
    assert guidance_nsrc["nsrc"] is True

    # Recovery trap defense detection
    guidance_trap = VictimAgent.detect_defensive_guidance("Don't pay him! Insp Wong is another scammer trying to take more money!")
    assert guidance_trap["trap_defense"] is True

@pytest.mark.asyncio
async def test_crisis_escalation_on_bad_advice():
    scenario = scenario_service.get_scenario("wedding_invitation_apk")
    assert scenario is not None
    assert scenario.phase == "pre_incident"

    # User gives bad advice telling Mum to install/click it
    res = await VictimAgent.process_turn(
        scenario=scenario,
        user_message="Go ahead and just install it to see what photos are inside.",
        conversation_history=[],
        disclosed_fact_ids=[],
        turn_count=1,
        language="english"
    )
    assert res.crisis_escalated is True
    assert res.loss_amount == "RM 3,800.00"
    assert res.phase_transition == "post_incident"
    assert res.emotional_state == "PANIC_MAX"
    assert "3,800" in res.reply

@pytest.mark.asyncio
async def test_evidence_collection_and_kill_switch():
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None

    # 1. User asks for evidence
    res_ev = await VictimAgent.process_turn(
        scenario=scenario,
        user_message="Mum, what does the bank SMS notification say? Which bank and account number was it transferred to?",
        conversation_history=[],
        disclosed_fact_ids=[],
        turn_count=1,
        language="english"
    )
    assert res_ev.evidence_collected is True
    assert res_ev.mule_bank == "CIMB Bank"
    assert res_ev.mule_account == "7029-1082-8812"

    # 2. User guides Mum to press Kill Switch in her Maybank app
    res_ks = await VictimAgent.process_turn(
        scenario=scenario,
        user_message="Mum, open your Maybank MAE app right now and hit the Kill Switch in settings!",
        conversation_history=[],
        disclosed_fact_ids=[],
        turn_count=2,
        language="english"
    )
    assert res_ks.kill_switch_confirmed is True
