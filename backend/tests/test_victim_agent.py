import pytest
from app.services.scenario_service import scenario_service
from app.agents.victim_agent import VictimAgent
from app.services.llm_client import ToolCall, ToolCallList
from app.schemas.call import CallState

@pytest.mark.asyncio
async def test_victim_agent_reveals_hidden_fact_via_tool(fake_llm):
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None

    call_state = CallState(
        call_id="test_call_01",
        scenario_id="pos_laju_fpx",
        disclosed_facts=[],
        actions_taken=[],
        money_lost=4850.0,
        frozen=False,
        ended=False
    )

    fake_llm.set_responses([
        ToolCallList(
            [ToolCall(name="reveal_fact", arguments={"fact_id": "fact_tac_disclosed"})],
            text="I received a 6-digit TAC code and keyed it into the webpage!"
        )
    ])

    turn_resp = await VictimAgent.process_call_turn(
        call_state=call_state,
        scenario=scenario,
        user_message="Did you receive any TAC number or SMS code?",
        conversation_history=[],
        t_ms=1000
    )

    assert "fact_tac_disclosed" in call_state.disclosed_facts
    assert "keyed it into the webpage" in turn_resp.reply
    assert any(e.type == "fact_revealed" and e.payload["fact_id"] == "fact_tac_disclosed" for e in turn_resp.events)

@pytest.mark.asyncio
async def test_victim_agent_sends_evidence_via_tool(fake_llm):
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None

    call_state = CallState(
        call_id="test_call_02",
        scenario_id="pos_laju_fpx",
        disclosed_facts=[],
        actions_taken=[],
        money_lost=4850.0,
        frozen=False,
        ended=False
    )

    fake_llm.set_responses([
        ToolCallList(
            [ToolCall(name="send_sms", arguments={"evidence_id": "sms_parcel_link"})],
            text="Here, I just forwarded the SMS link to your chat!"
        )
    ])

    turn_resp = await VictimAgent.process_call_turn(
        call_state=call_state,
        scenario=scenario,
        user_message="Can you forward me the link?",
        conversation_history=[],
        t_ms=2000
    )

    assert any(e.type == "evidence_sent" and e.payload["evidence_id"] == "sms_parcel_link" for e in turn_resp.events)

@pytest.mark.asyncio
async def test_victim_agent_ends_call_via_tool(fake_llm):
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None

    call_state = CallState(
        call_id="test_call_03",
        scenario_id="pos_laju_fpx",
        disclosed_facts=[],
        actions_taken=[],
        money_lost=4850.0,
        frozen=False,
        ended=False
    )

    fake_llm.set_responses([
        ToolCallList(
            [ToolCall(name="end_call", arguments={"reason": "Going to bank right away"})],
            text="Okay ah boy, I am hanging up now to go to Maybank!"
        )
    ])

    turn_resp = await VictimAgent.process_call_turn(
        call_state=call_state,
        scenario=scenario,
        user_message="Hang up and run to the bank now!",
        conversation_history=[],
        t_ms=3000
    )

    assert call_state.ended is True
    assert any(e.type == "call_ended" for e in turn_resp.events)

@pytest.mark.asyncio
async def test_victim_agent_llm_failure_gives_neutral_line(fake_llm):
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None

    call_state = CallState(
        call_id="test_call_04",
        scenario_id="pos_laju_fpx",
        disclosed_facts=[],
        actions_taken=[],
        money_lost=4850.0,
        frozen=False,
        ended=False
    )

    fake_llm.set_responses([
        RuntimeError("Timeout 1"),
        RuntimeError("Timeout 2")
    ])

    turn_resp = await VictimAgent.process_call_turn(
        call_state=call_state,
        scenario=scenario,
        user_message="Hello?",
        conversation_history=[],
        t_ms=4000
    )

    assert "line bad, say again" in turn_resp.reply.lower()
    assert turn_resp.events == []
