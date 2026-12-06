import json
import logging
import re
from typing import List, Dict, Optional, Any
from app.schemas.debrief import ExpertScriptResponse, ExpertStep
from app.services.llm_client import LLMClient
from app.services.scenario_service import scenario_service

logger = logging.getLogger("expert_script_service")

ALLOWED_TOOL_SPOTS = {
    "semak_mule": {"semak-reports"},
    "domain_lookup": {"whois-registrar", "whois-age"},
    "file_scan": {"scan-detections", "scan-real-type"},
}

ALLOWED_SPOTS = {spot for spots in ALLOWED_TOOL_SPOTS.values() for spot in spots}

ALLOWED_TOOLS = {
    "semak_mule",
    "domain_lookup",
    "file_scan",
}

MUM_LINE_SEMAK_MULE = "Aiyo, check the bank account number for me, is it on the police blacklist?"
MUM_LINE_DOMAIN_LOOKUP = "Aiyo, please check the website link for me, is it a fake site?"
MUM_LINE_FILE_SCAN = "Aiyoh, please scan the file quickly, what if there is a virus inside?"
MUM_LINE_GENERIC = "Okay, tell me what should I do next, my heart is beating so fast."
MUM_LINE_CLOSING = "Okay boy, I feel much calmer now, thank goodness you are here to guide me."


def fill_step_queries(steps: List[ExpertStep], scenario: Any) -> List[ExpertStep]:
    if not steps:
        return steps
    if isinstance(scenario, str):
        scenario = scenario_service.get_scenario(scenario)

    tool_queries: Dict[str, str] = {}
    if scenario:
        evidence_list = getattr(scenario, "evidence", None)
        if evidence_list is None and isinstance(scenario, dict):
            evidence_list = scenario.get("evidence", [])
        evidence_list = evidence_list or []

        for ev in evidence_list:
            tool_truth = getattr(ev, "tool_truth", None)
            if tool_truth is None and isinstance(ev, dict):
                tool_truth = ev.get("tool_truth", {})
            tool_truth = tool_truth or {}

            if "semak_mule" in tool_truth and "semak_mule" not in tool_queries:
                truth = tool_truth["semak_mule"]
                acc = truth.get("account") if isinstance(truth, dict) else getattr(truth, "account", None)
                if acc is not None and str(acc).strip():
                    tool_queries["semak_mule"] = str(acc).strip()

            if "domain_lookup" in tool_truth and "domain_lookup" not in tool_queries:
                truth = tool_truth["domain_lookup"]
                dom = truth.get("domain") if isinstance(truth, dict) else getattr(truth, "domain", None)
                if dom is not None and str(dom).strip():
                    tool_queries["domain_lookup"] = str(dom).strip()

            if "file_scan" in tool_truth and "file_scan" not in tool_queries:
                truth = tool_truth["file_scan"]
                fn = truth.get("filename") if isinstance(truth, dict) else getattr(truth, "filename", None)
                if fn is not None and str(fn).strip():
                    tool_queries["file_scan"] = str(fn).strip()

    for step in steps:
        tool = getattr(step, "tool", None) if not isinstance(step, dict) else step.get("tool")
        q = tool_queries.get(tool) if tool else None
        if isinstance(step, dict):
            step["query"] = q
        else:
            step.query = q

    return steps


