import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, AsyncMock
from app.main import app
from app.services.security import rate_limiter
from app.schemas.chat import ChatTurnResponse

client = TestClient(app)

@pytest.fixture(autouse=True)
def clean_rate_limiter():
    rate_limiter.reset_for_testing()
    yield
    rate_limiter.reset_for_testing()

def test_health_check_always_accessible_without_token():
    """
    Critical for UptimeRobot:
    GET /health MUST always return 200 OK without requiring X-App-Security-Token,
    even when APP_ACCESS_TOKEN is strictly configured on the server.
    """
    with patch("app.config.Settings.APP_ACCESS_TOKEN", new="super_secret_token_2026"):
        resp = client.get("/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "healthy"
        assert data.get("has_app_token") is True

def test_token_open_mode_when_unset():
    """
    When APP_ACCESS_TOKEN is unset (empty string or None),
    endpoints must remain accessible without 403 for local development.
    """
    with patch("app.config.Settings.APP_ACCESS_TOKEN", new=None):
        resp = client.get("/api/scenarios")
        assert resp.status_code == 200

def test_token_blocked_when_missing():
    """
    When APP_ACCESS_TOKEN is configured, calling protected AI endpoints
    without X-App-Security-Token MUST immediately return 403 Forbidden.
    """
    with patch("app.config.Settings.APP_ACCESS_TOKEN", new="guard_token_997"):
        resp = client.post("/api/chat/turn", json={
            "scenario_id": "pos_laju_fpx",
            "user_message": "Hello Mum",
            "conversation_history": [],
            "disclosed_fact_ids": [],
            "turn_count": 1,
            "call_mode": False
        })
        assert resp.status_code == 403
        assert "Invalid or missing security token" in resp.json()["detail"]

def test_token_blocked_when_wrong():
    """
    When X-App-Security-Token does not match the configured secret,
    the request MUST be rejected with 403 Forbidden.
    """
    with patch("app.config.Settings.APP_ACCESS_TOKEN", new="guard_token_997"):
        resp = client.post(
            "/api/chat/turn",
            headers={"X-App-Security-Token": "attacker_wrong_token"},
            json={
                "scenario_id": "pos_laju_fpx",
                "user_message": "Hello Mum",
                "conversation_history": [],
                "disclosed_fact_ids": [],
                "turn_count": 1,
                "call_mode": False
            }
        )
        assert resp.status_code == 403
        assert "Invalid or missing security token" in resp.json()["detail"]

def test_token_accepted_via_header_or_query_param():
    """
    When correct token is provided via header or ?token= param,
    security verification passes (does not return 403).
    """
    mock_response = ChatTurnResponse(
        reply="Hello son!",
        emotional_state="PANIC_HIGH",
        emotional_label="Panic",
        panic_index=80,
        status_capsule="Anxious",
        new_disclosed_fact_ids=[],
        recovery_trap_active=False,
        suggest_hangup=False,
        detected_intents=[]
    )
    with patch("app.config.Settings.APP_ACCESS_TOKEN", new="guard_token_997"), \
         patch("app.agents.victim_agent.VictimAgent.process_turn", new=AsyncMock(return_value=mock_response)):
        # Header authentication
        resp_header = client.post(
            "/api/chat/turn",
            headers={"X-App-Security-Token": "guard_token_997"},
            json={
                "scenario_id": "pos_laju_fpx",
                "user_message": "Hello Mum",
                "conversation_history": [],
                "disclosed_fact_ids": [],
                "turn_count": 1,
                "call_mode": False
            }
        )
        assert resp_header.status_code == 200

        # Query param authentication
        resp_query = client.post(
            "/api/chat/turn?token=guard_token_997",
            json={
                "scenario_id": "pos_laju_fpx",
                "user_message": "Hello Mum",
                "conversation_history": [],
                "disclosed_fact_ids": [],
                "turn_count": 1,
                "call_mode": False
            }
        )
        assert resp_query.status_code == 200

def test_rate_limiter_blocks_rapid_bursts():
    """
    When requests from the same client IP exceed the per-minute limit (default: 15),
    the limiter MUST raise 429 Too Many Requests to prevent Gemini quota exhaustion.
    """
    mock_response = ChatTurnResponse(
        reply="Mock reply",
        emotional_state="PANIC_HIGH",
        emotional_label="Panic",
        panic_index=80,
        status_capsule="Anxious",
        new_disclosed_fact_ids=[],
        recovery_trap_active=False,
        suggest_hangup=False,
        detected_intents=[]
    )
    with patch("app.config.Settings.APP_ACCESS_TOKEN", new="guard_token_997"), \
         patch("app.config.Settings.RATE_LIMIT_AI_PER_MINUTE", new=5), \
         patch("app.agents.victim_agent.VictimAgent.process_turn", new=AsyncMock(return_value=mock_response)):

        headers = {"X-App-Security-Token": "guard_token_997"}
        payload = {
            "scenario_id": "pos_laju_fpx",
            "user_message": "Quick turn",
            "conversation_history": [],
            "disclosed_fact_ids": [],
            "turn_count": 1,
            "call_mode": False
        }

        # 5 rapid turns pass the rate limiter (status code is 200)
        for _ in range(5):
            resp = client.post("/api/chat/turn", headers=headers, json=payload)
            assert resp.status_code == 200

        # 6th burst turn MUST be blocked with 429
        burst_resp = client.post("/api/chat/turn", headers=headers, json=payload)
        assert burst_resp.status_code == 429
        assert "Rate limit exceeded" in burst_resp.json()["detail"]


def test_cors_preflight_allows_private_network_and_security_header():
    resp = client.options(
        "/api/chat/turn",
        headers={
            "Origin": "https://mumcalled.chuachenxi7.workers.dev",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,x-app-security-token",
            "Access-Control-Request-Private-Network": "true",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-private-network") == "true"


