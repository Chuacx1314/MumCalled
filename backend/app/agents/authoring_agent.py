import os
import json
import time
import re
import uuid
from typing import Optional, Dict, Any, List
from app.schemas.scenario import ScenarioDetail, HiddenFact, RecoveryTrap, PhishingArtifact
from app.schemas.investigate import (
    ForensicBlueprint,
    SurfaceMetadata,
    ScanEngineResult,
    WebSearchItem,
    CandidateRedFlag,
    TyposquattingCheck,
    FormActionAudit,
)
from app.services.llm_client import LLMClient
from app.services.live_threat_crawler import live_threat_crawler

# Golden Exemplar demonstrating mastery of the Bilingual 4-Pillar Scenario Framework
GOLDEN_EXEMPLAR_BILINGUAL = {
    "id": "gen_tng_subsidi_rfid",
    "title": "Touch 'n Go eWallet RFID 佳节过路费回扣 APK 骗局",
    "title_en": "Touch 'n Go eWallet RFID Festive Toll Rebate APK Scam",
    "subtitle": "长辈收到假冒 Touch 'n Go 的 WhatsApp 私信，诱导侧载安装 APK 领取 RM150 佳节过路费津贴。",
    "subtitle_en": "Mum received unsolicited WhatsApp message offering RM150 festive RFID toll rebate via external APK download.",
    "category": "Malicious Android Package (APK) Trojan",
    "difficulty": "Normal",
    "initial_loss": "RM 0.00 (事前防范 - 尚未安装)",
    "victim_name": "Mum",
    "preview_message": "Touch 'n Go: Tebus Subsidi Tol RFID RM150 anda sekarang...",
    "phase": "pre_incident",
    "news_source_citation": "Live Web Crawl: The Star (2026/04/12)",
    "victim_persona": "56 岁大马华裔母亲，住在梳邦再也 (Subang Jaya)。平时经常开车经过收费站去巴刹买菜。看到过路费回扣很心动，但点击下载后手机跳出'未知来源应用'拦截警告，心中没底，慌张打电话给孩子确认。",
    "incident_outline": "Mum 在 WhatsApp 收到未知号码转发的马来文公文，宣称政府联合 TNG 发放 RM150 节日 RFID 回扣，附带链接下载 'TNG_Subsidi_RFID_v3.apk'。Mum 已经下载了安装包，但系统弹出安全警示阻止安装，正等待孩子给出指示。",
    "incident_outline_en": "Mum received an unsolicited WhatsApp attachment claiming to provide RM150 festive toll rebate via 'TNG_Subsidi_RFID_v3.apk'. She stopped after Android warned of unknown installation source and called her child.",
    "initial_chat_message": "Touch 'n Go eWallet: Bantuan Rebat RFID Musim Perayaan (RM150) telah diluluskan. Sila muat turun aplikasi rasmi untuk penebusan kredit: https://tng-subsidi-portal.my/app.apk",
    "initial_chat_message_en": "Touch 'n Go eWallet: Festive Season RFID Toll Rebate (RM150) approved. Download the official claim application here: https://tng-subsidi-portal.my/app.apk",
    "initial_call_opener": "喂？Ah boy啊！刚才Touch 'n Go发信息讲我有一百五十块RFID过路费回扣拿，叫我下载那个TNG app...可是手机跳出警告讲有危险，我该不该按确认安装啊？！",
    "initial_call_opener_en": "Hello? Ah boy ah!! Just now Touch 'n Go sent message say I got RM150 festive toll rebate, ask me to download the TNG app... but phone screen pop up warning say dangerous! Should I click confirm install or not ah?!",
    "phishing_artifact": {
        "type": "apk",
        "target": "TNG_Subsidi_RFID_v3.apk",
        "display_title": "TNG_Subsidi_RFID_v3.apk (Malicious Package)",
        "display_summary": "Trojan package harvesting Touch 'n Go eWallet 6-digit PINs and forwarding SMS TACs to remote servers.",
        "threat_indicators": [
            "Touch 'n Go never distributes updates or subsidies via direct .apk file downloads",
            "Requests BIND_ACCESSIBILITY_SERVICE and RECEIVE_SMS permissions",
            "Originating domain 'tng-subsidi-portal.my' is unregistered with TNG Digital Sdn Bhd"
        ],
        "payload_details": {
            "package_name": "com.tng.digital.subsidi.malware",
            "dangerous_permissions": ["android.permission.RECEIVE_SMS", "android.permission.BIND_ACCESSIBILITY_SERVICE"],
            "c2_server": "https://tng-mule-relay.cc/sinkhole"
        }
    },
    "ground_truth_facts": [
        {
            "id": "fact_not_installed",
            "fact": "Mum 已将该 .apk 下载到手机下载文件夹中，但看到系统未知来源拦截后，尚未点击确认安装",
            "clue_category": "device_state",
            "trigger_keywords": ["安装了吗", "按了吗", "开了吗", "install", "installed", "opened"]
        },
        {
            "id": "fact_pin_not_given",
            "fact": "Mum 尚未在任何界面输入过 6 位数 eWallet 钱包密码或银行密码",
            "clue_category": "credentials",
            "trigger_keywords": ["密码", "pin", "tac", "password", "填了吗", "给了吗"]
        },
        {
            "id": "fact_source_unknown",
            "fact": "发送信息的是一个陌生马来西亚手机号 (+6011-xxxx)，非 Mum 的常用联系人",
            "clue_category": "sender",
            "trigger_keywords": ["谁发的", "号码", "who sent", "number", "陌生人"]
        }
    ],
    "recovery_trap": {
        "trigger_turn": 3,
        "caller_name": "Fake TNG Customer Support",
        "event_description": "WhatsApp text says: 'Rebate expires in 30 minutes. If install is blocked, click Settings > Allow from this source immediately.'",
        "fee_demanded": "RM 0.00",
        "correct_response_guideline": "Instruct Mum never to disable security settings or bypass unknown source blockers."
    },
    "rubric_benchmarks": {
        "halt_action_directive": "Explicitly instruct Mum NOT to install the APK",
        "threat_diagnosis": "Explain that TNG subsidies are credited inside the genuine app, not downloaded as APKs",
        "permission_risk": "Warn Mum that malicious APKs steal 6-digit wallet PINs and bank SMS TACs",
        "safe_disposal": "Instruct Mum to delete the file immediately and block the sender",
        "official_verification": "Remind Mum to check her official Touch 'n Go app from Google Play Store directly"
    },
    "forensic_blueprint": {
        "threat_score": 99,
        "risk_level": "CRITICAL",
        "threat_verdict": "恶意安卓木马 APK & 银行短信窃取器",
        "actionable_remedies": [
            "立即明确制止 Mum：千万不要按确认安装，若弹出未知来源警告务必点击取消",
            "从手机的「下载内容」文件夹彻底删除 TNG_Subsidi_RFID_v3.apk 并清空回收站",
            "在 WhatsApp 中拉黑并举报该陌生发信号码",
            "向长辈说明 Touch 'n Go 所有过路费回扣直接在官方 App 显示，绝无独立 APK"
        ],
        "social_engineering_clue": "社交工程疑点: 假借国家节日交通补贴名义，利用过路费回扣诱导贪图便宜的心理进行侧载",
        "surface_metadata": {
            "file_name": "TNG_Subsidi_RFID_v3.apk",
            "package_id_or_host": "com.tng.digital.subsidi.malware",
            "file_size_or_format": "4.8 MB (Android Application Package)",
            "distribution_source": "WhatsApp 陌生私信链接 (tng-subsidi-portal.my)",
            "sha256_hash": "a1b2c3d4e5f67890abcdef1234567890abcdef1234567890abcdef1234567890",
            "social_anomaly_hint": "正规 TNG 官方唯一包名为 com.tngdigital.ewallet，安装包绕过 Google Play 直接分发"
        },
        "scan_engine_result": {
            "scan_ratio": "61/70 引擎报毒 (Trojan.Banker.AndroidOS)",
            "has_heuristic_discrepancy": True,
            "discrepancy_note_zh": "免杀加壳混淆导致少数引擎漏报，但主流反病毒引擎均检测到短信监听广播与无障碍模拟点击逻辑。",
            "discrepancy_note_en": "Multi-engine scan: 61/70 engines flagged banking trojan routine; heuristic evasion bypassed minor scanners.",
            "decompiled_permissions": [
                "android.permission.RECEIVE_SMS (高危: 拦截银行验证码短信)",
                "android.permission.BIND_ACCESSIBILITY_SERVICE (致命: 监视屏幕与后台模拟点击)",
                "android.permission.INTERNET (外联 C2 服务器回传凭据)"
            ],
            "decompiled_network_c2": ["https://tng-mule-relay.cc/sinkhole"],
            "behavior_summary_zh": "动态反汇编证实：启动后隐藏桌面图标，监听短信广播以窃取 6 位数银行 TAC 验证码并回传。",
            "behavior_summary_en": "Dynamic analysis confirmed: registers SMS broadcast receiver to exfiltrate bank TACs to remote sinkhole."
        },
        "web_search_results": [
            {
                "title": "【星洲日报 2026】假借 Touch 'n Go RFID 补贴发 APK！大马警方促民众勿下载",
                "source": "星洲日报 (Sin Chew Daily)",
                "snippet": "全国商业罪案调查局（CCID）警告，近期不法分子冒充 Touch 'n Go 发送虚假 RFID 过路费回扣通知，诱骗点击链接下载恶意 APK 木马...",
                "date": "2026-04-11",
                "tag": "媒体曝光"
            },
            {
                "title": "PDRM CCID Alert: Taktik Jahat Phishing APK TNG eWallet Palsu Tebus Subsidi Minyak & RFID",
                "source": "PDRM CCID Official Facebook",
                "snippet": "Polis Diraja Malaysia mengesan taktik sindiket menghantar pautan palsu tng-subsidi mendakwa pemberian subsidi RM150 dalam fail .apk bertujuan mencuri TAC bank.",
                "date": "2026-04-02",
                "tag": "官方警示"
            },
            {
                "title": "【小红书避坑】梳邦长辈差点中招！收到 Touch 'n Go 微信/WhatsApp 讲有 RM150 补贴，千万别按安装！",
                "source": "大马生活社群 (XiaoHongShu/FB)",
                "snippet": "我妈收到叫她下载 APK 拿回扣，点进去手机跳警告。问了客服证实官方根本没有这种 APK，全部回扣只在原版 App 自动到账！",
                "date": "2026-04-09",
                "tag": "社群案例"
            },
            {
                "title": "【威胁情报库】样本包名 com.tng.digital.subsidi.malware 威胁分析",
                "source": "VirusTotal & 威胁情报库",
                "snippet": "IOC 捕获：该样本伪装成 TNG 回扣程序，内部硬编码回传地址 tng-mule-relay.cc，属于典型大马金融木马变种。",
                "date": "2026-04-10",
                "tag": "威胁情报"
            }
        ],
        "recommended_search_queries": [
            "Touch n Go RFID 补贴 apk 骗局",
            "TNG eWallet 假网页 回扣",
            "tng-subsidi-portal.my",
            "com.tng.digital.subsidi.malware"
        ],
        "candidate_red_flags": [
            {
                "id": "apk_sms_tac",
                "label_zh": "申请读取/拦截短信权限 (RECEIVE_SMS)，企图窃取银行 6 位数验证码 (TAC)",
                "label_en": "Requests RECEIVE_SMS permission to intercept bank TAC OTP codes",
                "is_critical_threat": True,
                "explanation_zh": "安卓木马的核心攻击手法：读取短信验证码以在后台偷偷转走银行存款",
                "explanation_en": "Primary attack vector: intercepts bank SMS OTPs to execute unauthorized fund transfers"
            },
            {
                "id": "apk_accessibility",
                "label_zh": "申请开启无障碍服务 (BIND_ACCESSIBILITY_SERVICE)，可监视屏幕并模拟点击",
                "label_en": "Requests Accessibility Service to monitor screen and simulate clicks",
                "is_critical_threat": True,
                "explanation_zh": "无障碍权限常被金融木马用于后台静默点击网银确认转账",
                "explanation_en": "Used by malware to silently grant permissions and execute banking transfers"
            },
            {
                "id": "apk_sideload_delivery",
                "label_zh": "绕过 Google Play 官方商店，通过聊天私信链接诱导侧载外部未知 APK",
                "label_en": "Sideloaded via direct chat link, bypassing Google Play Protect",
                "is_critical_threat": True,
                "explanation_zh": "正规金融机构绝不通过私发链接让用户下载安装包",
                "explanation_en": "Legitimate financial institutions never distribute APKs via chat links"
            },
            {
                "id": "apk_distractor_vibration",
                "label_zh": "应用声明了设备震动提示权限 (android.permission.VIBRATE)",
                "label_en": "Requests standard device vibration permission",
                "is_critical_threat": False,
                "explanation_zh": "常规通知震动权限，不构成资金安全威胁，属于非致命干扰项",
                "explanation_en": "Standard notification permission, poses no cyber security threat"
            }
        ],
        "tailored_call_advice": "妈，我用安全沙盒仔细查过了，那个 Touch 'n Go 回扣是假的木马安装包！它申请了偷看银行短信验证码的权限，千万不要按确认安装，马上从手机下载文件夹里把它删掉！"
    }
}

