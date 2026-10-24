import os
import json
import random
from typing import List, Optional, Dict
from app.schemas.scenario import ScenarioSummary, ScenarioDetail

SCENARIOS_DIR = os.path.join(os.path.dirname(__file__), "..", "data", "scenarios")
GENERATED_DIR = os.path.join(SCENARIOS_DIR, "generated")

MVP_SCENARIO_IDS = ["pos_laju_fpx", "pdrm_saman_vbs_zip"]

class ScenarioService:
    MVP_SCENARIO_IDS = MVP_SCENARIO_IDS

    def __init__(self):
        self._scenarios: Dict[str, ScenarioDetail] = {}
        self._load_all_scenarios()

    def _load_from_folder(self, folder_path: str):
        if not os.path.exists(folder_path):
            return

        for filename in sorted(os.listdir(folder_path)):
            if filename.endswith(".json"):
                filepath = os.path.join(folder_path, filename)
                try:
                    with open(filepath, "r", encoding="utf-8") as f:
                        data = json.load(f)
                        scenario = ScenarioDetail(**data)
                        self._scenarios[scenario.id] = scenario
                except Exception as e:
                    print(f"Error loading scenario {filename} from {folder_path}: {e}")

    def _load_all_scenarios(self):
        self._scenarios.clear()
        # 1. Load built-in scenarios
        self._load_from_folder(SCENARIOS_DIR)
        # 2. Load dynamically generated permanent scenarios
        self._load_from_folder(GENERATED_DIR)

    def register_scenario(self, scenario: ScenarioDetail):
        """Registers or updates a scenario in the runtime service dictionary."""
        self._scenarios[scenario.id] = scenario

    def list_scenarios(self, phase: Optional[str] = None, include_hidden: bool = False) -> List[ScenarioSummary]:
        results = []
        for s in self._scenarios.values():
            if not include_hidden and s.id not in self.MVP_SCENARIO_IDS:
                continue
            if phase and s.phase != phase:
                continue
            results.append(
                ScenarioSummary(
                    id=s.id,
                    title=s.title,
                    subtitle=s.subtitle,
                    category=s.category,
                    difficulty=s.difficulty,
                    initial_loss=s.initial_loss,
                    victim_name=s.victim_name,
                    preview_message=s.preview_message,
                    phase=s.phase,
                    title_en=s.title_en,
                    subtitle_en=s.subtitle_en,
                    news_source_citation=s.news_source_citation,
                    is_benign=getattr(s, "is_benign", False)
                )
            )
        return results

    def get_scenario(self, scenario_id: str) -> Optional[ScenarioDetail]:
        return self._scenarios.get(scenario_id)

    def get_random_scenario(self, phase: Optional[str] = None) -> Optional[ScenarioDetail]:
        candidates = list(self._scenarios.values())
        if phase:
            candidates = [s for s in candidates if s.phase == phase]
        if not candidates:
            return None
        return random.choice(candidates)

    def get_all_existing_titles(self) -> List[str]:
        """Returns all registered titles and citations to check for deduplication."""
        titles = []
        for s in self._scenarios.values():
            if s.title:
                titles.append(s.title.lower().strip())
            if s.title_en:
                titles.append(s.title_en.lower().strip())
            if s.news_source_citation:
                titles.append(s.news_source_citation.lower().strip())
        return titles

    def find_existing_scenario_by_lead(self, headline: str, citation: Optional[str] = None) -> Optional[ScenarioDetail]:
        """
        Deduplication check: checks if a breaking scam lead or headline has already
        been authored or registered in the scenario registry.
        """
        import re
        if not headline:
            return None
            
        clean_headline = re.sub(r"[^\w\s]", "", headline).lower().strip()
        headline_words = [w for w in clean_headline.split() if len(w) > 3 and w not in ["malaysia", "scam", "scammers", "police", "pdrm", "bank", "trojan", "virus", "dupe"]]
        
        for s in self._scenarios.values():
            # 1. Exact citation match or partial citation match
            s_citation = (s.news_source_citation or "").strip().lower()
            if citation and s_citation:
                clean_cit = citation.strip().lower()
                if clean_cit == s_citation or clean_cit in s_citation or s_citation in clean_cit:
                    return s

            # 2. Direct substring match
            s_title_clean = re.sub(r"[^\w\s]", "", s.title).lower()
            s_title_en_clean = re.sub(r"[^\w\s]", "", s.title_en or "").lower()
            if clean_headline and (clean_headline in s_title_clean or clean_headline in s_title_en_clean):
                return s
            if s_title_clean and s_title_clean in clean_headline:
                return s
            if s_title_en_clean and s_title_en_clean in clean_headline:
                return s

            # 3. Two-word phrase (bigram) matching
            raw_words = clean_headline.split()
            for i in range(len(raw_words) - 1):
                phrase = f"{raw_words[i]} {raw_words[i+1]}"
                if len(phrase) >= 8 and (phrase in s_title_clean or phrase in s_title_en_clean):
                    return s

            # 4. Significant keyword overlap match (>= 2 significant words)
            if headline_words:
                matches = sum(1 for w in headline_words if w in s_title_clean or w in s_title_en_clean or w in s_citation)
                if matches >= 2:
                    return s
        return None

    def reload_scenarios(self):
        """Forces a reload of all scenarios from disk."""
        self._load_all_scenarios()

scenario_service = ScenarioService()
