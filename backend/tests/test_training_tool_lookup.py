import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_lookup_scenario_mule_account_returns_reports():
    """
    Seam 1: Looking up the scenario's mule account returns its reports from the scenario's evidence truth.
    """
    response = client.post("/api/tools/lookup", json={
        "name": "semak_mule",
        "input": "7012984123",
        "scenario": "pos_laju_fpx"
    })
    assert response.status_code == 200
    data = response.json()
    assert data["found"] is True
    assert data["tool"] == "semak_mule"
    result = data["result"]
    assert result["reports"] == 14
    assert result["account"] == "7012984123"
    assert "Mohd Ridzuan" in result.get("holder_name", "") or "Mohd Ridzuan" in str(result)

def test_lookup_unknown_account_returns_no_record():
    """
    Seam 1: Unknown account returns realistic 'no record'.
    """
    response = client.post("/api/tools/lookup", json={
        "name": "semak_mule",
        "input": "9998887776",
        "scenario": "pos_laju_fpx"
    })
    assert response.status_code == 200
    data = response.json()
    assert data["found"] is False
    assert data["tool"] == "semak_mule"
    result = data["result"]
    assert result["reports"] == 0
    assert result["status"] == "no_record"
    assert "tiada rekod" in result["message"].lower() or "no adverse" in result["message"].lower()

def test_lookup_formatted_account_with_spaces_or_dashes():
    """
    Seam 1: Input with spaces or dashes normalizes correctly against evidence truth.
    """
    response = client.post("/api/tools/lookup", json={
        "name": "semak_mule",
        "input": "7012-984-123",
        "scenario": "pos_laju_fpx"
    })
    assert response.status_code == 200
    data = response.json()
    assert data["found"] is True
    assert data["result"]["reports"] == 14

def test_lookup_alternative_field_names_and_get():
    """
    Seam 1: Accepts tool_name / scenario_id and works via GET query parameters.
    """
    # POST with tool_name and scenario_id
    res_post = client.post("/api/tools/lookup", json={
        "tool_name": "semak_mule",
        "input": "7012984123",
        "scenario_id": "pos_laju_fpx"
    })
    assert res_post.status_code == 200
    assert res_post.json()["found"] is True

    # GET with query params
    res_get = client.get("/api/tools/lookup?name=semak_mule&input=7012984123&scenario=pos_laju_fpx")
    assert res_get.status_code == 200
    assert res_get.json()["found"] is True