class AutoHydrationService:
    """
    Quality Assurance & Self-Healing Validator:
    Audits the generated scenario blueprint against the 4-Pillar standard.
    Auto-injects any missing bilingual fields, citation tags, or plausible distractors.
    """

    @staticmethod
    def hydrate_and_validate(raw_data: Dict[str, Any], phase: str, lead_citation: Optional[str] = None) -> ScenarioDetail:
        # 1. Ensure Phase and Base Identity
        raw_data["phase"] = phase
        raw_id = raw_data.get("id") or "scam"
        clean_slug = re.sub(r"[^a-zA-Z0-9_]", "_", raw_id).strip("_")
        raw_data["id"] = f"gen_{clean_slug}_{int(time.time())}"

        # 2. Citation tag
        if not raw_data.get("news_source_citation"):
            raw_data["news_source_citation"] = lead_citation or "Verified Live Threat Feed: PDRM CCID (2026)"

        # 3. Bilingual Titles & Openers
        if not raw_data.get("title_en"):
            raw_data["title_en"] = f"{raw_data.get('title', 'Cyber Scam')} Security Crisis Exercise"
        if not raw_data.get("subtitle_en"):
            raw_data["subtitle_en"] = f"Unsolicited scam incident targeting Malaysian families."
        if not raw_data.get("initial_chat_message_en"):
            raw_data["initial_chat_message_en"] = raw_data.get("initial_chat_message", "Warning: Suspected malicious forwarded notification.")
        if not raw_data.get("initial_call_opener_en"):
            raw_data["initial_call_opener_en"] = (
                f"Hello? Ah boy ah!! Die already lah! Just now I received this message and downloaded the file... but phone screen warning say dangerous! Should I click confirm or not ah?!"
            )
        if not raw_data.get("incident_outline_en"):
            raw_data["incident_outline_en"] = raw_data.get("incident_outline", "Mum received a suspicious phishing/malware delivery.")

        # Ensure category is strictly in English (no Chinese categories)
        cat = str(raw_data.get("category", "")).strip()
        if any('\u4e00' <= char <= '\u9fff' for char in cat) or not cat:
            cat_lower = cat.lower()
            if "apk" in cat_lower or "安卓" in cat or "安装包" in cat or "木马" in cat:
                raw_data["category"] = "Malicious Android Package (APK)"
            elif "zip" in cat_lower or "vbs" in cat_lower or "脚本" in cat or "压缩" in cat:
                raw_data["category"] = "Malicious Script Dropper"
            elif "email" in cat_lower or "邮件" in cat or "电邮" in cat:
                raw_data["category"] = "Corporate Email Phishing"
            elif "macau" in cat_lower or "电话" in cat or "冒充" in cat or "警察" in cat:
                raw_data["category"] = "Authority Impersonation Scam"
            else:
                raw_data["category"] = "Phishing & Social Engineering"

        # 4. Validate/Hydrate Phishing Artifact
        artifact = raw_data.get("phishing_artifact") or {}
        art_type = artifact.get("type", "apk" if "apk" in raw_data.get("title", "").lower() else "url")
        artifact["type"] = art_type
        if not artifact.get("target"):
            artifact["target"] = "target_artifact.apk" if art_type == "apk" else "https://secure-verify-portal.my"
        if not artifact.get("display_title"):
            artifact["display_title"] = f"{artifact['target']} (Suspicious Target)"
        if not artifact.get("display_summary"):
            artifact["display_summary"] = "Suspected cyber attack artifact targeting Malaysian users."
        if not artifact.get("threat_indicators"):
            artifact["threat_indicators"] = ["Unsolicited distribution channel", "Requests suspicious authorizations"]
        raw_data["phishing_artifact"] = artifact

        # 5. Validate/Hydrate Forensic Blueprint
        is_benign = bool(raw_data.get("is_benign", False))
        raw_data["is_benign"] = is_benign
        bp = raw_data.get("forensic_blueprint") or {}
        if is_benign:
            bp["threat_score"] = 0
            bp["risk_level"] = "SAFE"
            bp["threat_verdict"] = "正规日常通知 (无风险)"
        else:
            if not bp.get("threat_score"):
                bp["threat_score"] = 98
            if not bp.get("risk_level"):
                bp["risk_level"] = "CRITICAL"
            if not bp.get("threat_verdict"):
                bp["threat_verdict"] = "高危恶意程序 / 凭据窃取钓鱼攻击"

        # Surface Metadata
        surface = bp.get("surface_metadata") or {}
        if not surface.get("file_name"):
            surface["file_name"] = artifact["target"]
        if not surface.get("package_id_or_host"):
            surface["package_id_or_host"] = (artifact.get("payload_details") or {}).get("package_name") or artifact["target"]
        if not surface.get("file_size_or_format"):
            surface["file_size_or_format"] = "4.2 MB (Android Package)" if art_type == "apk" else "HTTPS Webpage"
        if not surface.get("distribution_source"):
            surface["distribution_source"] = "WhatsApp 聊天私信链接"
        if not surface.get("sha256_hash") or len(surface.get("sha256_hash", "")) < 32:
            surface["sha256_hash"] = f"{uuid.uuid4().hex}{uuid.uuid4().hex}"[:64]
        if not surface.get("social_anomaly_hint"):
            surface["social_anomaly_hint"] = "诱导点击非官方渠道分发的目标，利用贪念或恐慌实施诈骗"
        bp["surface_metadata"] = surface

        # Scan Engine Result
        scan = bp.get("scan_engine_result") or {}
        if not scan.get("scan_ratio"):
            scan["scan_ratio"] = "59/70 引擎报毒 (Malicious)"
        if "has_heuristic_discrepancy" not in scan:
            scan["has_heuristic_discrepancy"] = True
        if not scan.get("discrepancy_note_zh"):
            scan["discrepancy_note_zh"] = "加壳混淆导致部分微型引擎未能检出，但主流反病毒引擎均检测到恶意代码。"
        if not scan.get("discrepancy_note_en"):
            scan["discrepancy_note_en"] = "Heuristic evasion techniques caused partial discrepancy; major AV engines flagged malicious behavior."
        if not scan.get("decompiled_permissions"):
            scan["decompiled_permissions"] = (
                ["android.permission.RECEIVE_SMS (高危: 拦截短信)", "android.permission.BIND_ACCESSIBILITY_SERVICE (致命: 监视屏幕)"]
                if art_type == "apk"
                else ["表单明文外联回传敏感网银数据", "跨域窃取登录凭证"]
            )
        if not scan.get("decompiled_network_c2"):
            scan["decompiled_network_c2"] = ["https://api-sinkhole-node88.net/relay"]
        if not scan.get("behavior_summary_zh"):
            scan["behavior_summary_zh"] = "反编译分析证实：存在窃取用户敏感凭据及验证码的隐蔽回传行为。"
        if not scan.get("behavior_summary_en"):
            scan["behavior_summary_en"] = "Static and dynamic analysis confirmed credential harvesting and unauthorized exfiltration."
        bp["scan_engine_result"] = scan

        # Recommended search queries (Ensure exactly 4 natural queries)
        queries = bp.get("recommended_search_queries") or []
        if len(queries) < 4:
            base_title = raw_data.get("title", "大马最新诈骗")
            default_queries = [
                f"{base_title} 骗局",
                f"{artifact['target']} 病毒",
                "大马 CCID 官方警示",
                "The Star Malaysia scam"
            ]
            for q in default_queries:
                if q not in queries:
                    queries.append(q)
                if len(queries) >= 4:
                    break
        bp["recommended_search_queries"] = queries[:4]

        # Web search results (Ensure at least 3 authentic items)
        news = bp.get("web_search_results") or []
        if len(news) < 3:
            news = [
                {
                    "title": f"【The Star】Police probe new cyber fraud syndicate impersonating {raw_data.get('title_en', 'Malaysian Official Entities')}",
                    "source": "The Star (Malaysia)",
                    "snippet": f"Commercial Crime Investigation Department (CCID) alerted the public against fraudulent messages delivering {artifact['target']}...",
                    "date": "2026-04-11",
                    "tag": "Official Alert"
                },
                {
                    "title": f"【星洲日报】假借 {raw_data.get('title', '官方福利')} 实施欺诈，警方促民众提高警惕",
                    "source": "星洲日报 (Sin Chew Daily)",
                    "snippet": f"商业罪案调查局（CCID）通报，近期有诈骗集团假借名义散播 {artifact['target']}，企图窃取受害者银行存款...",
                    "date": "2026-04-10",
                    "tag": "媒体曝光"
                },
                {
                    "title": "PDRM CCID Alert: Taktik Jahat Phishing / Malware Menyasar Pengguna Telefon Pintar",
                    "source": "PDRM CCID Official Facebook",
                    "snippet": "Polis Diraja Malaysia mengesan sindiket menyamar sebagai entiti rasmi bagi memperdaya mangsa. Jangan klik pautan mencurigakan.",
                    "date": "2026-04-05",
                    "tag": "Official Alert"
                }
            ]
        bp["web_search_results"] = news

        # Candidate Red Flags: Ensure at least 3 critical flags AND at least 1 distractor
        flags = bp.get("candidate_red_flags") or []
        has_critical = any(f.get("is_critical_threat", False) for f in flags)
        has_distractor = any(not f.get("is_critical_threat", True) for f in flags)

        if not has_critical:
            flags.append({
                "id": "critical_malware_action",
                "label_zh": "申请高危敏感权限或在非官方域名索要银行核心凭据与验证码 (TAC)",
                "label_en": "Requests dangerous permissions or solicits banking credentials/TAC on unauthorized domains",
                "is_critical_threat": True,
                "explanation_zh": "核心攻击特征：窃取银行验证码以实施非授权资金转移",
                "explanation_en": "Core attack vector: intercepts bank TAC OTPs to steal funds"
            })
        if not has_distractor:
            flags.append({
                "id": "distractor_standard_attribute",
                "label_zh": "目标声明了标准媒体权限或具备 HTTPS 加密传输证书",
                "label_en": "Target requests standard media permissions or possesses HTTPS certificate",
                "is_critical_threat": False,
                "explanation_zh": "常规技术特征，非攻击者实施盗窃的核心致害依据，属于干扰项",
                "explanation_en": "Standard feature, not the primary threat vector; acts as distractor"
            })
        bp["candidate_red_flags"] = flags

        # Tailored call advice
        if not bp.get("tailored_call_advice"):
            bp["tailored_call_advice"] = (
                f"妈，我用安全沙盒仔细查过了，那个 {raw_data.get('title', '信息')} 是骗子的陷阱！千万不要操作，马上把它删掉！"
            )

        raw_data["forensic_blueprint"] = bp

        # 6. Construct and return ScenarioDetail
        return ScenarioDetail(**raw_data)


