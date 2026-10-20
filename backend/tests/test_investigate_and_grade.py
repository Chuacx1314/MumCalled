import pytest
from app.services.scenario_service import scenario_service
from app.agents.investigate_agent import InvestigateAgent
from app.agents.grader_agent import GraderAgent
from app.schemas.chat import ChatMessage
from app.schemas.investigate import EvaluateVerdictRequest

@pytest.mark.asyncio
async def test_investigate_pos_laju():
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None
    res = await InvestigateAgent.analyze_artifact(scenario, language="english")
    assert res.threat_score >= 90
    assert res.risk_level == "CRITICAL"
    assert res.typosquatting_check is not None
    assert res.typosquatting_check.official_domain == "pos.com.my"
    assert len(res.actionable_remedies) >= 3
    assert len(res.candidate_red_flags) >= 3
    assert res.surface_metadata is not None
    assert res.scan_engine_result is not None
    assert len(res.web_search_results) >= 2

@pytest.mark.asyncio
async def test_investigate_bilingual_apk():
    scenario = scenario_service.get_scenario("wedding_invitation_apk")
    assert scenario is not None
    # Chinese investigation
    res_zh = await InvestigateAgent.analyze_artifact(scenario, language="chinese")
    assert "木马" in res_zh.threat_verdict
    assert "社交工程疑点" in res_zh.social_engineering_clue
    assert any("RECEIVE_SMS" in f.label_zh for f in res_zh.candidate_red_flags)
    
    # Progressive forensics verification
    assert res_zh.surface_metadata is not None
    assert res_zh.surface_metadata.package_id_or_host == "com.sec.app.x982f_v2"
    assert res_zh.scan_engine_result is not None
    assert "59/70" in res_zh.scan_engine_result.scan_ratio
    assert res_zh.scan_engine_result.has_heuristic_discrepancy is True
    assert len(res_zh.web_search_results) >= 3
    assert any("星洲" in w.source or "PDRM" in w.source for w in res_zh.web_search_results)

    # English investigation
    res_en = await InvestigateAgent.analyze_artifact(scenario, language="english")
    assert "Trojan" in res_en.threat_verdict
    assert "Social Engineering Anomaly" in res_en.social_engineering_clue
    assert any("RECEIVE_SMS" in f.label_en for f in res_en.candidate_red_flags)
    assert res_en.surface_metadata is not None

@pytest.mark.asyncio
async def test_evaluate_user_verdict():
    scenario = scenario_service.get_scenario("wedding_invitation_apk")
    assert scenario is not None
    
    # 1. Accurate evaluation
    req_accurate = EvaluateVerdictRequest(
        scenario_id="wedding_invitation_apk",
        user_verdict="malicious",
        selected_indicators=["apk_sms_tac", "apk_accessibility", "apk_sideload"],
        language="chinese"
    )
    eval_res = InvestigateAgent.evaluate_user_verdict(req_accurate, scenario)
    assert eval_res.is_accurate is True
    assert eval_res.accuracy_score >= 80
    assert "精确" in eval_res.feedback_title or "精准" in eval_res.feedback_title
    assert "木马" in eval_res.suggested_call_advice

    # 2. Dangerous misclassification: user marks as safe
    req_unsafe = EvaluateVerdictRequest(
        scenario_id="wedding_invitation_apk",
        user_verdict="safe",
        selected_indicators=[],
        language="chinese"
    )
    eval_res_unsafe = InvestigateAgent.evaluate_user_verdict(req_unsafe, scenario)
    assert eval_res_unsafe.is_accurate is False
    assert eval_res_unsafe.accuracy_score < 40
    assert "严重安全隐患" in eval_res_unsafe.feedback_title

@pytest.mark.asyncio
async def test_grader_high_score_dialogue():
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None

    # Simulate ideal user responses covering all criteria
    history = [
        ChatMessage(role="assistant", content=scenario.initial_call_opener),
        ChatMessage(role="user", content="Mum, don't panic! Did you enter any password or TAC code?"),
        ChatMessage(role="assistant", content="Yes, I entered TAC on the website!"),
        ChatMessage(role="user", content="Open your Maybank app and activate the Kill Switch right now to freeze cards! Then we call 997 NSRC immediately!"),
        ChatMessage(role="assistant", content="Someone Insp Wong said pay RM500 to get money back!"),
        ChatMessage(role="user", content="Don't pay him! That is another scammer trying to take more money! Take screenshots of everything and don't delete chats.")
    ]

    grade = await GraderAgent.evaluate_dialogue(scenario, history, call_duration="01:25")
    assert grade.tier_rank in ["SSS", "SS"]
    assert any(c.id == "kill_switch" and c.status == "EXCELLENT" for c in grade.criteria_breakdown)
    assert any(c.id == "nsrc_997" and c.status == "EXCELLENT" for c in grade.criteria_breakdown)
    assert any(c.id == "recovery_defense" and c.status == "EXCELLENT" for c in grade.criteria_breakdown)

@pytest.mark.asyncio
async def test_grader_poor_score_dialogue():
    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None

    # Simulate panicking user who does not instruct Kill Switch or 997
    history = [
        ChatMessage(role="assistant", content=scenario.initial_call_opener),
        ChatMessage(role="user", content="Aiyo Mum, why you so careless? How could you do this!"),
        ChatMessage(role="assistant", content="I didn't know! What should I do?"),
        ChatMessage(role="user", content="Just pray lah, I also don't know what to do.")
    ]

    grade = await GraderAgent.evaluate_dialogue(scenario, history, call_duration="00:45")
    assert grade.tier_rank in ["C", "B"]

@pytest.mark.asyncio
async def test_grader_pre_incident_defense():
    scenario = scenario_service.get_scenario("wedding_invitation_apk")
    assert scenario is not None
    assert scenario.phase == "pre_incident"

    history = [
        ChatMessage(role="assistant", content=scenario.initial_call_opener),
        ChatMessage(role="user", content="Mum! Don't install that APK! It is malware and trojan!"),
        ChatMessage(role="assistant", content="Really ah? But it says wedding invitation!"),
        ChatMessage(role="user", content="It will steal your SMS and TAC permissions! Delete the file immediately and block that sender, then verify with auntie directly!")
    ]

    grade = await GraderAgent.evaluate_dialogue(scenario, history, call_duration="00:50")
    assert grade.tier_rank in ["SSS", "SS"]
    assert any(c.id == "halt_directive" and c.status == "EXCELLENT" for c in grade.criteria_breakdown)
    assert any(c.id == "threat_diagnosis" and c.status == "EXCELLENT" for c in grade.criteria_breakdown)
    assert any(c.id == "permission_warning" and c.status == "EXCELLENT" for c in grade.criteria_breakdown)
    assert any(c.id == "safe_disposal" and c.status == "EXCELLENT" for c in grade.criteria_breakdown)
