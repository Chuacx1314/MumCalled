import os
import json
import time
from typing import Optional
from app.schemas.scenario import ScenarioDetail
from app.agents.authoring_agent import ScenarioAuthoringAgent
from app.services.scenario_service import scenario_service

GENERATED_SCENARIOS_DIR = os.path.join(
    os.path.dirname(__file__), "..", "data", "scenarios", "generated"
)

# In-memory cooldown tracking (5 seconds between generation requests)
_LAST_GENERATED_TIME: float = 0.0
COOLDOWN_SECONDS: float = 5.0

class ScamGeneratorService:
    """
    Autonomous Scam Generator Service:
    Delegates scenario authoring to ScenarioAuthoringAgent (which has mastered
    the 4-Pillar Scenario Framework) and persists the resulting scenario on disk.
    """

    @staticmethod
    def get_cooldown_remaining() -> int:
        global _LAST_GENERATED_TIME
        elapsed = time.time() - _LAST_GENERATED_TIME
        if elapsed < COOLDOWN_SECONDS:
            return int(COOLDOWN_SECONDS - elapsed) + 1
        return 0

    @staticmethod
    async def generate_scam_scenario(
        phase: str = "pre_incident",
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None
    ) -> ScenarioDetail:
        global _LAST_GENERATED_TIME
        cooldown_left = ScamGeneratorService.get_cooldown_remaining()
        if cooldown_left > 0:
            raise ValueError(f"Generation cooldown active. Please wait {cooldown_left}s before requesting a new scam outline.")

        os.makedirs(GENERATED_SCENARIOS_DIR, exist_ok=True)

        # 1. Collect all registered titles and citations for deduplication
        existing_titles = scenario_service.get_all_existing_titles()

        # 2. Author scenario with deduplication awareness
        scenario = await ScenarioAuthoringAgent.author_scam_scenario(
            phase=phase,
            existing_titles=existing_titles,
            header_api_key=header_api_key,
            header_provider=header_provider,
            header_model=header_model
        )

        # 3. Check if the authored scenario matches an already existing scenario in the library
        existing = scenario_service.find_existing_scenario_by_lead(scenario.title, scenario.news_source_citation)
        if existing and existing.id != scenario.id:
            print(f"[ScamGeneratorService] Matched existing scenario {existing.id} ('{existing.title}'). Returning existing scenario.")
            existing.is_existing = True
            _LAST_GENERATED_TIME = time.time()
            return existing

        # 4. Save fresh scenario permanently to disk storage
        scenario.is_existing = False
        file_path = os.path.join(GENERATED_SCENARIOS_DIR, f"{scenario.id}.json")
        with open(file_path, "w", encoding="utf-8") as f:
            f.write(scenario.model_dump_json(indent=2))

        _LAST_GENERATED_TIME = time.time()

        # 5. Reload scenarios into ScenarioService registry
        scenario_service.register_scenario(scenario)

        return scenario

scam_generator_service = ScamGeneratorService()
