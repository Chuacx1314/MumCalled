import asyncio
import pytest
from app.services.scenario_service import scenario_service
from app.agents.victim_agent import VictimAgent
from app.schemas.chat import ChatMessage
from app.config import settings

@pytest.mark.asyncio
async def test_live():
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    print(f"Scenario: {scenario.title}")
    print(f"Model: {settings.GEMINI_MODEL}")
    
    # Turn 1: User asks about TAC
    user_msg = "Mum, don't panic! Did you key in any 6-digit TAC code or password on the website?"
    print(f"\nYou: {user_msg}")
    
    response = await VictimAgent.process_turn(
        scenario=scenario,
        user_message=user_msg,
        conversation_history=[
            ChatMessage(role="assistant", content=scenario.initial_call_opener)
        ],
        disclosed_fact_ids=[],
        turn_count=1
    )
    
    print(f"\nMum [{response.emotional_state}]:")
    print(f">> \"{response.reply}\"")
    print(f"\nDisclosed facts: {response.new_disclosed_fact_ids}")
    print(f"Recovery trap active: {response.recovery_trap_active}")

if __name__ == "__main__":
    asyncio.run(test_live())
