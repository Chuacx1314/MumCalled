# Ticket 39f1 (expert takeover). Written by the orchestrator; builders must not edit this file.
# Every expert step carries Mum's spoken reaction ("mum"), so the takeover can play Mum answering the expert.
from fastapi.testclient import TestClient
from app.main import app
from app.schemas.debrief import ExpertStep
from app.services.expert_script_service import expert_script_service, fill_mum_lines


def test_step_schema_has_optional_mum():
    assert ExpertStep(say="x").mum is None
    assert ExpertStep(say="x", mum="  Okay boy  ").mum == "Okay boy"
    assert ExpertStep(say="x", mum="   ").mum is None


def test_fill_keeps_given_lines_and_fills_missing_ones():
    steps = [
        ExpertStep(say="Calm her", mum="Okay, okay, I'm listening."),
        ExpertStep(say="Check account", tool="semak_mule"),
        ExpertStep(say="Check site", tool="domain_lookup"),
        ExpertStep(say="Scan file", tool="file_scan"),
        ExpertStep(say="Call 997"),
    ]
    out = fill_mum_lines(steps)
    assert out[0].mum == "Okay, okay, I'm listening."
    lines = [s.mum for s in out]
    assert all(isinstance(m, str) and m.strip() for m in lines)
    # Tool steps get tool-specific reactions, not one repeated line.
    assert len({out[1].mum, out[2].mum, out[3].mum}) == 3
    # The last step closes the call: Mum sounds calmer than at a middle step.
    assert out[-1].mum != out[1].mum


def test_fallback_scripts_have_mum_lines():
    for sid in ("pos_laju_fpx", "pdrm_saman_vbs_zip", "unknown_scenario_xyz"):
        steps = expert_script_service._get_fallback_script(sid).steps
        assert steps and all(s.mum and s.mum.strip() for s in steps), sid


def test_endpoint_returns_mum_on_every_step(fake_llm):
    r = TestClient(app).post("/api/debrief/expert-script", json={"scenario_id": "pos_laju_fpx"})
    assert r.status_code == 200
    steps = r.json()["steps"]
    assert steps and all(isinstance(s.get("mum"), str) and s["mum"].strip() for s in steps)
