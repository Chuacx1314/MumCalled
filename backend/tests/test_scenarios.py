import pytest
from app.services.scenario_service import scenario_service

def test_all_scenarios_loaded():
    mvp_scenarios = scenario_service.list_scenarios()
    assert len(mvp_scenarios) == 2, "Expected exactly 2 MVP scenarios"
    mvp_ids = [s.id for s in mvp_scenarios]
    assert "pos_laju_fpx" in mvp_ids
    assert "pdrm_saman_vbs_zip" in mvp_ids

    all_scenarios = scenario_service.list_scenarios(include_hidden=True)
    assert len(all_scenarios) >= 3, "Expected at least 3 scenarios when including hidden"
    all_ids = [s.id for s in all_scenarios]
    assert "macau_pdrm_call" in all_ids
    assert "kwsp_fake_bonus" in all_ids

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

def test_scenario_01_detail_api_returns_victim_bank_maybank(client):
    response = client.get("/api/scenarios/pos_laju_fpx")
    assert response.status_code == 200
    assert response.json()["victim_bank"] == "Maybank"

def test_scenario_without_named_victim_bank_returns_none(client):
    response = client.get("/api/scenarios/kwsp_fake_bonus")
    assert response.status_code == 200
    assert response.json()["victim_bank"] is None