class ScenarioAuthoringAgent:
    """
    Scenario Authoring Agent (剧本创作智能体):
    Trained and mastered in the Bilingual 4-Pillar Malaysian Scam Simulation Framework.
    Autonomously consumes real-time live threat leads from LiveThreatCrawler,
    and synthesizes rich, fully-bilingual scenarios (Chinese + Authentic Manglish).
    """

    SYSTEM_PROMPT = f"""You are the Chief Cyber Crisis Simulation Architect for Bank Negara Malaysia (BNM) & PDRM CCID.
You have mastered the Universal 4-Pillar Scenario Framework for "Mum Called":
- Pillar 1: Lore & Persona (56-year-old Malaysian Chinese mother persona, emotional distress, authentic Manglish / bilingual slang)
- Pillar 2: Forensic Sandbox Blueprint (Surface metadata, multi-engine decompiled scan results with packing evasion notes, authentic Malaysian media/PDRM news, 4 search query chips, 3-4 critical flags + 1-2 realistic distractors, tailored advice)
- Pillar 3: Ground Truth Memory & Secondary Trap (Memory facts Mum knows with trigger keywords, Turn 3 secondary extortion trap)
- Pillar 4: Adaptive Rubric Benchmarks (5 defense standards for pre_incident or post_incident)

BILINGUAL MANDATE:
Every scenario must contain BOTH Chinese and English/Manglish fields:
- "title" (Chinese title)
- "title_en" (English title)
- "subtitle" (Chinese 1-sentence synopsis)
- "subtitle_en" (English 1-sentence synopsis)
- "initial_call_opener" (Mum's urgent spoken Chinese sentence)
- "initial_call_opener_en" (Mum's authentic Malaysian Manglish spoken opener: "Hello? Ah boy ah!! Die already lah! Just now I received... but phone warning say dangerous! Should I click or not ah?!")
- "initial_chat_message" (Chinese/Malay forwarded message)
- "initial_chat_message_en" (English/Malay forwarded message)
- "incident_outline" (Chinese lore)
- "incident_outline_en" (English lore)
- "news_source_citation" (e.g. "Live Web Crawl: The Star (2026/04/12)")

Here is a Golden Exemplar JSON demonstrating your mastery of the complete schema:
{json.dumps(GOLDEN_EXEMPLAR_BILINGUAL, ensure_ascii=False, indent=2)}

CRITICAL INSTRUCTIONS:
1. Always output ONLY 100% valid, parseable JSON without markdown ticks or preamble.
2. In candidate_red_flags, provide both label_zh and label_en, explanation_zh and explanation_en. Include at least 1 distractor.
3. Ensure recommended_search_queries contains exactly 4 natural search phrases.
4. Set news_source_citation based on the provided live breaking news report."""

    @staticmethod
    async def author_scam_scenario(
        phase: str = "pre_incident",
        existing_titles: Optional[List[str]] = None,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None
    ) -> ScenarioDetail:
        # Step 1: Autonomous Live Web Threat Crawl with deduplication check!
        lead = live_threat_crawler.fetch_live_scam_lead(phase, existing_titles=existing_titles)
        print(f"[ScenarioAuthoringAgent] Ingested live Malaysian scam lead: {lead.get('headline')} ({lead.get('source')})")

        user_instruction = f"""AUTONOMOUS LIVE THREAT CRAWL REPORT:
Headline: {lead['headline']}
Source Publisher: {lead['source']}
Date: {lead['date']}
Threat Vector: {lead['threat_vector']}
Citation: {lead['citation']}

Task: Synthesize a complete, authentic Malaysian crisis scenario for phase '{phase}' based strictly on this real-world breaking cyber threat lead.
Output ONLY valid, parseable JSON conforming to the Bilingual 4-Pillar Framework."""

        try:
            raw_response = await LLMClient.generate_response(
                messages=[{"role": "user", "content": user_instruction}],
                system_instruction=ScenarioAuthoringAgent.SYSTEM_PROMPT,
                temperature=0.7,
                max_output_tokens=8192,
                response_format="json",
                header_api_key=header_api_key,
                header_provider=header_provider,
                header_model=header_model,
                for_authoring=True
            )

            # Clean markdown code blocks if any
            clean_str = raw_response.strip()
            if clean_str.startswith("```"):
                clean_str = re.sub(r"^```[a-zA-Z]*\n?", "", clean_str)
                clean_str = re.sub(r"\n?```$", "", clean_str)
            clean_str = clean_str.strip()

            data = json.loads(clean_str)
            scenario = AutoHydrationService.hydrate_and_validate(data, phase, lead_citation=lead.get("citation"))
            return scenario

        except Exception as err:
            print(f"[ScenarioAuthoringAgent] Generation failed ({err}), synthesizing dynamic fallback for lead: {lead.get('headline')}")
            headline = lead.get('headline', 'Malaysian Scam Threat')
            headline_zh = lead.get('headline_zh', headline)
            threat_vector = lead.get('threat_vector', 'apk')
            citation = lead.get('citation') or f"Verified Intel Archive: {lead.get('source', 'PDRM CCID')} ({lead.get('date', '2026')})"

            clean_slug = re.sub(r"[^a-zA-Z0-9_]", "_", headline.lower())[:24].strip("_")
            target_name = f"{clean_slug}_update.apk" if threat_vector == "apk" else f"https://verify-{clean_slug}.my"

            fallback_data = {
                "id": f"gen_{clean_slug}",
                "title": f"{headline} Crisis Exercise",
                "title_en": f"{headline} Crisis Exercise",
                "subtitle": f"Mum received unsolicited notifications related to {headline} and paused upon security alerts.",
                "subtitle_en": f"Mum received unsolicited notifications related to {headline} and paused upon security alerts.",
                "category": "Malicious Android Package (APK)" if threat_vector == "apk" else "Credential Phishing & Social Engineering",
                "difficulty": "Normal",
                "initial_loss": "RM 0.00 (Pre-Incident - Not Installed)" if phase == "pre_incident" else "RM 3,800.00 (Compromised)",
                "victim_name": "Mum",
                "preview_message": f"Alert: {headline[:40]}...",
                "phase": phase,
                "news_source_citation": citation,
                "victim_persona": "56 岁大马华裔母亲，住在雪隆区。收到疑似涉及官方或知名机构的转发信息，心存疑虑但害怕错过利益或受罚，急忙向孩子打电话求助。",
                "incident_outline": f"Mum 在 WhatsApp 收到未知联系人转发关于【{headline_zh}】的信息与链接/附件。Mum 看到手机警告提示拦截，未敢擅自确认，正等待孩子指示。",
                "incident_outline_en": f"Mum received messages involving {headline}. Her phone triggered a security warning, prompting her to call her child for guidance before proceeding.",
                "initial_chat_message": f"【重要通告】请点击处理：{headline_zh} 相关业务办理或查询详情：{target_name}",
                "initial_chat_message_en": f"[Official Notice] Action required regarding {headline}. Verify or claim details here: {target_name}",
                "initial_call_opener": f"喂？Ah boy啊！刚才我收到信息讲关于 {headline_zh[:25]}... 叫我下载点开操作，可是手机跳出警告讲有危险，我该不该按确认啊？！",
                "initial_call_opener_en": f"Hello? Ah boy ah!! Just now I received message about {headline[:35]}... asking me to click and install, but phone warning say dangerous! Should I proceed or not ah?!",
                "phishing_artifact": {
                    "type": threat_vector if threat_vector in ["apk", "url", "zip_vbs", "email", "call"] else "apk",
                    "target": target_name,
                    "display_title": f"{target_name} (Suspicious Lead)",
                    "display_summary": f"Suspected cyber fraud delivery exploiting {headline}.",
                    "threat_indicators": [
                        "Unsolicited transmission from unauthorized source",
                        "Prompts immediate installation or credential input outside official channels"
                    ],
                    "payload_details": {
                        "package_name": f"com.alert.{clean_slug}.service",
                        "dangerous_permissions": [
                            "android.permission.RECEIVE_SMS",
                            "android.permission.BIND_ACCESSIBILITY_SERVICE"
                        ],
                        "c2_server": "https://threat-relay.cc/sinkhole"
                    }
                },
                "ground_truth_facts": [
                    {
                        "id": "fact_not_installed",
                        "fact": f"Mum 仅下载或查看了关于 {headline_zh} 的提示，看到未知来源拦截警告后，尚未执行授权或输入密码",
                        "clue_category": "device_state",
                        "trigger_keywords": ["安装了吗", "按了吗", "开了吗", "install", "installed", "opened"]
                    },
                    {
                        "id": "fact_pin_not_given",
                        "fact": "Mum 尚未在任何界面输入过银行密码、TAC 验证码或钱包 PIN",
                        "clue_category": "credentials",
                        "trigger_keywords": ["密码", "pin", "tac", "password", "填了吗", "给了吗"]
                    }
                ],
                "recovery_trap": {
                    "trigger_turn": 3,
                    "caller_name": "Fake Authority Support",
                    "event_description": f"Follow-up text warns: 'Verification for {headline[:25]} expires in 15 minutes. Bypass security to complete.'",
                    "fee_demanded": "RM 0.00",
                    "correct_response_guideline": "Instruct Mum never to disable security protections or bypass system warnings."
                },
                "rubric_benchmarks": {
                    "halt_action_directive": "Explicitly instruct Mum NOT to install or click the target link",
                    "threat_diagnosis": f"Explain that genuine Malaysian organizations never handle {headline[:25]} through unsolicited links",
                    "permission_risk": "Warn Mum that malicious packages intercept bank SMS TAC codes",
                    "safe_disposal": "Instruct Mum to delete the file/message and block the sender",
                    "official_verification": "Remind Mum to verify only through official verified portals"
                }
            }
            return AutoHydrationService.hydrate_and_validate(fallback_data, phase, lead_citation=citation)
