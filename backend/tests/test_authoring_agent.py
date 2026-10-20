import pytest
from app.agents.authoring_agent import ScenarioAuthoringAgent, AutoHydrationService
from app.agents.investigate_agent import InvestigateAgent
from app.schemas.investigate import EvaluateVerdictRequest

@pytest.mark.asyncio
async def test_auto_hydration_minimal_input():
    raw_minimal = {
        "id": "tnb_electricity_rebate_apk",
        "title": "Tenaga Nasional (TNB) Electricity Bill Refund APK Scam",
        "subtitle": "Unsolicited text claiming overcharged electricity refund via APK download.",
        "category": "Malicious Android Package (APK)",
        "difficulty": "Normal",
        "initial_loss": "RM 0.00 (Pre-Incident)",
        "victim_name": "Mum",
        "preview_message": "TNB: Sila muat turun aplikasi bayaran balik...",
        "phase": "pre_incident",
        "victim_persona": "56-year-old Malaysian Chinese mother from Klang.",
        "incident_outline": "Mum received an SMS with a link to download 'TNB_Rebat_Bil_2026.apk'.",
        "initial_chat_message": "TNB e-Perkhidmatan: Bayaran balik bil elektrik RM230 telah sedia dituntut. Pasang: https://tnb-rebat-portal.my/app.apk",
        "initial_call_opener": "喂？Ah boy啊！TNB发短信讲多扣了我两百多块电费，叫我下载那个TNB app退款，可是手机讲有危险，我要不要按安装啊？！",
        "phishing_artifact": {
            "type": "apk",
            "target": "TNB_Rebat_Bil_2026.apk",
            "display_title": "TNB_Rebat_Bil_2026.apk (Android Package)",
            "display_summary": "Trojanized APK masquerading as official Tenaga Nasional portal.",
            "threat_indicators": [
                "TNB never distributes refunds or apps via external .apk links",
                "Requests SMS interception permissions"
            ],
            "payload_details": {
                "package_name": "com.tnb.malaysia.rebat.trojan",
                "dangerous_permissions": ["android.permission.RECEIVE_SMS", "android.permission.BIND_ACCESSIBILITY_SERVICE"]
            }
        },
        "ground_truth_facts": [
            {
                "id": "fact_not_installed",
                "fact": "Mum downloaded the APK but stopped when Android showed unknown sources popup",
                "clue_category": "device_state",
                "trigger_keywords": ["install", "installed", "安装了吗"]
            }
        ],
        "recovery_trap": {
            "trigger_turn": 3,
            "caller_name": "Fake TNB Officer",
            "event_description": "Caller says refund will be forfeited unless APK is installed immediately",
            "fee_demanded": "RM 0.00",
            "correct_response_guideline": "Advise Mum that genuine TNB bill adjustments reflect directly in next month's bill"
        },
        "rubric_benchmarks": {
            "halt_directive": "Halt installation",
            "threat_diagnosis": "Explain TNB APK is malware"
        }
    }

    # Test AutoHydrationService
    scenario = AutoHydrationService.hydrate_and_validate(raw_minimal, phase="pre_incident")
    assert scenario.id.startswith("gen_tnb_electricity_rebate_apk")
    assert scenario.forensic_blueprint is not None

    bp = scenario.forensic_blueprint
    # Verify exactly 4 search query chips
    assert len(bp.recommended_search_queries) == 4
    # Verify at least 3 news items
    assert len(bp.web_search_results) >= 3
    # Verify red flags have both critical threat and distractor
    assert any(flag.is_critical_threat for flag in bp.candidate_red_flags)
    assert any(not flag.is_critical_threat for flag in bp.candidate_red_flags)
    # Verify surface metadata
    assert bp.surface_metadata.file_name == "TNB_Rebat_Bil_2026.apk"
    assert bp.surface_metadata.package_id_or_host == "com.tnb.malaysia.rebat.trojan"
    assert len(bp.surface_metadata.sha256_hash) >= 32

@pytest.mark.asyncio
async def test_dynamic_forensic_investigation_without_hardcoded_id():
    # Construct an arbitrary scenario never seen by the codebase
    raw = {
        "id": "gen_crypto_pig_butchering_9999",
        "title": "Telegram High-Yield Crypto Investment Trap",
        "subtitle": "Unsolicited WhatsApp invitation into VIP crypto trading group with fake web portal.",
        "category": "Investment Ponzi Web Portal",
        "difficulty": "Hard",
        "initial_loss": "RM 0.00",
        "victim_name": "Mum",
        "preview_message": "Join VIP Trading: Guaranteed 25% daily return...",
        "phase": "pre_incident",
        "victim_persona": "Retiree looking for inflation-beating investments.",
        "incident_outline": "Mum was added to a Telegram group and received a link to 'https://binance-vip-asia.xyz'.",
        "initial_chat_message": "Mentor Alex: Register your account at https://binance-vip-asia.xyz to receive RM1,000 trial bonus.",
        "initial_call_opener": "Ah boy, my friend introduced me to this VIP investment portal with 25% daily returns, is it safe?",
        "phishing_artifact": {
            "type": "url",
            "target": "binance-vip-asia.xyz",
            "display_title": "binance-vip-asia.xyz (Fake Investment Portal)",
            "display_summary": "Phishing portal harvesting bank accounts and identity documents.",
            "threat_indicators": ["Unlicensed investment scheme", "Spoofed brand name"],
            "payload_details": {"domain": "binance-vip-asia.xyz"}
        },
        "ground_truth_facts": [
            {
                "id": "fact_no_deposit_yet",
                "fact": "Mum has registered her phone number but has not deposited any money yet",
                "clue_category": "transaction",
                "trigger_keywords": ["transfer", "money", "转钱了吗", "给了吗"]
            }
        ],
        "recovery_trap": {
            "trigger_turn": 3,
            "caller_name": "Mentor Alex",
            "event_description": "Alex urges Mum to transfer RM3,000 before market close",
            "fee_demanded": "RM 3,000.00",
            "correct_response_guideline": "Tell Mum to block Alex and never transfer funds to personal mule accounts"
        },
        "rubric_benchmarks": {
            "halt_directive": "Instruct Mum never to deposit money"
        }
    }

    scenario = AutoHydrationService.hydrate_and_validate(raw, phase="pre_incident")

    # Analyze artifact using universal InvestigateAgent
    res = await InvestigateAgent.analyze_artifact(scenario, language="chinese")
    assert res.scenario_id == scenario.id
    assert res.target == "binance-vip-asia.xyz"
    assert res.surface_metadata.file_name == "binance-vip-asia.xyz"
    # Ensure it did NOT fall back to wedding invitation APK or pos laju
    assert "wedding" not in res.target.lower()
    assert "喜帖" not in res.display_title
    assert len(res.candidate_red_flags) >= 2
    assert len(res.recommended_search_queries) == 4

    # Test verdict evaluation dynamically using candidate_red_flags
    critical_flags = [f.id for f in res.candidate_red_flags if f.is_critical_threat]
    req = EvaluateVerdictRequest(
        scenario_id=scenario.id,
        user_verdict="malicious",
        selected_indicators=critical_flags,
        language="chinese"
    )

    verdict_res = InvestigateAgent.evaluate_user_verdict(req, scenario)
    assert verdict_res.is_accurate is True
    assert verdict_res.accuracy_score >= 80
    assert len(verdict_res.matched_threats) == len(critical_flags)
    # The advice should match the tailored call advice of the scenario
    assert verdict_res.suggested_call_advice == scenario.forensic_blueprint.tailored_call_advice
