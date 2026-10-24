import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.schemas.intel import SemakMuleRequest, SemakMuleQueryType
from app.services.semakmule_service import SemakMuleService
from app.services.scenario_service import scenario_service
from app.config import settings

client = TestClient(app)

def test_semakmule_pos_laju_mule_account():
    # 1. Query with dashes and spaces
    req = SemakMuleRequest(
        query_type=SemakMuleQueryType.BANK_ACCOUNT,
        value=" 7012-984-123 ",
        bank_name="CIMB Bank"
    )
    res = SemakMuleService.check_entity(req)
    assert res.is_flagged is True
    assert res.risk_level == "HIGH"
    assert res.report_count == 14
    assert res.normalized_value == "7012984123"
    assert res.bank_name == "CIMB Bank"
    assert "MOHD R****" in res.account_holder_mask
    assert "FPX Phishing" in res.scam_category
    assert len(res.police_report_ids) >= 2
    assert "WARNING" in res.official_advisory_en

def test_semakmule_macau_scam_mule_account():
    req = SemakMuleRequest(
        query_type=SemakMuleQueryType.BANK_ACCOUNT,
        value="8009214812",
        bank_name="CIMB Bank"
    )
    res = SemakMuleService.check_entity(req)
    assert res.is_flagged is True
    assert res.risk_level == "CRITICAL"
    assert res.report_count == 23
    assert "AHMAD F*****" in res.account_holder_mask

def test_semakmule_phone_normalization_and_caller_flag():
    # Malaysian format +6011-28941029 normalized to 01128941029
    req = SemakMuleRequest(
        query_type=SemakMuleQueryType.PHONE_NUMBER,
        value="+60 11-2894-1029"
    )
    res = SemakMuleService.check_entity(req)
    assert res.is_flagged is True
    assert res.risk_level == "CRITICAL"
    assert res.normalized_value == "01128941029"
    assert res.report_count == 19
    assert "VoIP Impersonation" in res.scam_category

def test_semakmule_official_pdrm_infoline_is_clean():
    req = SemakMuleRequest(
        query_type=SemakMuleQueryType.PHONE_NUMBER,
        value="+6013-2111222"
    )
    res = SemakMuleService.check_entity(req)
    assert res.is_flagged is False
    assert res.risk_level == "CLEAN"
    assert res.report_count == 0
    assert "OFFICIAL VERIFIED" in res.official_advisory_en

def test_semakmule_voip_015_heuristic():
    req = SemakMuleRequest(
        query_type=SemakMuleQueryType.PHONE_NUMBER,
        value="015-4872-9102"
    )
    res = SemakMuleService.check_entity(req)
    assert res.is_flagged is True
    assert res.risk_level == "SUSPICIOUS"
    assert "VoIP" in res.scam_category

def test_semakmule_clean_account():
    req = SemakMuleRequest(
        query_type=SemakMuleQueryType.BANK_ACCOUNT,
        value="112233445566",
        bank_name="Maybank"
    )
    res = SemakMuleService.check_entity(req)
    assert res.is_flagged is False
    assert res.risk_level == "CLEAN"
    assert res.report_count == 0
    assert len(res.police_report_ids) == 0

def test_semakmule_api_endpoints_post_and_get():
    token = settings.APP_ACCESS_TOKEN or "sk_live_NJEm4wrJtVJe9FFotC93SV8JjGRbJ9A4ipQaGQrFEj0"
    headers = {"X-App-Security-Token": token}

    # 1. Test POST endpoint
    post_res = client.post(
        "/api/intel/semakmule",
        json={
            "query_type": "bank_account",
            "value": "7012-984-123",
            "bank_name": "CIMB"
        },
        headers=headers
    )
    assert post_res.status_code == 200
    data = post_res.json()
    assert data["is_flagged"] is True
    assert data["normalized_value"] == "7012984123"

    # 2. Test GET endpoint
    get_res = client.get(
        "/api/intel/semakmule?value=01128941029&query_type=phone_number",
        headers=headers
    )
    assert get_res.status_code == 200
    get_data = get_res.json()
    assert get_data["is_flagged"] is True
    assert get_data["risk_level"] == "CRITICAL"

