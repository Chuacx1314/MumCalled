# Ticket 41a1 (Mum's mood is real). Written by the orchestrator; builders must not edit this file.
# Mum reports her mood with a set_mood tool; it drives emotional_state (the call glow) instead of a hardcoded DISTRESSED.
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.llm_client import ToolCall, ToolCallList
from app.agents.victim_agent import MUM_TOOLS

client = TestClient(app)
GLOW = {"PANIC_MAX": "red", "PANIC_HIGH": "red", "DISTRESSED": "red", "PANIC_ANXIOUS": "amber", "ANXIOUS": "amber", "SUSPICIOUS": "amber"}


def turn(mood=None, msg="Mum, stay calm, don't pay anything."):
    body = {"scenario_id": "pos_laju_fpx", "user_message": msg, "call_mode": True}
    if mood is not None:
        body["mood"] = mood
    r = client.post("/api/chat/turn", json=body)
    assert r.status_code == 200, r.text
    return r.json()


def glow(state):
    return GLOW.get(state, "none")


def test_set_mood_tool_is_offered_with_four_moods():
    tool = next(t for t in MUM_TOOLS if t["function"]["name"] == "set_mood")
    enum = tool["function"]["parameters"]["properties"]["mood"]["enum"]
    assert sorted(enum) == ["anxious", "calm", "calmer", "panicked"]


@pytest.mark.parametrize("mood,level", [("panicked", "red"), ("anxious", "amber"), ("calmer", "amber"), ("calm", "none")])
def test_mood_maps_to_glow(fake_llm, mood, level):
    fake_llm.set_responses([ToolCallList([ToolCall(name="set_mood", arguments={"mood": mood})], text="Okay boy.")])
    data = turn()
    assert data["mood"] == mood
    assert glow(data["emotional_state"]) == level


def test_mood_carries_over_when_mum_does_not_report_it(fake_llm):
    fake_llm.set_responses([ToolCallList([], text="Hmm, okay.")])
    data = turn(mood="calmer")
    assert data["mood"] == "calmer"
    assert glow(data["emotional_state"]) == "amber"


def test_default_first_turn_is_panicked(fake_llm):
    fake_llm.set_responses([ToolCallList([], text="Aiyo!")])
    data = turn()
    assert data["mood"] == "panicked"
    assert glow(data["emotional_state"]) == "red"


def test_unknown_mood_is_rejected_and_keeps_previous(fake_llm):
    fake_llm.set_responses([ToolCallList([ToolCall(name="set_mood", arguments={"mood": "ecstatic"})], text="Ha?")])
    data = turn(mood="anxious")
    assert data["mood"] == "anxious"
    assert any(e["type"] == "tool_rejected" for e in data["events"])


def test_call_api_keeps_mood_on_call_state(fake_llm):
    start = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"}).json()
    fake_llm.set_responses([ToolCallList([ToolCall(name="set_mood", arguments={"mood": "calm"})], text="Thank you boy.")])
    data = client.post(f"/api/calls/{start['call_id']}/message", json={"message": "It's a scam, hang up and call 997 with me."}).json()
    assert data["state"]["mood"] == "calm"


def test_prompt_tells_mum_to_report_mood_every_turn(fake_llm):
    fake_llm.set_responses([ToolCallList([], text="Okay.")])
    turn()
    sent = str(fake_llm.last_call)
    assert "set_mood" in sent
