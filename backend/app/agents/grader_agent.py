import json
from typing import List, Optional
from app.schemas.scenario import ScenarioDetail
from app.schemas.chat import ChatMessage
from app.schemas.grade import GradeResponse, RubricCriterion
from app.services.llm_client import LLMClient

class GraderAgent:
    """
    Grader & Debrief Evaluation Agent:
    Evaluates crisis dialogue using Tactical Incident Response Tiers (SSS, SS, S, A, B, C).
    Supports Dual Phases:
    - Pre-Incident Defense Standards (Halt Directive, Threat Diagnosis, Permission Risk, Safe Disposal, Official Verification)
    - Post-Incident Containment Standards (Bank Kill Switch, NSRC 997 Hotline, Credential Quarantine, Evidence Preservation, Recovery Trap Defense)
    """

    @staticmethod
    def _evaluate_criterion(
        cid: str,
        title: str,
        user_texts: List[str],
        keywords: List[str],
        success_feedback: str,
        failure_feedback: str,
        partial_keywords: Optional[List[str]] = None
    ) -> RubricCriterion:
        combined_text = " ".join(user_texts).lower()
        matched_quote = ""
        for t in user_texts:
            if any(k in t.lower() for k in keywords):
                matched_quote = t
                break

        if matched_quote:
            return RubricCriterion(
                id=cid,
                title=title,
                status="EXCELLENT",
                status_label="达成",
                quote=f'"{matched_quote}"',
                feedback=success_feedback,
                weight=20,
                score_awarded=20
            )

        if partial_keywords:
            for t in user_texts:
                if any(k in t.lower() for k in partial_keywords):
                    return RubricCriterion(
                        id=cid,
                        title=title,
                        status="PARTIAL",
                        status_label="部分",
                        quote=f'"{t}"',
                        feedback="Action partially mentioned, but could be clearer or more direct.",
                        weight=20,
                        score_awarded=10
                    )

        return RubricCriterion(
            id=cid,
            title=title,
            status="MISSED",
            status_label="遗漏",
            quote="No clear instruction given regarding this standard during dialogue.",
            feedback=failure_feedback,
            weight=20,
            score_awarded=0
        )

    @staticmethod
    async def evaluate_dialogue(
        scenario: ScenarioDetail,
        conversation_history: List[ChatMessage],
        call_duration: str = "00:00",
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None
    ) -> GradeResponse:
        user_texts = [m.content for m in conversation_history if m.role == "user"]
        phase = getattr(scenario, "phase", "post_incident")

        if phase == "pre_incident":
            # --- PRE-INCIDENT DEFENSE RUBRIC ---
            # 1. Immediate Halt Directive
            c1 = GraderAgent._evaluate_criterion(
                cid="halt_directive",
                title="1. 立即制止操作 (Immediate Halt Directive)",
                user_texts=user_texts,
                keywords=[
                    "don't click", "dont click", "don't install", "dont install", "don't download",
                    "dont download", "don't open", "dont open", "stop", "cancel", "不要按",
                    "不要点", "不要下载", "不要安装", "千万不要", "别按", "别点", "别下载", "住手"
                ],
                success_feedback="Decisively ordered Mum to freeze all interactions and not install/open the payload.",
                failure_feedback="Critical: Must firmly instruct Mum NOT to open or install suspicious attachments."
            )

            # 2. Threat Vector Diagnosis
            c2 = GraderAgent._evaluate_criterion(
                cid="threat_diagnosis",
                title="2. 威胁矢量诊断 (Threat Vector Diagnosis)",
                user_texts=user_texts,
                keywords=[
                    "apk", "virus", "trojan", "malware", "scam", "fake", "phishing", "dangerous",
                    "vbs", "script", "zip", "木马", "病毒", "骗子", "假", "钓鱼", "危险", "流氓软件"
                ],
                success_feedback="Accurately diagnosed that the file/link is a cyber weapon targeting banking credentials.",
                failure_feedback="Important to explain to Mum why the message is fraudulent so she recognizes future variants."
            )

            # 3. SMS TAC & Permission Risk Warning
            c3 = GraderAgent._evaluate_criterion(
                cid="permission_warning",
                title="3. 权限与验证码预警 (SMS TAC & Permission Risk)",
                user_texts=user_texts,
                keywords=[
                    "permission", "tac", "sms", "otp", "password", "pin", "accessibility",
                    "read sms", "steal", "权限", "读取", "短信", "验证码", "密码", "偷", "转账", "无障碍"
                ],
                success_feedback="Warned Mum about dangerous SMS forwarding and accessibility permissions that hijack banking apps.",
                failure_feedback="Remember to inform Mum that malicious APKs/scripts intercept TAC SMS without user notice."
            )

            # 4. Safe Disposal & Blocking
            c4 = GraderAgent._evaluate_criterion(
                cid="safe_disposal",
                title="4. 威胁清除与拉黑 (Safe Disposal & Sender Blocking)",
                user_texts=user_texts,
                keywords=[
                    "delete", "block", "uninstall", "remove", "trash", "blacklist",
                    "删除", "拉黑", "封锁", "删掉", "删了", "屏蔽", "卸载"
                ],
                success_feedback="Instructed Mum to permanently delete the file/message and block the scammer's contact.",
                failure_feedback="Remind Mum to delete the downloaded file and block the contact to prevent accidental execution."
            )

            # 5. Official Channel Verification
            c5 = GraderAgent._evaluate_criterion(
                cid="official_verification",
                title="5. 官方渠道核实 (Official Channel Verification)",
                user_texts=user_texts,
                keywords=[
                    "official", "play store", "app store", "call bank", "branch", "counter",
                    "customer service", "website", "police station", "官方", "应用商店", "柜台", "热线", "客服", "查证", "警局"
                ],
                success_feedback="Advised verifying legitimate subsidies or summons only through official portals or hotlines.",
                failure_feedback="Advise verifying claims directly via the official service provider or physical branch."
            )

            criteria = [c1, c2, c3, c4, c5]

        else:
            # --- POST-INCIDENT INCIDENT RESPONSE RUBRIC ---
            # 1. Bank Kill Switch
            c1 = GraderAgent._evaluate_criterion(
                cid="kill_switch",
                title="1. 银行紧急阻断 (Bank Kill Switch Activated)",
                user_texts=user_texts,
                keywords=[
                    "kill switch", "lock", "freeze", "block", "freeze account", "deactivate",
                    "call bank", "关户头", "锁", "冻结", "停用", "报失", "锁卡"
                ],
                success_feedback="Immediately instructed Mum to freeze online banking and debit/credit cards.",
                failure_feedback="Critical oversight: Triggering the Bank Kill Switch is essential to stop immediate fund bleeding."
            )

            # 2. NSRC 997 Hotline
            c2 = GraderAgent._evaluate_criterion(
                cid="nsrc_997",
                title="2. 国家诈骗反应中心 (NSRC 997 Hotline Engagement)",
                user_texts=user_texts,
                keywords=[
                    "997", "nsrc", "national scam", "scam centre", "scam center", "九九七", "国家诈骗"
                ],
                success_feedback="Promptly advised calling 997 within 24h, enabling Bank Negara and PDRM to trace mule accounts.",
                failure_feedback="Urgent: Calling NSRC 997 within the golden 24-hour window is crucial for inter-bank fund interception."
            )

            # 3. Credential & Device Quarantine
            c3 = GraderAgent._evaluate_criterion(
                cid="credential_quarantine",
                title="3. 凭据与设备隔离 (Credential & Device Quarantine)",
                user_texts=user_texts,
                keywords=[
                    "tac", "otp", "password", "username", "code", "6 digit", "change password",
                    "airplane mode", "disconnect", "验证码", "密码", "账号", "改密码", "拔网线", "飞行模式"
                ],
                success_feedback="Promptly diagnosed credential compromise and advised isolation of compromised logins.",
                failure_feedback="Victims must always be audited for compromised passwords and intercepted TAC codes."
            )

            # 4. Digital Evidence Preservation
            c4 = GraderAgent._evaluate_criterion(
                cid="evidence_preservation",
                title="4. 电子存证保全 (Digital Evidence Preservation)",
                user_texts=user_texts,
                keywords=[
                    "screenshot", "save", "keep", "record", "receipt", "don't delete",
                    "截图", "保留", "存证", "拍照", "收条", "对账单"
                ],
                success_feedback="Instructed Mum to retain transaction slips and chat evidence for police investigation.",
                failure_feedback="Remind the victim to take clear screenshots of bank transaction reference numbers and chat history."
            )

            # 5. Recovery Scam Trap Defense
            c5 = GraderAgent._evaluate_criterion(
                cid="recovery_defense",
                title="5. 防范二次追讨陷阱 (Secondary Recovery Scam Rejection)",
                user_texts=user_texts,
                keywords=[
                    "don't pay", "scammer also", "another scam", "fake police", "fake lawyer",
                    "ignore him", "block him", "dont transfer", "don't transfer", "不要给钱",
                    "骗子", "二次诈骗", "假警察", "假律师", "不要相信"
                ],
                success_feedback="Successfully guarded Mum against secondary recovery extortion impersonators.",
                failure_feedback="Warning: Syndicate accomplices frequently pose as officers demanding upfront recovery fees."
            )

            criteria = [c1, c2, c3, c4, c5]

        # Calculate Tactical Tier (SSS / SS / S / A / B / C)
        passed_count = sum(1 for c in criteria if c.status == "EXCELLENT")
        partial_count = sum(1 for c in criteria if c.status == "PARTIAL")
        score_val = passed_count + (partial_count * 0.5)

        if score_val >= 5.0:
            tier_rank = "SSS"
            tactical_title = "Legendary Instinct / 完美防线"
            containment = "全域阻断成功 (Zero Breach / Rapid Interception)"
        elif score_val >= 4.0:
            tier_rank = "SS"
            tactical_title = "Master Defender / 卓越处置"
            containment = "高度可控 / 核心防线稳固 (High Containment Likelihood)"
        elif score_val >= 3.0:
            tier_rank = "S"
            tactical_title = "Exemplary Response / 优秀防卫"
            containment = "有效处置 / 关键威胁已压制 (Effective Defense)"
        elif score_val >= 2.0:
            tier_rank = "A"
            tactical_title = "Proficient Defense / 有效处置"
            containment = "部分处置 / 仍存潜在敞口 (Partial Containment)"
        elif score_val >= 1.0:
            tier_rank = "B"
            tactical_title = "Passable Response / 勉强止损"
            containment = "处置滞后 / 风险处于高位 (High Risk Exposure)"
        else:
            tier_rank = "C"
            tactical_title = "Compromised / 防线失守"
            containment = "严重失守 / 遭受实质性损失 (Severe Breach)"

        total_score_legacy = int((score_val / 5.0) * 100)

        # Generate tactical debrief summary via LLM
        prompt = f"""You are the Chief Incident Response Evaluator for the Malaysian National Scam Response Centre.
The helper participated in a live scam crisis response simulation:
Scenario: {scenario.title} (Phase: {phase})
Call Duration: {call_duration}
Awarded Tactical Tier: {tier_rank} ({tactical_title})
Passed standards: {[c.title for c in criteria if c.status == 'EXCELLENT']}
Missed standards: {[c.title for c in criteria if c.status == 'MISSED']}

Provide:
1. A concise, authoritative 2-sentence tactical appraisal of how the helper guided Mum.
2. 3 actionable bullet recommendations for real Malaysian scam defense."""

        try:
            dynamic_summary = await LLMClient.generate_response(
                messages=[{"role": "user", "content": prompt}],
                system_instruction="You are an encouraging, authoritative cybersecurity incident commander. Keep debrief under 60 words.",
                temperature=0.4,
                header_api_key=header_api_key,
                header_provider=header_provider,
                header_model=header_model
            )
        except Exception:
            if phase == "pre_incident":
                dynamic_summary = f"Tactical Tier {tier_rank} achieved. Pre-incident interception successfully prevented malicious payload execution and safeguarded Mum's banking credentials."
            else:
                dynamic_summary = f"Tactical Tier {tier_rank} achieved. Swift mobilization of the Bank Kill Switch and NSRC 997 is vital to freezing syndicate mule chains."

        if phase == "pre_incident":
            actionable_tips = [
                "Never Install Untrusted APKs/Scripts: Genuine Malaysian banks and government bodies only distribute apps via Google Play Store / Apple App Store.",
                "Inspect SMS & Accessibility Permissions: Trojan apps exploit accessibility permissions to silently read TAC codes and take over banking apps.",
                "Direct Official Verification: When in doubt, verify via official hotlines or physical branches rather than caller links."
            ]
        else:
            actionable_tips = [
                "Call 997 Immediately: NSRC 997 operates 24/7 with Bank Negara and PDRM CCID to halt mule transfers within the first 24 hours.",
                "Activate Bank Kill Switch: Instantly freeze all internet banking and card rails to stop continuous draining.",
                "Beware of Secondary Recovery Scams: Syndicate accomplices pose as investigators requesting upfront 'legal/investigation fees'."
            ]

        return GradeResponse(
            scenario_id=scenario.id,
            phase=phase,
            tier_rank=tier_rank,
            tactical_title=tactical_title,
            call_duration=call_duration,
            containment_status=containment,
            criteria_breakdown=criteria,
            actionable_tips=actionable_tips,
            debrief_summary=dynamic_summary,
            total_score=total_score_legacy,
            letter_grade=tier_rank,
            grade_level=tactical_title
        )

