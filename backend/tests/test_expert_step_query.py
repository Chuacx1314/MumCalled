# Ticket 39e (expert takeover). Written by the orchestrator; builders must not edit this file.
# Each tool step carries the exact value the expert types, taken from the scenario's tool_truth (not the LLM).
from fastapi.testclient import TestClient
from app.main import app
from app.schemas.debrief import ExpertStep
from app.services.expert_script_service import fill_step_queries
from app.services.scenario_service import scenario_service


def test_tool_steps_get_query_from_tool_truth():
    sc = scenario_service.get_scenario("pdrm_saman_vbs_zip")
    steps = [
        ExpertStep(say="Tell Mum not to open it"),
        ExpertStep(say="Scan the file", tool="file_scan", spot="scan-detections"),
        ExpertStep(say="Check the site", tool="domain_lookup"),
    ]
    out = fill_step_queries(steps, sc)
    assert out[0].query is None
    assert out[1].query == "Saman_PDRM_WXX8839.zip"
    assert out[2].query == "pdrm-saman-gov.my"


def test_semak_step_gets_the_mule_account():
    sc = scenario_service.get_scenario("pos_laju_fpx")
    truth = next(e.tool_truth["semak_mule"] for e in sc.evidence if "semak_mule" in (e.tool_truth or {}))
    out = fill_step_queries([ExpertStep(say="Check account", tool="semak_mule")], sc)
    assert out[0].query == str(truth["account"])


def test_endpoint_returns_queries(fake_llm):
    r = TestClient(app).post("/api/debrief/expert-script", json={"scenario_id": "pdrm_saman_vbs_zip"})
    assert r.status_code == 200
    tool_steps = [s for s in r.json()["steps"] if s.get("tool")]
    assert tool_steps and all(s.get("query") for s in tool_steps)