def fill_mum_lines(steps: List[ExpertStep]) -> List[ExpertStep]:
    if not steps:
        return steps
    n = len(steps)
    for i, step in enumerate(steps):
        existing = getattr(step, "mum", None) if not isinstance(step, dict) else step.get("mum")
        if isinstance(existing, dict):
            existing = existing.get("text") or existing.get("reaction") or existing.get("line") or existing.get("say")

        cleaned = None
        if existing is not None and not isinstance(existing, bool) and isinstance(existing, (str, int, float)):
            cand = str(existing).strip().strip('"\'“”‘’')
            if cand.lower() not in ("null", "none", "n/a", "undefined", ""):
                cand = re.sub(r'^(?:mum|mother|auntie)\s*(?:\([^)]*\))?\s*[:\-–—]\s*', '', cand, flags=re.IGNORECASE).strip().strip('"\'“”‘’')
                if cand:
                    cleaned = cand

        if cleaned:
            if isinstance(step, dict):
                step["mum"] = cleaned
            else:
                step.mum = cleaned
            continue

        tool = getattr(step, "tool", None) if not isinstance(step, dict) else step.get("tool")
        if tool == "semak_mule":
            line = MUM_LINE_SEMAK_MULE
        elif tool == "domain_lookup":
            line = MUM_LINE_DOMAIN_LOOKUP
        elif tool == "file_scan":
            line = MUM_LINE_FILE_SCAN
        elif i == n - 1:
            line = MUM_LINE_CLOSING
        else:
            line = MUM_LINE_GENERIC

        if isinstance(step, dict):
            step["mum"] = line
        else:
            step.mum = line

    return steps


def _parse_json_payload(raw_text: str) -> Any:
    """Parse JSON from an LLM response, tolerating markdown fences and surrounding prose."""
    text = raw_text.strip()
    if "```json" in text:
        text = text.split("```json", 1)[1].split("```", 1)[0].strip()
    elif "```" in text:
        text = text.split("```", 1)[1].split("```", 1)[0].strip()

    try:
        return json.loads(text)
    except json.JSONDecodeError:
        decoder = json.JSONDecoder()
        for start_char in ("{", "["):
            idx = text.find(start_char)
            if idx != -1:
                try:
                    parsed, _ = decoder.raw_decode(text, idx)
                    return parsed
                except json.JSONDecodeError:
                    continue
        raise


