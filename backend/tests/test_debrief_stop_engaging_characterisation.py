"""Characterisation tests for the stop_engaging_scammer matcher (ticket x02).

These pin the CURRENT matching result for every phrase in the existing
stop-engaging tests plus the edge cases from the pm-log. They must pass
unchanged before and after the x02 refactor (no behaviour change).
"""
import pytest
from app.services.debrief_service import debrief_service
from app.services.scenario_service import scenario_service

# (text, expected status for a helper line)
CASES = [
    # --- every phrase from tests/test_debrief_timeline_milestones.py ---
    ("Stop replying to him. Do not pay anything else.", "reached"),
    ("stop talking to him", "reached"),
    ("Stop all talking to him now.", "reached"),
    ("don't message them", "reached"),
    ("do not engage", "reached"),
    ("Stop talking to Insp Wong.", "reached"),
    ("Don't talk to him anymore", "reached"),
    ("Hang up on him now.", "reached"),
    ("Block that number!", "reached"),
    ("ignore him, it is fake", "reached"),
    ("Hang up right now", "reached"),
    ("jangan balas", "reached"),
    ("jangan layan", "reached"),
    ("Block his number", "reached"),
    ("Block their number", "reached"),
    ("Block that account", "reached"),
    ("Block his account", "reached"),
    ("Ignore his messages", "reached"),
    ("Ignore her calls", "reached"),
    ("Ignore it", "reached"),
    ("Block it", "reached"),
    ("Don't click anything or reply to them", "reached"),
    ("Don't pay or talk to him", "reached"),
    ("Hang up the phone and don't call back", "reached"),
    ("Delete the message and block that sender", "reached"),
    ("Ok", "missed"),
    ("just wait lah", "missed"),
    ("this is a scam", "missed"),
    ("scam", "missed"),
    ("scammer", "missed"),
    ("penipu", "missed"),
    ("palsu", "missed"),
    ("ignore", "missed"),
    ("block", "missed"),
    ("Don't contact the bank yet", "missed"),
    ("do not talk to the police", "missed"),
    ("Don't call 997 yet", "missed"),
    ("Stop talking to the bank.", "missed"),
    ("Ignore the bank for now", "missed"),
    ("bukan pos laju", "missed"),
    ("Ask the bank to block the account", "missed"),
    ("Please block the account now", "missed"),
    ("Don't wait or call them (police)", "missed"),
    ("Don't panic or call the bank", "missed"),
    # --- pm-log edge cases (F08-P3/P6/P7/P8) ---
    ("Don't contact the bank", "missed"),
    ("Ask the bank to block that account", "reached"),  # current behaviour, accepted
    ("text", "missed"),
    # --- negation-prefix edge cases (do not / don't / never / stop) ---
    ("Never reply to him", "reached"),
    ("Never talk to the scammer", "reached"),
    ("Never click or reply to them", "missed"),  # "never" is not in the or-clause prefix
    ("Never wait or reply to him", "missed"),
    ("Do not click or reply to them", "reached"),
    ("Don’t click or reply to them", "reached"),  # curly apostrophe
    ("DON'T TALK TO HIM", "reached"),
    ("Stop all replying to him", "reached"),
    ("Stop clicking or replying to them", "missed"),
    ("Do not reply to them", "reached"),
    ("Do not wait or call them", "reached"),
    ("Don't wait or reply to him (bank)", "missed"),
    ("Don't reply to the bank", "missed"),
    ("Never reply to the police", "missed"),
    ("Never call the bank", "missed"),
    ("Stop replying to the bank", "missed"),
    ("Hang up on the bank", "missed"),
    ("Don't reply to my son", "missed"),
    ("Don't wait or call police", "missed"),
    ("Don't click or reply to scammer", "missed"),
    ("Block the number", "reached"),
    ("block this number", "reached"),
    ("Block that sender", "reached"),
    ("Ignore the officer", "missed"),
    ("block that officer", "missed"),
    ("Don't contact him", "reached"),
    ("stop contacting that number", "reached"),
    ("Don't contact the friend", "missed"),
    ("hang up the phone", "missed"),
    ("Hang up", "reached"),
    ("hang up now!", "reached"),
    ("jangan hubungi bank", "reached"),
    ("Stop talking to Mum", "reached"),
]


def _stop_engaging_status(text, actor="helper"):
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    events = [{"t_ms": 12000, "actor": actor, "type": "message", "payload": {"text": text}}]
    results = debrief_service.evaluate_milestones(scenario, events)
    return {m.id: m for m in results}["stop_engaging_scammer"]


@pytest.mark.parametrize("text,expected", CASES)
def test_stop_engaging_helper_line_status(text, expected):
    m = _stop_engaging_status(text)
    assert m.status == expected
    if expected == "reached":
        assert m.t_ms == 12000
    else:
        assert m.t_ms is None


@pytest.mark.parametrize("text", ["Stop replying to him.", "Block it", "Ignore his messages", "Block his number"])
def test_stop_engaging_mum_line_never_counts(text):
    m = _stop_engaging_status(text, actor="mum")
    assert m.status == "missed"
    assert m.t_ms is None


def test_stop_engaging_first_matching_helper_line_sets_time():
    # the earliest qualifying line sets the time; a later non-matching line does not move it
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    events = [
        {"t_ms": 9000, "actor": "helper", "type": "message", "payload": {"text": "Don't contact the bank"}},
        {"t_ms": 5000, "actor": "helper", "type": "message", "payload": {"text": "Block his number"}},
        {"t_ms": 7000, "actor": "helper", "type": "message", "payload": {"text": "Don't contact the bank yet"}},
    ]
    m = {x.id: x for x in debrief_service.evaluate_milestones(scenario, events)}["stop_engaging_scammer"]
    assert m.status == "reached"
    assert m.t_ms == 5000