@pytest.mark.asyncio
async def test_recovery_trap_interlude_not_spamming_on_early_turns():
    from app.agents.victim_agent import VictimAgent
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None

    # Turn 1: should NOT inject trap
    res_t1 = await VictimAgent.process_turn(
        scenario=scenario,
        user_message="Mum, what happened? Calm down and tell me.",
        conversation_history=[],
        disclosed_fact_ids=[],
        turn_count=1,
        language="english"
    )
    assert res_t1.recovery_trap_active is False

    # Turn 2: should NOT inject trap
    res_t2 = await VictimAgent.process_turn(
        scenario=scenario,
        user_message="Did you click any link or send money?",
        conversation_history=[],
        disclosed_fact_ids=[],
        turn_count=2,
        language="english"
    )
    assert res_t2.recovery_trap_active is False

def test_semakmule_extreme_and_non_standard_inputs():
    # 1. Punctuation heavy: parentheses, dots, slashes
    req_punct = SemakMuleRequest(
        query_type=SemakMuleQueryType.PHONE_NUMBER,
        value="+60 (11) . 2894 / 1029"
    )
    res_punct = SemakMuleService.check_entity(req_punct)
    assert res_punct.is_flagged is True
    assert res_punct.normalized_value == "01128941029"

    # 2. XSS or HTML injection string
    req_xss = SemakMuleRequest(
        query_type=SemakMuleQueryType.BANK_ACCOUNT,
        value="<script>alert('xss')</script>12345"
    )
    res_xss = SemakMuleService.check_entity(req_xss)
    assert res_xss.is_flagged is False
    assert res_xss.risk_level == "CLEAN"
    assert "<script>" not in res_xss.normalized_value

    # 3. Very short query
    req_short = SemakMuleRequest(
        query_type=SemakMuleQueryType.BANK_ACCOUNT,
        value="999"
    )
    res_short = SemakMuleService.check_entity(req_short)
    assert res_short.is_flagged is False
    assert res_short.risk_level == "CLEAN"

def test_semakmule_security_token_enforcement():
    from unittest.mock import patch
    with patch("app.config.Settings.APP_ACCESS_TOKEN", new="test_guard_token_2026"):
        # 1. Wrong token returns 403
        bad_res = client.post(
            "/api/intel/semakmule",
            json={"query_type": "bank_account", "value": "7012984123"},
            headers={"X-App-Security-Token": "wrong_token_12345"}
        )
        assert bad_res.status_code == 403

        # 2. Token via query param returns 200
        query_res = client.post(
            "/api/intel/semakmule?token=test_guard_token_2026",
            json={"query_type": "bank_account", "value": "7012984123"}
        )
        assert query_res.status_code == 200
        assert query_res.json()["is_flagged"] is True

@pytest.mark.asyncio
async def test_recovery_trap_suppressed_when_kill_switch_instructed():
    from app.agents.victim_agent import VictimAgent
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None

    # On turn 4, user tells Mum to activate Kill Switch
    res = await VictimAgent.process_turn(
        scenario=scenario,
        user_message="Mum, open your Maybank app and tap Kill Switch immediately!",
        conversation_history=[],
        disclosed_fact_ids=[],
        turn_count=4,
        language="english"
    )
    # Recovery trap must be suppressed because defense was commanded
    assert res.recovery_trap_active is False

@pytest.mark.asyncio
async def test_pre_incident_turn_tolerance_investigating():
    from app.agents.victim_agent import VictimAgent
    scenario = scenario_service.get_scenario("wedding_invitation_apk")
    assert scenario is not None
    assert scenario.phase == "pre_incident"

    # On turn 3, user is asking natural investigative questions without giving bad advice
    res = await VictimAgent.process_turn(
        scenario=scenario,
        user_message="Mum, wait don't click anything yet. Who sent you this wedding link?",
        conversation_history=[],
        disclosed_fact_ids=[],
        turn_count=3,
        language="english"
    )
    # Crisis should not prematurely escalate on turn 3
    assert res.crisis_escalated is False
    assert res.phase_transition is None

def test_semakmule_response_does_not_tell_helper_what_to_do():
    """
    Spec S5: the Semak Mule response must not carry a 'what to do' instruction
    (e.g. 'call 997'), because that would hand the helper the answer during the call.
    """
    token = settings.APP_ACCESS_TOKEN or "sk_live_NJEm4wrJtVJe9FFotC93SV8JjGRbJ9A4ipQaGQrFEj0"
    headers = {"X-App-Security-Token": token}

    res = client.post(
        "/api/intel/semakmule",
        json={"query_type": "bank_account", "value": "7012-984-123", "bank_name": "CIMB"},
        headers=headers
    )
    assert res.status_code == 200
    data = res.json()
    assert data["is_flagged"] is True
    assert "ccid_action_prompt" not in data
    assert "997" not in str(data.get("official_advisory_en", ""))