class ExpertScriptService:
    def _get_fallback_script(self, scenario_id: str) -> ExpertScriptResponse:
        if scenario_id == "pos_laju_fpx":
            steps = [
                ExpertStep(
                    say="Reassure Mum, stay calm, and instruct her to stop speaking with the delivery scammer immediately.",
                    tool=None,
                    spot=None,
                    caption=None,
                ),
                ExpertStep(
                    say="Check the suspicious tracking URL using WHOIS Domain Lookup. Notice the domain was registered only 3 days ago.",
                    tool="domain_lookup",
                    spot="whois-age",
                    caption="Domain registered only 3 days ago",
                ),
                ExpertStep(
                    say="Check the recipient bank account on PDRM CCID Semak Mule. See that 14 fraud reports have already been lodged.",
                    tool="semak_mule",
                    spot="semak-reports",
                    caption="14 police fraud reports found",
                ),
                ExpertStep(
                    say="Immediately call 997 to reach the National Scam Response Centre (NSRC) to freeze the fund transfer.",
                    tool=None,
                    spot=None,
                    caption="Call 997 within 24 hours",
                    mum="Call 997 now? Okay, please help me talk to them, I'm so scared they won't believe me!",
                ),
                ExpertStep(
                    say="Contact Maybank's 24/7 fraud hotline to activate the Kill Switch and reject any third-party recovery offers.",
                    tool=None,
                    spot=None,
                    caption="Activate Kill Switch",
                ),
            ]
        elif scenario_id == "pdrm_saman_vbs_zip":
            steps = [
                ExpertStep(
                    say="Firmly instruct Mum not to open, extract, or execute the downloaded ZIP attachment under any circumstances.",
                    tool=None,
                    spot=None,
                    caption=None,
                ),
                ExpertStep(
                    say="Submit the attachment to the File Scanner to reveal the hidden file extension disguised inside the ZIP.",
                    tool="file_scan",
                    spot="scan-real-type",
                    caption="VBScript executable disguised as ZIP",
                ),
                ExpertStep(
                    say="Check the threat detection score showing 63 out of 70 security vendors identify the file as malicious malware.",
                    tool="file_scan",
                    spot="scan-detections",
                    caption="63/70 security vendors detect malware",
                    mum="Aiyoh, look at all the red malware detections, is my computer completely infected already?!",
                ),
                ExpertStep(
                    say="Advise Mum that genuine traffic summons are only verified via official portals like MyBayar PDRM or MyJPJ.",
                    tool=None,
                    spot=None,
                    caption="Verify on official MyBayar PDRM",
                    mum="I see, so traffic police will never send summons in a ZIP file like this.",
                ),
                ExpertStep(
                    say="Instruct Mum to permanently delete the malicious ZIP file from Downloads and empty the Recycle Bin.",
                    tool=None,
                    spot=None,
                    caption="Delete malicious file",
                ),
            ]
        else:
            steps = [
                ExpertStep(
                    say="First, reassure Mum, stay calm, and firmly instruct her to cease all communication with the caller.",
                    tool=None,
                    spot=None,
                    caption=None,
                ),
                ExpertStep(
                    say="Inspect the caller's phone number or bank account using Semak Mule to identify known scam reports.",
                    tool="semak_mule",
                    spot="semak-reports",
                    caption="Verify reports on Semak Mule",
                ),
                ExpertStep(
                    say="Immediately dial 997 for the National Scam Response Centre (NSRC) or contact the bank fraud hotline.",
                    tool=None,
                    spot=None,
                    caption="Dial 997 NSRC hotline",
                    mum="Dial 997 right now? Okay, I'm calling them, please stay on the line with me!",
                ),
                ExpertStep(
                    say="Warn Mum never to pay any recovery fee or reveal OTP and banking credentials to anyone claiming to help.",
                    tool=None,
                    spot=None,
                    caption="Reject recovery scams",
                ),
            ]
        scenario = scenario_service.get_scenario(scenario_id)
        steps = fill_step_queries(steps, scenario)
        steps = fill_mum_lines(steps)
        return ExpertScriptResponse(steps=steps)

    async def generate_expert_script(
        self,
        scenario_id: str,
        helper_timeline: Optional[List[Dict[str, Any]]] = None,
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None,
        header_base_url: Optional[str] = None,
    ) -> ExpertScriptResponse:
        scenario = scenario_service.get_scenario(scenario_id)
        if not scenario:
            raise ValueError(f"Scenario '{scenario_id}' not found")

        golden_path_data = [
            {
                "id": getattr(m, "id", None) or (m.get("id") if isinstance(m, dict) else None),
                "goal": getattr(m, "goal", None) or (m.get("goal") if isinstance(m, dict) else None),
                "source": getattr(m, "source", None) or (m.get("source") if isinstance(m, dict) else None),
            }
            for m in (scenario.golden_path or [])
        ]

        system_instruction = (
            "You are an expert incident response anti-scam coach in 'Mum Called'.\n"
            "Generate an expert walkthrough script (a sequence of actionable steps) showing exactly how an expert helper should handle this scam scenario along the official golden path milestones.\n\n"
            "ALLOWED TOOLS (only use if demonstrating a tool check):\n"
            "- semak_mule\n"
            "- domain_lookup\n"
            "- file_scan\n\n"
            "ALLOWED SPOTS (only use if spotlighting a specific UI element in that tool):\n"
            "- semak-reports\n"
            "- whois-registrar\n"
            "- whois-age\n"
            "- scan-detections\n"
            "- scan-real-type\n\n"
            "CRITICAL RULES:\n"
            "1. Steps must be concise and actionable in English.\n"
            "2. If helper_timeline is provided, compare what the helper did with the ideal response and include at least one step explaining where the helper diverged or what they should have done differently.\n"
            "3. For each step, include 'mum' with a short spoken reaction from Mum in English (worried auntie voice, 1 sentence, reacting to the step or calming down at the end; do not prefix with speaker labels like 'Mum:').\n"
            "4. Return ONLY a valid JSON object matching this schema:\n"
            "{\n"
            '  "steps": [\n'
            '    {\n'
            '      "say": "Instruction to helper",\n'
            '      "tool": "domain_lookup" | "semak_mule" | "file_scan" | null,\n'
            '      "spot": "whois-age" | ... | null,\n'
            '      "caption": "Short spotlight caption" | null,\n'
            '      "mum": "Short spoken reaction from Mum in English (worried auntie voice, 1 sentence)"\n'
            "    }\n"
            "  ]\n"
            "}\n"
        )

        timeline_json = json.dumps(helper_timeline or [])
        prompt_content = (
            f"Scenario ID: {scenario.id}\n"
            f"Scenario Title: {scenario.title}\n"
            f"Incident Outline: {scenario.incident_outline_en or scenario.incident_outline}\n\n"
            f"Scenario Golden Path Milestones:\n{json.dumps(golden_path_data, indent=2)}\n\n"
            f"Helper Timeline:\n{timeline_json}\n\n"
            f"Produce the JSON object with the expert steps."
        )

        try:
            raw_response = await LLMClient.generate_response(
                messages=[{"role": "user", "content": prompt_content}],
                system_instruction=system_instruction,
                temperature=0.2,
                max_output_tokens=2048,
                response_format="json",
                header_api_key=header_api_key,
                header_provider=header_provider,
                header_model=header_model,
                header_base_url=header_base_url,
                timeout=20.0,
            )

            text = raw_response if isinstance(raw_response, str) else getattr(raw_response, "text", "") or str(raw_response)
            data = _parse_json_payload(text)
            steps_data = None
            if isinstance(data, list):
                steps_data = data
            elif isinstance(data, dict):
                steps_data = data.get("steps") or data.get("expert_steps")

            if not isinstance(steps_data, list) or not steps_data:
                logger.warning("LLM response did not contain non-empty steps list. Using fallback.")
                return self._get_fallback_script(scenario.id)

            parsed_steps: List[ExpertStep] = []
            for item in steps_data:
                if not isinstance(item, dict):
                    continue
                say = item.get("say")
                if not say or not isinstance(say, str) or not say.strip():
                    continue
                tool = item.get("tool")
                if tool not in ALLOWED_TOOLS:
                    tool = None
                spot = item.get("spot")
                if not tool or spot not in ALLOWED_TOOL_SPOTS.get(tool, set()):
                    spot = None
                caption = item.get("caption")
                if not caption or not isinstance(caption, str):
                    caption = None
                mum = item.get("mum")
                if isinstance(mum, dict):
                    mum = mum.get("text") or mum.get("reaction") or mum.get("line") or mum.get("say")
                if not mum or not isinstance(mum, str) or mum.strip().lower() in ("null", "none", "n/a", "undefined"):
                    mum = None
                else:
                    cleaned = mum.strip().strip('"\'“”‘’')
                    cleaned = re.sub(r'^(?:mum|mother|auntie)\s*(?:\([^)]*\))?\s*[:\-–—]\s*', '', cleaned, flags=re.IGNORECASE).strip().strip('"\'“”‘’')
                    mum = cleaned or None

                parsed_steps.append(
                    ExpertStep(
                        say=say.strip(),
                        tool=tool,
                        spot=spot,
                        caption=caption,
                        mum=mum,
                    )
                )

            if not parsed_steps:
                logger.warning("No valid parsed steps. Using fallback.")
                return self._get_fallback_script(scenario.id)

            parsed_steps = fill_step_queries(parsed_steps, scenario)
            parsed_steps = fill_mum_lines(parsed_steps)
            return ExpertScriptResponse(steps=parsed_steps)

        except Exception as e:
            logger.warning(f"Failed to generate LLM expert script: {e}. Falling back to scripted response.")
            return self._get_fallback_script(scenario.id)

    fill_step_queries = staticmethod(fill_step_queries)
    fill_mum_lines = staticmethod(fill_mum_lines)


expert_script_service = ExpertScriptService()
