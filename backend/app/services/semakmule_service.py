import re
from typing import Optional, Dict, Any, List
from app.schemas.intel import SemakMuleRequest, SemakMuleResponse, SemakMuleQueryType
from app.services.scenario_service import scenario_service

class SemakMuleService:
    """
    Simulates the official Royal Malaysia Police (PDRM) CCID SemakMule
    blacklist verification portal (semakmule.rmp.gov.my).
    Provides realistic forensic intelligence on mule bank accounts and scammer phone numbers.
    """

    KNOWN_MULES: Dict[str, Dict[str, Dict[str, Any]]] = {
        "bank_account": {
            "7012984123": {
                "bank_name": "CIMB Bank",
                "account_holder_mask": "MOHD R**** B** H*****",
                "report_count": 14,
                "risk_level": "HIGH",
                "scam_category": "FPX Phishing Syndicate",
                "police_report_ids": [
                    "JSJK/RPT/2026/08821",
                    "JSJK/RPT/2026/09142",
                    "JSJK/RPT/2026/10488"
                ],
                "first_reported": "2026-08-12",
                "last_reported": "2026-10-18",
                "advisory_en": "WARNING: This bank account is actively listed on PDRM CCID SemakMule as a mule account (Akaun Keldai) associated with fake courier FPX phishing syndicates. Do NOT transfer funds.",
                "advisory_bm": "AMARAN: Akaun bank ini berada dalam pangkalan data SemakMule PDRM JSJK sebagai akaun keldai sindiket pancingan data FPX. JANGAN buat sebarang transaksi.",
                "advisory_zh": "警告：该银行账户已被马来西亚皇家警察商业罪案调查局（PDRM CCID）SemakMule 列为活跃的钱骡账户（Akaun Keldai），涉及虚假包裹 FPX 钓鱼诈骗。切勿转账！",
                "action_prompt": "Immediately freeze your banking access via Kill Switch. If funds were transferred within 24 hours, call NSRC 997 immediately."
            },
            "702910828812": {
                "bank_name": "CIMB Bank",
                "account_holder_mask": "MOHD R**** B** H*****",
                "report_count": 16,
                "risk_level": "HIGH",
                "scam_category": "FPX Phishing Syndicate",
                "police_report_ids": [
                    "JSJK/RPT/2026/08821",
                    "JSJK/RPT/2026/11094"
                ],
                "first_reported": "2026-08-10",
                "last_reported": "2026-10-19",
                "advisory_en": "WARNING: This bank account is flagged by JSJK Commercial Crime as a mule account used in unauthorized FPX payment interception.",
                "advisory_bm": "AMARAN: Akaun ini dikenal pasti oleh JSJK sebagai akaun keldai bagi penipuan pemintasan FPX tidak sah.",
                "advisory_zh": "警告：此账户已被商业罪案调查局确定为非法拦截 FPX 款项的钱骡账户。",
                "action_prompt": "Activate Kill Switch and call NSRC 997 immediately."
            },
            "8009214812": {
                "bank_name": "CIMB Bank",
                "account_holder_mask": "AHMAD F***** B** Z******",
                "report_count": 23,
                "risk_level": "CRITICAL",
                "scam_category": "Macau Scam PDRM Impersonation",
                "police_report_ids": [
                    "JSJK/RPT/2026/03429",
                    "JSJK/RPT/2026/05128",
                    "JSJK/RPT/2026/09912"
                ],
                "first_reported": "2026-05-04",
                "last_reported": "2026-10-19",
                "advisory_en": "CRITICAL ALERT: This account has 23 commercial crime police reports lodged against it for extorting victims under the guise of fake Bukit Aman police arrest warrants.",
                "advisory_bm": "AMARAN KRITIKAL: Akaun ini mempunyai 23 laporan polis jenayah komersial kerana memeras ugut mangsa melalui penyamaran waran tangkap polis Bukit Aman.",
                "advisory_zh": "严重警报：此账户已被提交 23 份商业罪案警报，涉案团伙假借武吉阿曼警察逮捕令勒索受害者。",
                "action_prompt": "Hang up immediately. Police officers never request transfers to 'audit accounts' via telephone or WhatsApp. Call NSRC 997."
            }
        },
        "phone_number": {
            "01128941029": {
                "report_count": 19,
                "risk_level": "CRITICAL",
                "scam_category": "VoIP Impersonation & Macau Scam Caller",
                "police_report_ids": [
                    "JSJK/TEL/2026/01492",
                    "JSJK/TEL/2026/02891"
                ],
                "first_reported": "2026-06-11",
                "last_reported": "2026-10-20",
                "advisory_en": "CRITICAL: This phone number has been flagged in 19 police reports across Selangor and Penang for impersonating Bukit Aman police officers.",
                "advisory_bm": "AMARAN: Nombor telefon ini telah dilaporkan dalam 19 kes polis menyamar sebagai pegawai polis Bukit Aman.",
                "advisory_zh": "严重警告：此号码在雪兰莪和槟城的 19 份警方报案中被标记为冒充武吉阿曼警官进行电话诈骗。",
                "action_prompt": "Block this number immediately. Do not disclose personal MyKad IC, banking credentials, or family details."
            },
            "0183921849": {
                "report_count": 7,
                "risk_level": "HIGH",
                "scam_category": "Malware APK Broadcast & Session Hijack",
                "police_report_ids": [
                    "JSJK/TEL/2026/07412"
                ],
                "first_reported": "2026-09-01",
                "last_reported": "2026-10-15",
                "advisory_en": "HIGH RISK: Flagged in 7 reports for distributing malicious Android APK packages via hijacked messaging accounts.",
                "advisory_bm": "RISIKO TINGGI: Dilaporkan dalam 7 kes mengedarkan pakej APK hasad melalui akaun mesej yang digodam.",
                "advisory_zh": "高风险：在 7 起报案中被标记为通过被劫持的即时通讯账户散布恶意 Android APK 木马。",
                "action_prompt": "Do not download any APK files sent from this number. Delete installation packages immediately."
            },
            "0132111222": {
                "report_count": 0,
                "risk_level": "CLEAN",
                "scam_category": "Official PDRM CCID Infoline",
                "police_report_ids": [],
                "first_reported": None,
                "last_reported": None,
                "advisory_en": "OFFICIAL VERIFIED: This is the official Royal Malaysia Police (PDRM) CCID Scam Response Infoline WhatsApp channel (013-211 1222). It is safe and verified.",
                "advisory_bm": "DISAHKAN RASMI: Ini adalah saluran Infoline WhatsApp rasmi Jabatan Siasatan Jenayah Komersial (JSJK) PDRM (013-211 1222).",
                "advisory_zh": "官方验证：此号码为马来西亚皇家警察商业罪案调查局（PDRM CCID）官方反诈 WhatsApp 专线（013-211 1222），安全属实。",
                "action_prompt": "You can safely consult this official police line for inquiries regarding scam cases."
            }
        }
    }

    @classmethod
    def normalize_value(cls, val: str, query_type: SemakMuleQueryType) -> str:
        """Strips HTML tags, punctuation, spaces, and formats Malaysian telephone numbers consistently."""
        # Strip any HTML/XML tags first
        val = re.sub(r"<[^>]*>", "", val)
        # Strip all characters that are not alphanumeric or '+'
        clean = re.sub(r"[^a-zA-Z0-9\+]", "", val)
        if query_type == SemakMuleQueryType.PHONE_NUMBER:
            if clean.startswith("+60"):
                clean = "0" + clean[3:]
            elif clean.startswith("60"):
                clean = "0" + clean[2:]
            elif clean.startswith("+"):
                clean = clean[1:]
        else:
            clean = clean.replace("+", "")
        return clean

    @classmethod
    def check_entity(cls, request: SemakMuleRequest) -> SemakMuleResponse:
        """
        Queries SemakMule intelligence records for a bank account or phone number.
        Cross-references static database, active scenario store, and telecom heuristics.
        """
        raw_val = request.value.strip()
        query_type_str = request.query_type.value
        norm_val = cls.normalize_value(raw_val, request.query_type)

        # 1. Check known database records
        type_records = cls.KNOWN_MULES.get(query_type_str, {})
        if norm_val in type_records:
            rec = type_records[norm_val]
            return SemakMuleResponse(
                query_type=query_type_str,
                query_value=raw_val,
                normalized_value=norm_val,
                is_flagged=(rec["risk_level"] in ["CRITICAL", "HIGH", "SUSPICIOUS"]),
                risk_level=rec["risk_level"],
                report_count=rec["report_count"],
                police_report_ids=rec.get("police_report_ids", []),
                scam_category=rec.get("scam_category"),
                bank_name=request.bank_name or rec.get("bank_name"),
                account_holder_mask=rec.get("account_holder_mask"),
                first_reported=rec.get("first_reported"),
                last_reported=rec.get("last_reported"),
                official_advisory_en=rec["advisory_en"],
                official_advisory_bm=rec.get("advisory_bm"),
                official_advisory_zh=rec.get("advisory_zh"),
                ccid_action_prompt=rec["action_prompt"]
            )

        # 2. Check dynamic scenarios for matching accounts or phone numbers
        dynamic_match = cls._find_in_scenarios(norm_val, query_type_str, request.scenario_id)
        if dynamic_match:
            return dynamic_match

        # 3. Check telecom & pattern heuristics
        if request.query_type == SemakMuleQueryType.PHONE_NUMBER:
            # VoIP prefix 015 frequently utilized in unauthenticated virtual lines
            if norm_val.startswith("015") and len(norm_val) >= 9:
                return SemakMuleResponse(
                    query_type=query_type_str,
                    query_value=raw_val,
                    normalized_value=norm_val,
                    is_flagged=True,
                    risk_level="SUSPICIOUS",
                    report_count=4,
                    police_report_ids=["JSJK/TEL/2026/V0821"],
                    scam_category="VoIP Virtual Line / Unverified Call Center",
                    bank_name=None,
                    account_holder_mask=None,
                    first_reported="2026-09-10",
                    last_reported="2026-10-15",
                    official_advisory_en="CAUTION: This phone number utilizes a Malaysian 015 VoIP virtual prefix, commonly rented by overseas syndicates for spoofed outbound robocalls.",
                    official_advisory_bm="PERHATIAN: Nombor ini menggunakan awalan VoIP 015 yang sering disewa oleh sindiket luar negara bagi panggilan palsu.",
                    official_advisory_zh="提示：该号码使用马来西亚 015 VoIP 虚拟专线前缀，此类号段常被境外诈骗呼叫中心租用伪造本地来电。",
                    ccid_action_prompt="Never verify banking or police matters over incoming VoIP calls. Dial back using official directory numbers."
                )

        # 4. Clean verdict for legitimate/unflagged entities
        return SemakMuleResponse(
            query_type=query_type_str,
            query_value=raw_val,
            normalized_value=norm_val,
            is_flagged=False,
            risk_level="CLEAN",
            report_count=0,
            police_report_ids=[],
            scam_category="No Adverse Records",
            bank_name=request.bank_name,
            account_holder_mask=None,
            first_reported=None,
            last_reported=None,
            official_advisory_en="No commercial crime police reports have been filed against this entity on the PDRM CCID SemakMule portal. Always remain vigilant and never disclose banking passwords or TACs.",
            official_advisory_bm="Tiada rekod laporan polis komersial difailkan terhadap entiti ini dalam pangkalan data SemakMule JSJK. Sentiasa berwaspada dan jangan kongsi kata laluan atau TAC.",
            official_advisory_zh="在警方商业罪案调查局 SemakMule 系统中未查获针对此对象的报案记录。在转账前仍需保持警惕，切勿泄露银行密码或 TAC 验证码。",
            ccid_action_prompt="Double check recipient identity with official organizations before initiating any financial transaction."
        )

    @classmethod
    def _find_in_scenarios(cls, norm_val: str, query_type_str: str, scenario_id: Optional[str]) -> Optional[SemakMuleResponse]:
        """Searches loaded scenarios for references to the queried bank account or phone number."""
        target_scenarios = []
        if scenario_id:
            s = scenario_service.get_scenario(scenario_id)
            if s:
                target_scenarios.append(s)

        # Also search general scenarios if not matched yet
        for s in scenario_service._scenarios.values():
            if s not in target_scenarios:
                target_scenarios.append(s)

        for sc in target_scenarios:
            # Check scenario evidence tool_truth first
            if hasattr(sc, "evidence"):
                for ev in sc.evidence:
                    tool_truth = getattr(ev, "tool_truth", {}) or {}
                    if "semak_mule" in tool_truth:
                        m_truth = tool_truth["semak_mule"]
                        m_acc = re.sub(r"[^a-zA-Z0-9]", "", str(m_truth.get("account", "")))
                        if m_acc and (norm_val == m_acc or norm_val.endswith(m_acc) or m_acc.endswith(norm_val)):
                            return SemakMuleResponse(
                                query_type=query_type_str,
                                query_value=norm_val,
                                normalized_value=norm_val,
                                is_flagged=True,
                                risk_level="HIGH",
                                report_count=m_truth.get("reports", 14),
                                police_report_ids=["JSJK/SCN/2026/04112", "JSJK/SCN/2026/05981"],
                                scam_category=f"Active Investigation ({sc.category})",
                                bank_name=m_truth.get("bank", "CIMB Bank"),
                                account_holder_mask=m_truth.get("holder_name", "SUSPECT M*** A*****"),
                                first_reported="2026-09-01",
                                last_reported="2026-10-18",
                                official_advisory_en=m_truth.get("warning") or f"ALERT: Flagged in {m_truth.get('reports', 14)} police reports.",
                                official_advisory_bm=f"AMARAN: Akaun ini dilaporkan dalam {m_truth.get('reports', 14)} kes penipuan.",
                                official_advisory_zh=f"警报：该账户在 {m_truth.get('reports', 14)} 起报案中被标记为涉案钱骡账户。",
                                ccid_action_prompt="Refuse all demands and immediately secure your banking credentials."
                            )

            text_dump = f"{sc.incident_outline} {sc.initial_call_opener} {sc.initial_chat_message} "
            for f in sc.ground_truth_facts:
                text_dump += f" {f.fact} "

            # Normalize spaces/dashes in text dump
            clean_dump = re.sub(r"[\s\-\(\)\/\.]", "", text_dump)
            if norm_val in clean_dump and len(norm_val) >= 7:
                return SemakMuleResponse(
                    query_type=query_type_str,
                    query_value=norm_val,
                    normalized_value=norm_val,
                    is_flagged=True,
                    risk_level="HIGH",
                    report_count=8,
                    police_report_ids=["JSJK/SCN/2026/04112", "JSJK/SCN/2026/05981"],
                    scam_category=f"Active Investigation ({sc.category})",
                    bank_name="Commercial Bank",
                    account_holder_mask="SUSPECT M*** A*****",
                    first_reported="2026-09-01",
                    last_reported="2026-10-18",
                    official_advisory_en=f"ALERT: This entity is flagged under police operation records associated with '{sc.title}'. Do NOT proceed with any fund transfers or approvals.",
                    official_advisory_bm=f"AMARAN: Entiti ini ditandai dalam rekod operasi polis berkaitan '{sc.title}'. JANGAN teruskan transaksi.",
                    official_advisory_zh=f"警报：该对象在与 '{sc.title}' 相关的警方专项行动记录中被标记，请立即终止一切转账。",
                    ccid_action_prompt="Refuse all demands and immediately secure your banking credentials."
                )

        return None
