import pytest
from app.services.scenario_service import scenario_service

def test_all_scenarios_loaded():
    scenarios = scenario_service.list_scenarios()
    assert len(scenarios) >= 3, "Expected at least 3 scenarios"
    
    ids = [s.id for s in scenarios]
    assert "pos_laju_fpx" in ids
    assert "macau_pdrm_call" in ids
    assert "kwsp_fake_bonus" in ids

def test_pos_laju_scenario_details():
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None
    assert scenario.id == "pos_laju_fpx"
    assert scenario.victim_name == "Mum"
    assert len(scenario.ground_truth_facts) >= 3
    assert scenario.recovery_trap is not None
    assert scenario.recovery_trap.trigger_turn >= 3
    assert scenario.phishing_artifact.type == "url"

def test_macau_pdrm_scenario_details():
    scenario = scenario_service.get_scenario("macau_pdrm_call")
    assert scenario is not None
    assert scenario.id == "macau_pdrm_call"
    assert "RM 25,000" in scenario.initial_loss
    assert scenario.phishing_artifact.type == "pdf"

def test_kwsp_fake_bonus_scenario_details():
    scenario = scenario_service.get_scenario("kwsp_fake_bonus")
    assert scenario is not None
    assert scenario.id == "kwsp_fake_bonus"
    assert scenario.phishing_artifact.type == "apk"
