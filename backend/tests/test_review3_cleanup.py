# Ticket 32 (call-realism). Written by the orchestrator; builders must not edit this file.
import re
from pathlib import Path
from fastapi.testclient import TestClient
from app.main import app
from app.services.call_service import call_service

client = TestClient(app)


def test_header_override_mapping_written_once():
    src = Path(__file__).resolve().parents[1].joinpath("app/api/calls.py").read_text(encoding="utf-8")
    assert len(re.findall(r"x_gemini_key or x_openai_key", src)) <= 1


def test_lock_dropped_when_call_ends(fake_llm):
    cid = client.post("/api/calls/start", json={"scenario_id": "pos_laju_fpx"}).json()["call_id"]
    client.post(f"/api/calls/{cid}/pressure", json={"t_ms": 0})
    assert cid in call_service._locks
    r = client.post(
        f"/api/calls/{cid}/events",
        json={"type": "call_ended", "actor": "helper", "payload": {"reason": "hangup"}, "t_ms": 1000},
    )
    assert r.status_code == 200
    assert cid not in call_service._locks
