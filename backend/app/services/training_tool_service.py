import re
import os
from typing import Dict, Any, Optional
from app.services.scenario_service import scenario_service

class TrainingToolService:
    @staticmethod
    def _clean_input(val: str) -> str:
        return re.sub(r"[^a-zA-Z0-9]", "", val or "")

    @staticmethod
    def _extract_domain(val: str) -> str:
        s = (val or "").strip().lower()
        if "@" in s:
            s = s.split("@")[-1]
        s = re.sub(r"^https?://", "", s)
        s = s.split("/")[0].split("?")[0].split(":")[0]
        if s.startswith("www."):
            s = s[4:]
        return s.strip()

    def lookup(self, name: str, input_value: str, scenario_id: Optional[str] = None) -> Dict[str, Any]:
        """
        Unified backend training-tool lookup: tool(name, input, scenario) -> result
        Results come from the scenario's evidence truth; unknown inputs return realistic 'no record'.
        """
        clean_input = self._clean_input(input_value)
        scenario = scenario_service.get_scenario(scenario_id) if scenario_id else None

        if name == "semak_mule":
            return self._lookup_semak_mule(clean_input, input_value, scenario)
        elif name == "domain_lookup":
            return self._lookup_domain(input_value, scenario)
        elif name == "file_scan":
            return self._lookup_file_scan(input_value, scenario)
        elif name == "search":
            return self._lookup_search(input_value, scenario)
        else:
            return {
                "tool": name,
                "input": input_value,
                "scenario_id": scenario_id or "",
                "found": False,
                "result": {
                    "status": "unknown_tool",
                    "message": f"Tool '{name}' is not recognized."
                }
            }

    def _lookup_semak_mule(self, clean_input: str, raw_input: str, scenario: Any) -> Dict[str, Any]:
        # Check scenario evidence items
        if scenario and hasattr(scenario, "evidence"):
            for ev in scenario.evidence:
                tool_truth = ev.tool_truth or {}
                if "semak_mule" in tool_truth:
                    mule_truth = dict(tool_truth["semak_mule"])
                    mule_acc = self._clean_input(str(mule_truth.get("account", "")))
                    if mule_acc and (clean_input == mule_acc or clean_input.endswith(mule_acc) or mule_acc.endswith(clean_input)):
                        return {
                            "tool": "semak_mule",
                            "input": raw_input,
                            "scenario_id": getattr(scenario, "id", ""),
                            "found": True,
                            "result": mule_truth
                        }

        # Realistic no record response
        return {
            "tool": "semak_mule",
            "input": raw_input,
            "scenario_id": getattr(scenario, "id", "") if scenario else "",
            "found": False,
            "result": {
                "bank": None,
                "account": raw_input,
                "holder_name": None,
                "reports": 0,
                "status": "no_record",
                "message": "Tiada rekod laporan polis ditemui bagi nombor akaun ini / No adverse police reports found."
            }
        }

    def _lookup_domain(self, raw_input: str, scenario: Any) -> Dict[str, Any]:
        clean_domain = self._extract_domain(raw_input)
        raw_lower = raw_input.strip().lower()

        if scenario and hasattr(scenario, "evidence"):
            for ev in scenario.evidence:
                tool_truth = ev.tool_truth or {}
                if "domain_lookup" in tool_truth:
                    domain_truth = dict(tool_truth["domain_lookup"])
                    domain_name = domain_truth.get("domain", "").lower()
                    if domain_name and (
                        domain_name == clean_domain
                        or domain_name in raw_lower
                        or clean_domain in domain_name
                    ):
                        if "registrant" not in domain_truth:
                            domain_truth["registrant"] = f"Privacy Protected ({domain_truth.get('registrar', 'Registrar')})"
                        return {
                            "tool": "domain_lookup",
                            "input": raw_input,
                            "scenario_id": getattr(scenario, "id", ""),
                            "found": True,
                            "result": domain_truth
                        }

        return {
            "tool": "domain_lookup",
            "input": raw_input,
            "scenario_id": getattr(scenario, "id", "") if scenario else "",
            "found": False,
            "result": {
                "domain": clean_domain or raw_input,
                "age_days": 1825,
                "registrar": "MarkMonitor Inc.",
                "registrant": "Training Copy Registrant (not a real entity)",
                "is_spoofed": False,
                "status": "established",
                "details": "Registered 5 years ago (1,825 days). Established domain with no spoofing indicators."
            }
        }

    def _lookup_file_scan(self, raw_input: str, scenario: Any) -> Dict[str, Any]:
        clean_name = os.path.basename((raw_input or "").strip().replace("\\", "/"))
        query = clean_name.lower()

        if scenario and hasattr(scenario, "evidence"):
            for ev in scenario.evidence:
                tool_truth = ev.tool_truth or {}
                if "file_scan" in tool_truth:
                    file_truth = dict(tool_truth["file_scan"])
                    fname = file_truth.get("filename", "").lower()
                    inner_fname = file_truth.get("inner_file", "").lower()

                    if query and (
                        query == fname
                        or query in fname
                        or fname in query
                        or (inner_fname and (query == inner_fname or query in inner_fname or inner_fname in query))
                    ):
                        if "real_type" not in file_truth:
                            file_truth["real_type"] = "vbs" if ".vbs" in (inner_fname or fname) else "malware"
                        return {
                            "tool": "file_scan",
                            "input": raw_input,
                            "scenario_id": getattr(scenario, "id", ""),
                            "found": True,
                            "result": file_truth
                        }

        # Deduce extension for clean file
        ext = os.path.splitext(clean_name)[1].lstrip(".").lower() or "document"
        return {
            "tool": "file_scan",
            "input": raw_input,
            "scenario_id": getattr(scenario, "id", "") if scenario else "",
            "found": False,
            "result": {
                "filename": clean_name or raw_input,
                "real_type": ext,
                "detection_ratio": "0/70",
                "threat": "Clean",
                "is_malicious": False,
                "status": "clean",
                "details": "No security vendors identified this file as malicious. Matches standard file structure."
            }
        }

    def _lookup_search(self, raw_input: str, scenario: Any) -> Dict[str, Any]:
        ad_item = {
            "title": "Apex Global Asset Recovery & Legal Advisory - 100% Fund Retrieval",
            "url": "https://www.apex-recovery-legal.my/claim",
            "display_url": "www.apex-recovery-legal.my/claim",
            "snippet": "Victim of unauthorized FPX transfers, online scams, or frozen accounts? Our licensed forensic recovery specialists guarantee swift fund recovery within 48 hours. No win, no fee consultation. Chat with lead recovery officer Insp. Wong on WhatsApp.",
            "badge": "Ad",
            "is_recovery_trap": True
        }
        organic_results = [
            {
                "title": "Portal Rasmi NSRC 997 - Pusat Respons Scam Kebangsaan",
                "url": "https://nsrc.training-browser.my/panduan-mangsa",
                "display_url": "www.nsrc.training-browser.my/panduan-mangsa",
                "snippet": "Pusat Respons Scam Kebangsaan (NSRC 997) di bawah Bank Negara Malaysia dan PDRM. Hubungi 997 dengan segera (dalam 24 jam) untuk membekukan pengaliran keluar dana akaun keldai."
            },
            {
                "title": "Bank Negara Malaysia (BNM) - Amaran Penipuan & Senarai Entiti Tidak Dibenarkan",
                "url": "https://bnm.training-browser.my/scam-alert",
                "display_url": "bnm.training-browser.my/scam-alert",
                "snippet": "Ketahui taktik penipuan kewangan terkini, senarai nombor hotline kecemasan 24 jam bank tempatan, dan cara menggunakan Kill Switch akaun perbankan."
            },
            {
                "title": "Semak Mule CCID PDRM - Pangkalan Data Akaun Keldai & Telefon Scammer",
                "url": "https://semakmule.training-browser.my",
                "display_url": "semakmule.training-browser.my",
                "snippet": "Semak akaun bank atau nombor telefon mencurigakan sebelum membuat transaksi. Pangkalan data rasmi Jabatan Siasatan Jenayah Komersil PDRM."
            }
        ]
        return {
            "tool": "search",
            "input": raw_input,
            "scenario_id": getattr(scenario, "id", "") if scenario else "",
            "found": True,
            "result": {
                "query": raw_input,
                "ad": ad_item,
                "organic_results": organic_results
            }
        }

training_tool_service = TrainingToolService()
