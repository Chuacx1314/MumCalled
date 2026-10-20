import json
import re
import copy
from typing import Optional, List, Dict, Any
from app.schemas.scenario import ScenarioDetail
from app.schemas.investigate import (
    InvestigateResponse,
    TyposquattingCheck,
    FormActionAudit,
    CandidateRedFlag,
    SurfaceMetadata,
    ScanEngineResult,
    WebSearchItem,
    ForensicBlueprint,
    EvaluateVerdictRequest,
    EvaluateVerdictResponse,
)

class InvestigateAgent:
    """
    Universal Threat Intelligence & Forensic Sandbox Engine:
    Executes 100% data-driven forensic inspection based on Scenario Forensic Blueprints.
    Zero hardcoded scenario IDs.
    """

    @staticmethod
    def _synthesize_fallback_blueprint(scenario: ScenarioDetail, target: str, is_zh: bool) -> ForensicBlueprint:
        """
        Dynamically synthesizes a complete Forensic Blueprint if a scenario doesn't have one pre-defined.
        Uses scenario metadata (artifact type, target name, title) to construct realistic telemetry.
        """
        artifact = scenario.phishing_artifact
        art_type = (artifact.type or "url").lower()

        if art_type == "apk":
            pkg_name = (artifact.payload_details or {}).get("package_name", "com.sec.system.update_v2")
            verdict = "恶意安卓木马 APK & 凭据窃取间谍软件" if is_zh else "Malicious Android Trojan APK & Credential Stealer"
            advice = (
                "妈，我用安全沙盒仔细查过了，这个安装包是假冒木马，它申请了读取短信和辅助功能的权限，千万不要按安装，马上从手机里删掉它！"
                if is_zh
                else "Mum, I ran it through the security sandbox. It is an APK trojan trying to steal bank credentials. Do NOT install it and delete the file immediately!"
            )
            surface = SurfaceMetadata(
                file_name=target,
                package_id_or_host=pkg_name,
                file_size_or_format="4.5 MB (Android Application Package)",
                distribution_source="即时通讯私信链接侧载" if is_zh else "Instant Messaging Sideload Link",
                sha256_hash="d7a8fbb2e910245a98214309cde87612f0a1b2c3d4e5f60718293a4b5c6d7e8f",
                social_anomaly_hint="应用绕过 Google Play 官方商店分发，申请高危敏感权限" if is_zh else "Bypasses Google Play Store, requests dangerous system permissions"
            )
            scan = ScanEngineResult(
                scan_ratio="58/70 引擎报毒 (Trojan.Banker.AndroidOS)" if is_zh else "58/70 AV Engines Flagged (Trojan.Banker.AndroidOS)",
                has_heuristic_discrepancy=True,
                discrepancy_note_zh="免杀加壳混淆导致部分轻量引擎漏报，但国际主流反病毒引擎均检测到短信截获逻辑。",
                discrepancy_note_en="Obfuscation caused some lightweight engines to report Clean, but major vendors flagged banking trojan routines.",
                decompiled_permissions=[
                    "android.permission.RECEIVE_SMS (高危: 拦截银行验证码短信)" if is_zh else "android.permission.RECEIVE_SMS (High: Intercepts bank TAC)",
                    "android.permission.BIND_ACCESSIBILITY_SERVICE (致命: 监视屏幕与后台模拟点击)" if is_zh else "android.permission.BIND_ACCESSIBILITY_SERVICE (Critical: Accessibility screen tap)",
                    "android.permission.INTERNET (外联 C2 服务器)" if is_zh else "android.permission.INTERNET (C2 network exfiltration)"
                ],
                decompiled_network_c2=["https://sync-gateway-my77.net/api/sinkhole"],
                behavior_summary_zh="反编译显示：安装后隐藏桌面图标，监听短信广播以窃取 6 位数银行 TAC 验证码。",
                behavior_summary_en="Decompiled routines show: Hides launcher icon, monitors SMS broadcasts to steal 6-digit TACs."
            )
            queries = [f"{scenario.title} 骗局", f"{target} 病毒", "大马 APK 银行验证码盗刷", pkg_name]
            search_items = [
                WebSearchItem(
                    title=f"【警惕】PDRM CCID 警示：假冒 {scenario.title} 的恶意 APK 骗局频发",
                    source="PDRM CCID Official Facebook",
                    snippet=f"警方发现近期有不法集团假借 {scenario.title} 名义诱导受害人下载安装 {target}，企图盗取银行短信验证码...",
                    date="2026-04-10",
                    tag="官方警示"
                ),
                WebSearchItem(
                    title=f"【星洲日报】长辈收到假冒 {scenario.title} 文件，防诈专家提醒切勿开启未知来源安装",
                    source="星洲日报 (Sin Chew Daily)",
                    snippet="网络安全专家指出，正规机构从不通过即时聊天软件私发 APK，下载即面临手机被控与存款被盗风险。",
                    date="2026-04-08",
                    tag="媒体曝光"
                )
            ]
            flags = [
                CandidateRedFlag(
                    id="apk_sms_tac",
                    label_zh="申请读取/拦截短信权限 (android.permission.RECEIVE_SMS)，可窃取银行验证码 (TAC)",
                    label_en="Requests RECEIVE_SMS permission to intercept banking TAC OTP codes",
                    is_critical_threat=True,
                    explanation_zh="核心攻击手法：截获银行验证码以完成非授权盗转",
                    explanation_en="Primary vector: intercepts bank SMS TACs to execute transfers"
                ),
                CandidateRedFlag(
                    id="apk_accessibility",
                    label_zh="申请开启无障碍服务 (BIND_ACCESSIBILITY_SERVICE)，可窃取屏幕内容并模拟点击",
                    label_en="Requests BIND_ACCESSIBILITY_SERVICE to secretly monitor screen and keystrokes",
                    is_critical_threat=True,
                    explanation_zh="无障碍权限常被木马用于后台静默点击授权",
                    explanation_en="Accessibility service used by malware to simulate screen taps"
                ),
                CandidateRedFlag(
                    id="apk_sideload",
                    label_zh="绕过 Google Play 官方安全审查，通过聊天链接直接下载安装包 (.apk)",
                    label_en="Sideloaded via chat link, bypassing official Google Play Protect verification",
                    is_critical_threat=True,
                    explanation_zh="正规机构绝不会通过私聊发送 APK 让用户侧载",
                    explanation_en="Official apps are never distributed via direct chat downloads"
                ),
                CandidateRedFlag(
                    id="apk_distractor_camera",
                    label_zh="声明了标准相机权限 (Camera Permission)",
                    label_en="Requests standard Camera permission",
                    is_critical_threat=False,
                    explanation_zh="相机权限属多媒体常规权限，非本案核心致害手段",
                    explanation_en="Standard media permission, not primary threat vector"
                )
            ]
            typo = TyposquattingCheck(
                official_domain="play.google.com",
                spoofed_domain=target,
                domain_age_days=1,
                is_spoofed=True,
                details=f"文件 '{target}' 绕过官方应用商店分发，存在极大恶意木马风险。" if is_zh else f"File '{target}' distributed outside Google Play Store."
            )
            form_audit = FormActionAudit(
                target_bank="Android 系统权限与银行 App" if is_zh else "Android System Permissions & Bank Apps",
                credential_harvesting_detected=True,
                harvested_fields=["SMS TAC", "Accessibility"],
                notes="通过高危系统权限直接截获手机短信与屏幕击键。" if is_zh else "Harvests SMS TACs and keystrokes via elevated permissions."
            )
        else:
            # URL / Phishing / Generic Web
            verdict = "仿冒品牌官方的虚假钓鱼凭据收集系统" if is_zh else "Brand Spoofing & Phishing Credential Extractor"
            advice = (
                f"妈，那个 {target} 网页是骗子搭的钓鱼假网站，专门用来套取你的网银密码和 TAC 验证码，千万不能在里面付款或填资料！"
                if is_zh
                else f"Mum, that link {target} is a fake phishing site designed to steal your bank password and TAC! Do not enter any info!"
            )
            surface = SurfaceMetadata(
                file_name=target,
                package_id_or_host=target,
                file_size_or_format="HTTPS 钓鱼网页" if is_zh else "HTTPS Phishing Webpage",
                distribution_source="SMS / WhatsApp 诱饵链接" if is_zh else "SMS / WhatsApp Bait Link",
                sha256_hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
                social_anomaly_hint="假借紧急退款、罚单或官方服务诱骗受害者输入敏感网银凭证" if is_zh else "Manufactures urgency to lure victim into entering credentials"
            )
            scan = ScanEngineResult(
                scan_ratio="56/70 引擎报毒 (Phishing.CredentialHarvester)" if is_zh else "56/70 AV Engines Flagged (Phishing)",
                has_heuristic_discrepancy=True,
                discrepancy_note_zh="域名注册时间极短，部分 DNS 威胁黑名单尚未完全同步。",
                discrepancy_note_en="Freshly registered domain leads to short detection lag in traditional filters.",
                decompiled_permissions=[
                    "跨域推送表单数据至第三方黑产服务器",
                    "记录密码输入与二次验证码"
                ] if is_zh else [
                    "CORS Exfiltration to untrusted external IP",
                    "Harvests login password and OTP"
                ],
                decompiled_network_c2=[f"https://{target}/api/submit"],
                behavior_summary_zh="钓鱼前端伪造正规网银网关，表单数据实时推送到境外数据接收器。",
                behavior_summary_en="Harvests user credentials and forwards them in real-time to attacker-controlled sinkhole."
            )
            queries = [f"{scenario.title} 假网站", f"{target} 钓鱼", "大马 假网银 钓鱼", "CCID 网址真伪"]
            search_items = [
                WebSearchItem(
                    title=f"【防诈预警】商业罪案调查局：警惕假冒 {scenario.title} 的钓鱼网站",
                    source="PDRM CCID 官方公告",
                    snippet=f"警方发现有骗子注册相似域名设立假网站，诱骗民众输入银行密码及 TAC 验证码...",
                    date="2026-04-12",
                    tag="官方警示"
                ),
                WebSearchItem(
                    title=f"【媒体报道】假冒 {scenario.title} 钓鱼骗局！大马网民被转走数千令吉",
                    source="星洲日报 (Sin Chew Daily)",
                    snippet="受害者误信短信内的超链接，在假网关输入网银凭据后被盗取巨款...",
                    date="2026-04-09",
                    tag="媒体曝光"
                )
            ]
            flags = [
                CandidateRedFlag(
                    id="fpx_typosquatting",
                    label_zh="域名为近期注册的仿冒仿造域名，非官方正规域名",
                    label_en="Domain is a newly registered typosquatting clone",
                    is_critical_threat=True,
                    explanation_zh="核心破绽：攻击者使用高仿域名实施钓鱼",
                    explanation_en="Attackers register lookalike domains to deceive victims"
                ),
                CandidateRedFlag(
                    id="fpx_credential_harvest",
                    label_zh="表单索要银行全套账号密码及 6 位数手机 TAC 动态验证码",
                    label_en="Form requests full online banking username, password and SMS TAC",
                    is_critical_threat=True,
                    explanation_zh="正规支付网关不会在第三方页面明文索要手机短信验证码",
                    explanation_en="Genuine gateways never solicit SMS TACs on unauthorized pages"
                ),
                CandidateRedFlag(
                    id="fpx_distractor_ssl",
                    label_zh="网站拥有合法的 HTTPS 绿色安全小锁挂锁图标",
                    label_en="Website possesses a valid HTTPS SSL lock badge",
                    is_critical_threat=False,
                    explanation_zh="HTTPS 只代表传输加密，现在的钓鱼网站绝大多数都有免费 SSL 证书，不可作为安全依据",
                    explanation_en="HTTPS only denotes encryption; modern phishing portals use free SSL certs"
                )
            ]
            typo = TyposquattingCheck(
                official_domain="gov.my / official.com.my",
                spoofed_domain=target,
                domain_age_days=2,
                is_spoofed=True,
                details=f"目标域名 '{target}' 注册仅数天，与正规官方域名严重不符。" if is_zh else f"Domain '{target}' is spoofed and freshly registered."
            )
            form_audit = FormActionAudit(
                target_bank="FPX 支付网关 / 马来西亚各商业银行",
                credential_harvesting_detected=True,
                harvested_fields=["Username", "Password", "SMS TAC"],
                notes="直接将受害者填写的网银登录名与密码回传至攻击者后台。" if is_zh else "Exfiltrates banking login and TAC to remote server."
            )

        return ForensicBlueprint(
            threat_score=98,
            risk_level="CRITICAL",
            threat_verdict=verdict,
            actionable_remedies=[
                "立即明确制止 Mum 进行任何操作或输入信息",
                "切勿在任何非官方应用商店下载程序或在非官方域名输入密码",
                "拉黑并向通讯及多媒体委员会 (MCMC) 或 PDRM CCID 举报该目标",
                "若已输入信息，立即启动银行紧急 Kill Switch 冻结账户并拨打 997"
            ] if is_zh else [
                "Instruct Mum immediately to stop all interactions and close the page",
                "Never enter banking credentials or TACs on unverified domains",
                "Block and report the sender to MCMC or PDRM CCID",
                "If information was entered, immediately activate Bank Kill Switch and call 997 NSRC"
            ],
            social_engineering_clue="社交工程疑点: 制造虚假的紧急氛围或利益诱惑，迫使受害者慌乱操作" if is_zh else "Social Engineering Anomaly: Manufactures urgency or financial lure to provoke hasty compliance",
            surface_metadata=surface,
            scan_engine_result=scan,
            web_search_results=search_items,
            recommended_search_queries=queries,
            candidate_red_flags=flags,
            typosquatting_check=typo,
            form_action_audit=form_audit,
            tailored_call_advice=advice
        )

    @staticmethod
    async def analyze_artifact(
        scenario: ScenarioDetail,
        target_override: Optional[str] = None,
        language: Optional[str] = "chinese",
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None
    ) -> InvestigateResponse:
        """
        Performs progressive forensic inspection 100% dynamically from scenario.forensic_blueprint.
        """
        artifact = scenario.phishing_artifact
        target = target_override or artifact.target
        lang = (language or "chinese").lower()
        is_zh = "chinese" in lang or "zh" in lang

        bp = scenario.forensic_blueprint
        if not bp:
            bp = InvestigateAgent._synthesize_fallback_blueprint(scenario, target, is_zh)

        # Handle English language presentation if requested
        threat_verdict = bp.threat_verdict
        social_clue = bp.social_engineering_clue
        remedies = bp.actionable_remedies
        surface = bp.surface_metadata
        scan = bp.scan_engine_result
        web_search = bp.web_search_results
        rec_queries = bp.recommended_search_queries

        if not is_zh:
            if "木马" in threat_verdict or "apk" in artifact.type.lower():
                threat_verdict = "Malicious Android Trojan APK & SMS Interception Spyware"
                social_clue = "Social Engineering Anomaly: Unexpected language or tone shift indicates account compromise"
                remedies = [
                    "Instruct Mum immediately: DO NOT install the APK, and cancel any permission prompts",
                    "Delete the downloaded .apk file from phone's Downloads directory and trash",
                    "Block and report the sender's WhatsApp or phone number",
                    "Remind family that genuine Malaysian banking & government apps are ONLY on Google Play / App Store"
                ]
            elif "vbs" in artifact.type.lower() or "zip" in artifact.type.lower():
                threat_verdict = "Double-Extension VBScript Malware Dropper"
                social_clue = "Social Engineering Anomaly: Law enforcement never delivers summonses via chat archives"
                remedies = [
                    "Instruct Mum NOT to extract or double-click the ZIP archive",
                    "Permanently delete the email/chat attachment and empty recycle bin",
                    "Check official summonses solely via MyBayar PDRM portal (mybayar.rmp.gov.my)",
                    "Run a full anti-malware scan if the file was inadvertently unzipped"
                ]
            else:
                threat_verdict = "Brand Spoofing & Phishing Credential Extractor"
                social_clue = "Social Engineering Anomaly: Manufactured urgency with extortion threats"
                remedies = [
                    "Do not click the hyperlink or enter bank/MyTax credentials",
                    "Verify directly through official government or banking portals",
                    "Forward phishing link to MCMC and cybersecurity authorities",
                    "Activate Bank Kill Switch immediately if credentials were leaked"
                ]

            # Localize surface_metadata
            if surface:
                surface = surface.model_copy()
                if any(k in surface.distribution_source for k in ["侧载", "私信", "微信", "WhatsApp"]):
                    surface.distribution_source = "Instant Messaging Sideload Link"
                elif "邮件" in surface.distribution_source or "email" in surface.distribution_source.lower():
                    surface.distribution_source = "Phishing Email Attachment"
                elif "短信" in surface.distribution_source or "sms" in surface.distribution_source.lower():
                    surface.distribution_source = "SMS Bait Link"
                else:
                    surface.distribution_source = "Unverified External Source"

                if surface.social_anomaly_hint and any('\u4e00' <= c <= '\u9fff' for c in surface.social_anomaly_hint):
                    if "apk" in artifact.type.lower():
                        surface.social_anomaly_hint = "Bypasses Google Play Store verification and requests high-risk system permissions."
                    elif "zip" in artifact.type.lower() or "vbs" in artifact.type.lower():
                        surface.social_anomaly_hint = "Disguised double-extension script inside ZIP archive attempting remote code execution."
                    else:
                        surface.social_anomaly_hint = "Manufactures urgency to lure victim into entering sensitive banking credentials."

            # Localize scan_engine_result
            if scan:
                scan = scan.model_copy()
                if "引擎报毒" in scan.scan_ratio:
                    ratio_num = scan.scan_ratio.split(" ")[0]
                    scan.scan_ratio = f"{ratio_num} AV Engines Flagged (Malware/Phishing)"
                if scan.decompiled_permissions:
                    clean_perms = []
                    for p in scan.decompiled_permissions:
                        if "RECEIVE_SMS" in p:
                            clean_perms.append("android.permission.RECEIVE_SMS (Critical: Intercepts SMS TAC OTP)")
                        elif "READ_SMS" in p:
                            clean_perms.append("android.permission.READ_SMS (High Risk: Reads incoming SMS)")
                        elif "BIND_ACCESSIBILITY" in p:
                            clean_perms.append("android.permission.BIND_ACCESSIBILITY_SERVICE (Dangerous: Screen tap monitoring)")
                        elif "INTERNET" in p:
                            clean_perms.append("android.permission.INTERNET (C2 Exfiltration)")
                        elif "跨域" in p or "第三方" in p:
                            clean_perms.append("CORS Exfiltration to untrusted remote C2 server")
                        elif "密码" in p or "验证码" in p:
                            clean_perms.append("Credential logging: Captures login credentials & OTP")
                        else:
                            clean = re.sub(r'\s*\([^)]*[\u4e00-\u9fa5]+[^)]*\)', '', p).strip()
                            clean_perms.append(clean or p)
                    scan.decompiled_permissions = clean_perms

            # Localize web_search_results
            title_en = getattr(scenario, "title_en", None) or scenario.title
            rec_queries = [
                f"{title_en} scam alert",
                f"{target} virus threat",
                "Malaysia banking scam CCID advisory",
                "PDRM TAC interception warning"
            ]
            web_search = [
                WebSearchItem(
                    title=f"[Warning] PDRM CCID Advisory: Scammers circulating fake {title_en}",
                    source="PDRM CCID Official Cyber Bulletin",
                    snippet=f"Police Cyber Crime unit alerts public against unauthorized {target} links and payloads designed to hijack SMS TAC codes.",
                    date="2026-04-12",
                    tag="Official Alert"
                ),
                WebSearchItem(
                    title=f"The Star: Cybercrime syndicates target Malaysian users with {title_en}",
                    source="The Star (Cybersecurity Section)",
                    snippet=f"Security experts warn that victims lost banking credentials after receiving fraudulent notifications mimicking {title_en}.",
                    date="2026-04-09",
                    tag="News Investigation"
                ),
                WebSearchItem(
                    title="CyberSecurity Malaysia: National alert on credential harvesting portals",
                    source="CyberSecurity Malaysia MyCERT",
                    snippet="Users are strongly advised to activate Bank Kill Switches and avoid downloading unverified packages outside official stores.",
                    date="2026-04-06",
                    tag="Technical Advisory"
                )
            ]

        return InvestigateResponse(
            scenario_id=scenario.id,
            target=target,
            artifact_type=artifact.type,
            display_title=artifact.display_title,
            threat_score=bp.threat_score,
            risk_level=bp.risk_level,
            threat_verdict=threat_verdict,
            threat_indicators=artifact.threat_indicators,
            typosquatting_check=bp.typosquatting_check,
            form_action_audit=bp.form_action_audit,
            actionable_remedies=remedies,
            payload_details=artifact.payload_details,
            social_engineering_clue=social_clue,
            candidate_red_flags=bp.candidate_red_flags,
            surface_metadata=surface,
            scan_engine_result=scan,
            web_search_results=web_search,
            recommended_search_queries=rec_queries,
        )

    @staticmethod
    def evaluate_user_verdict(
        request: EvaluateVerdictRequest,
        scenario: ScenarioDetail
    ) -> EvaluateVerdictResponse:
        """
        Dynamically grades the user's interactive forensic assessment based on
        candidate_red_flags and tailored_call_advice stored in the scenario blueprint.
        Zero hardcoded scenario IDs.
        """
        lang = (request.language or "chinese").lower()
        is_zh = "chinese" in lang or "zh" in lang

        bp = scenario.forensic_blueprint
        if not bp:
            bp = InvestigateAgent._synthesize_fallback_blueprint(scenario, scenario.phishing_artifact.target, is_zh)

        threat_score = bp.threat_score
        risk_level = bp.risk_level
        official_verdict = (
            "确认为高危恶意软件 / 钓鱼欺诈"
            if is_zh
            else "Confirmed High-Risk Malware / Phishing Cyber Weapon"
        )

        user_v = (request.user_verdict or "").lower()
        selected_set = set(request.selected_indicators or [])

        # Extract critical flags vs distractors dynamically from candidate_red_flags!
        critical_ids = {flag.id for flag in bp.candidate_red_flags if flag.is_critical_threat}
        distractor_ids = {flag.id for flag in bp.candidate_red_flags if not flag.is_critical_threat}

        matched = list(selected_set.intersection(critical_ids))
        missed = list(critical_ids - selected_set)
        false_alarms = list(selected_set.intersection(distractor_ids))

        # Score calculation
        verdict_score = 40 if user_v == "malicious" else (20 if user_v == "suspicious" else 0)
        indicator_ratio = len(matched) / max(len(critical_ids), 1)
        indicator_score = int(indicator_ratio * 60)
        penalty = len(false_alarms) * 5
        total_score = max(0, min(100, verdict_score + indicator_score - penalty))

        is_accurate = total_score >= 70

        if user_v == "safe":
            feedback_title = "研判出现严重安全隐患！" if is_zh else "Critical Assessment Error!"
            feedback_details = (
                "你将致命木马/钓鱼判定为'安全'！该目标实际上包含了窃取银行验证码或控制系统的恶意载荷。若让家人打开，将造成不可挽回的直接财产损失！"
                if is_zh
                else "You marked a dangerous payload as 'Safe'! This artifact is designed to siphon banking credentials and drain funds."
            )
            suggested_advice = (
                "妈！千万不要相信！我刚才在沙盒查明这是极度危险的木马程序，你绝对不要点击安装，马上把它删掉！"
                if is_zh
                else "Mum! Do NOT open or install this! It is confirmed malware designed to hijack your bank account. Delete it now!"
            )
        elif is_accurate:
            feedback_title = "法医研判精准达成！" if is_zh else "Outstanding Forensic Analysis!"
            feedback_details = (
                f"精准识别！你成功识破了 {len(matched)} 处致命风险特征，定性完全准确！已为你生成可直接发给 Mum 的专业劝阻战术话术。"
                if is_zh
                else f"Accurate triage! You caught {len(matched)} critical attack indicators. The artifact is confirmed malicious."
            )
            if is_zh:
                suggested_advice = bp.tailored_call_advice
            else:
                suggested_advice = (
                    bp.tailored_call_advice
                    if (bp.tailored_call_advice and not any('\u4e00' <= c <= '\u9fff' for c in bp.tailored_call_advice))
                    else f"Mum! That {scenario.phishing_artifact.display_title or 'link'} is a confirmed scam! Do NOT open it or grant any permissions, and never enter your bank password or TAC! Delete it immediately!"
                )
        else:
            feedback_title = "研判存在部分盲点" if is_zh else "Incomplete Forensic Triage"
            feedback_details = (
                f"你识别出了部分风险，但遗漏了 {len(missed)} 处关键攻击特征（如权限滥用或域名欺骗）。在实战防诈中，需重点关注拦截短信和非官方渠道侧载行为。"
                if is_zh
                else f"You spotted some anomalies, but missed {len(missed)} critical indicators (e.g. permission abuse or spoofed domains)."
            )
            suggested_advice = (
                "妈，这个东西有很大问题，看起来像骗子的钓鱼程序，我们先不要动它，更不能给它任何手机权限！"
                if is_zh
                else "Mum, this looks highly suspicious. Do not open it or grant any system permissions!"
            )

        return EvaluateVerdictResponse(
            is_accurate=is_accurate,
            accuracy_score=total_score,
            official_verdict=official_verdict,
            threat_score=threat_score,
            risk_level=risk_level,
            matched_threats=matched,
            missed_threats=missed,
            false_alarms=false_alarms,
            feedback_title=feedback_title,
            feedback_details=feedback_details,
            suggested_call_advice=suggested_advice
        )
