"""
Interactive CLI Tester for Mum Victim Agent
Run: python test_cli.py [--key YOUR_GEMINI_KEY]
"""
import asyncio
import sys
import os
import argparse
from app.services.scenario_service import scenario_service
from app.agents.victim_agent import VictimAgent
from app.schemas.chat import ChatMessage

async def main():
    parser = argparse.ArgumentParser(description="Test Mum Called Victim Agent in Terminal")
    parser.add_argument("--key", help="Gemini API Key (optional if set in .env)", default=None)
    parser.add_argument("--scenario", help="Scenario ID (default: pos_laju_fpx)", default="pos_laju_fpx")
    args = parser.parse_args()

    scenario = scenario_service.get_scenario(args.scenario)
    if not scenario:
        print(f"Scenario {args.scenario} not found!")
        return

    print("=" * 60)
    print(f"MUM CALLED: SCAM RESPONSE SIMULATOR — CLI TEST")
    print(f"Scenario: {scenario.title}")
    print(f"Initial Loss: {scenario.initial_loss}")
    print("=" * 60)
    print(f"\nMum (Ringing... Connected!):")
    print(f">> \"{scenario.initial_call_opener}\"\n")

    history = [ChatMessage(role="assistant", content=scenario.initial_call_opener)]
    disclosed_facts = []
    turn_count = 1

    while True:
        try:
            user_input = input(f"[Turn {turn_count}] You: ").strip()
            if not user_input or user_input.lower() in ["exit", "quit", "q"]:
                print("\nCall ended.")
                break

            response = await VictimAgent.process_turn(
                scenario=scenario,
                user_message=user_input,
                conversation_history=history,
                disclosed_fact_ids=disclosed_facts,
                turn_count=turn_count,
                call_mode=True,
                header_api_key=args.key
            )

            print(f"\nMum [{response.emotional_state}]:")
            print(f">> \"{response.reply}\"\n")

            if response.new_disclosed_fact_ids:
                print(f"   [!] Disclosed hidden facts: {response.new_disclosed_fact_ids}")
            if response.recovery_trap_active:
                print(f"   [!] RECOVERY TRAP TRIGGERED: Mum is talking about Insp. Wong!")
            if response.suggest_hangup:
                print(f"   [OK] Mum is satisfied and ready to hang up!")

            history.append(ChatMessage(role="user", content=user_input))
            history.append(ChatMessage(role="assistant", content=response.reply))
            disclosed_facts.extend(response.new_disclosed_fact_ids)
            turn_count += 1

            if response.suggest_hangup:
                print("\n[Simulation completed successfully! Mum hung up to trigger Kill Switch.]")
                break

        except KeyboardInterrupt:
            print("\nCall disconnected.")
            break
        except Exception as e:
            print(f"\n[Error] {e}")
            print("Note: If you haven't set your GEMINI_API_KEY, please add it to backend/.env or run:")
            print("python test_cli.py --key YOUR_KEY\n")
            break

if __name__ == "__main__":
    asyncio.run(main())
