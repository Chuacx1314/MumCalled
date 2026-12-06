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
        s = s.split("/")[0].split("?")[0].split("#")[0].split(":")[0]
        s = s.strip(" .,)];>'\"(<")
        if s.startswith("www."):
            s = s[4:]
        return s.strip()

    @staticmethod
    def _candidate_scenarios(scenario: Any) -> list:
        if scenario is not None:
            return [scenario]
        return list(getattr(scenario_service, "_scenarios", {}).values())

    @staticmethod
    def _domain_matches(clean_domain: str, raw_lower: str, domain_name: str) -> bool:
        if not domain_name:
            return False
        if clean_domain and (
            domain_name == clean_domain
            or clean_domain.endswith("." + domain_name)
            or (len(clean_domain) >= 4 and "." in clean_domain and clean_domain in domain_name)
        ):
            return True
        if domain_name in raw_lower:
            return True
        return False

    @classmethod
    def _extract_pressure_domains(cls, scenario: Any) -> list:
        """Extracts suspicious domains referenced in a non-benign scenario's pressure events."""
        if not scenario or getattr(scenario, "is_benign", False):
            return []
        domains = []
        url_or_email_re = re.compile(
            r"(?:https?://|[a-z0-9._%+-]+@)([a-z0-9.-]+\.[a-z]{2,})",
            re.IGNORECASE,
        )
        for pev in getattr(scenario, "pressure_events", []) or []:
            for field in (
                getattr(pev, "sender", ""),
                getattr(pev, "brief", ""),
                getattr(pev, "fallback_text", ""),
            ):
                for m in url_or_email_re.finditer(field or ""):
                    d = cls._extract_domain(m.group(1))
                    if d and d not in domains:
                        domains.append(d)
        return domains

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

    @staticmethod
    def _normalize_id(val: str) -> str:
        clean = re.sub(r"[^a-zA-Z0-9]", "", val or "")
        # Normalize Malaysian phone prefix (+60 / 60 vs leading 0) for matching
        if clean.startswith("60") and len(clean) >= 10:
            return clean[2:].lstrip("0")
        if clean.startswith("0") and len(clean) >= 9:
            return clean.lstrip("0")
        return clean

    def _lookup_semak_mule(self, clean_input: str, raw_input: str, scenario: Any) -> Dict[str, Any]:
        # Check scenario evidence items (or all scenarios when scenario_id is omitted)
        norm_input = self._normalize_id(raw_input)
        if clean_input and len(clean_input) >= 4:
            for sc in self._candidate_scenarios(scenario):
                if not hasattr(sc, "evidence"):
                    continue
                for ev in sc.evidence:
                    tool_truth = ev.tool_truth or {}
                    if "semak_mule" in tool_truth:
                        mule_truth = dict(tool_truth["semak_mule"])
                        mule_raw = str(mule_truth.get("account", ""))
                        mule_acc = self._clean_input(mule_raw)
                        mule_norm = self._normalize_id(mule_raw)
                        if mule_acc and (
                            clean_input == mule_acc
                            or (norm_input and norm_input == mule_norm)
                            or clean_input.endswith(mule_acc)
                            or mule_acc.endswith(clean_input)
                        ):
                            return {
                                "tool": "semak_mule",
                                "input": raw_input,
                                "scenario_id": getattr(sc, "id", ""),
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
                "message": "No record in this training copy. This does not mean the account is safe."
            }
        }

    def _lookup_domain(self, raw_input: str, scenario: Any) -> Dict[str, Any]:
        clean_domain = self._extract_domain(raw_input)
        raw_lower = (raw_input or "").strip().lower()

        candidates = self._candidate_scenarios(scenario)
        for sc in candidates:
            if hasattr(sc, "evidence"):
                for ev in sc.evidence:
                    tool_truth = ev.tool_truth or {}
                    if "domain_lookup" in tool_truth:
                        domain_truth = dict(tool_truth["domain_lookup"])
                        domain_name = domain_truth.get("domain", "").lower()
                        if self._domain_matches(clean_domain, raw_lower, domain_name):
                            if "registrant" not in domain_truth:
                                domain_truth["registrant"] = f"Privacy Protected ({domain_truth.get('registrar', 'Registrar')})"
                            return {
                                "tool": "domain_lookup",
                                "input": raw_input,
                                "scenario_id": getattr(sc, "id", ""),
                                "found": True,
                                "result": domain_truth
                            }

        # Defensive fallback: cover any email/URL domain embedded directly in a scam scenario's pressure events
        for sc in candidates:
            for p_domain in self._extract_pressure_domains(sc):
                if self._domain_matches(clean_domain, raw_lower, p_domain):
                    return {
                        "tool": "domain_lookup",
                        "input": raw_input,
                        "scenario_id": getattr(sc, "id", ""),
                        "found": True,
                        "result": {
                            "domain": p_domain,
                            "age_days": 2,
                            "registrar": "NameCheap",
                            "registrant": "Privacy Protection Service Inc. / Redacted for Privacy",
                            "is_spoofed": True,
                            "details": "Registered 2 days ago; unverified domain linked to follow-up pressure message."
                        }
                    }

        return {
            "tool": "domain_lookup",
            "input": raw_input,
            "scenario_id": getattr(scenario, "id", "") if scenario else "",
            "found": False,
            "result": {
                "domain": clean_domain or raw_input,
                "age_days": None,
                "registrar": None,
                "registrant": None,
                "is_spoofed": False,
                "status": "no_record",
                "details": "No record in this training copy. This does not mean the site is safe."
            }
        }

    def _lookup_file_scan(self, raw_input: str, scenario: Any) -> Dict[str, Any]:
        clean_name = os.path.basename((raw_input or "").strip().replace("\\", "/"))
        query = clean_name.lower()

        if query:
            for sc in self._candidate_scenarios(scenario):
                if not hasattr(sc, "evidence"):
                    continue
                for ev in sc.evidence:
                    tool_truth = ev.tool_truth or {}
                    if "file_scan" in tool_truth:
                        file_truth = dict(tool_truth["file_scan"])
                        fname = file_truth.get("filename", "").lower()
                        inner_fname = file_truth.get("inner_file", "").lower()

                        if (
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
                                "scenario_id": getattr(sc, "id", ""),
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
                "detection_ratio": "No record",
                "threat": "No record",
                "is_malicious": False,
                "status": "no_record",
                "details": "No record in this training copy. This does not mean the file is safe."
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
                "title": "Official NSRC 997 Portal - National Scam Response Centre",
                "url": "https://nsrc.gov.my/panduan-mangsa",
                "display_url": "www.nsrc.gov.my/panduan-mangsa",
                "snippet": "National Scam Response Centre (NSRC 997) under Bank Negara Malaysia and PDRM. Call 997 immediately (within 24 hours) to freeze outflow of funds from mule accounts."
            },
            {
                "title": "Bank Negara Malaysia (BNM) - Scam Alert & List of Unauthorised Entities",
                "url": "https://www.bnm.gov.my/scam-alert",
                "display_url": "www.bnm.gov.my/scam-alert",
                "snippet": "Learn the latest financial scam tactics, the 24-hour emergency hotline numbers of local banks, and how to use the bank account Kill Switch."
            },
            {
                "title": "Semak Mule (training copy)",
                "url": "https://semakmule.rmp.gov.my",
                "display_url": "semakmule.rmp.gov.my",
                "snippet": "Check a suspicious bank account or phone number before making any transaction. Account and phone lookup (training copy)."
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
