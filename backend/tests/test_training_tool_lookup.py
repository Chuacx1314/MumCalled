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
    assert "no record in this training copy" in result["message"].lower()
    assert "clean" not in result["message"].lower()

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

def test_lookup_scenario_domain_returns_age_and_registrant():
    """
    Seam 1: Domain lookup shows the scenario link's age, registrar, and registrant.
    """
    # 1. Lookup via direct domain
    response = client.post("/api/tools/lookup", json={
        "name": "domain_lookup",
        "input": "poslaju-tracking-my.com",
        "scenario": "pos_laju_fpx"
    })
    assert response.status_code == 200
    data = response.json()
    assert data["found"] is True
    assert data["tool"] == "domain_lookup"
    result = data["result"]
    assert result["age_days"] == 2
    assert result["registrar"] == "NameCheap"
    assert "registrant" in result and len(result["registrant"]) > 0
    assert result["is_spoofed"] is True

    # 2. Lookup via full URL link
    url_response = client.post("/api/tools/lookup", json={
        "name": "domain_lookup",
        "input": "https://poslaju-tracking-my.com/pay?track=MY883921092",
        "scenario": "pos_laju_fpx"
    })
    assert url_response.status_code == 200
    url_data = url_response.json()
    assert url_data["found"] is True
    assert url_data["result"]["age_days"] == 2
    assert url_data["result"]["registrar"] == "NameCheap"
    assert "registrant" in url_data["result"]

    # 3. Lookup in second scenario (PDRM summons email sender)
    pdrm_res = client.post("/api/tools/lookup", json={
        "name": "domain_lookup",
        "input": "notis@pdrm-saman-gov.my",
        "scenario": "pdrm_saman_vbs_zip"
    })
    assert pdrm_res.status_code == 200
    pdrm_data = pdrm_res.json()
    assert pdrm_data["found"] is True
    assert pdrm_data["result"]["age_days"] == 5
    assert pdrm_data["result"]["registrar"] == "PublicDomainRegistry"
    assert "registrant" in pdrm_data["result"]
    assert pdrm_data["result"]["is_spoofed"] is True

def test_lookup_unknown_domain_returns_no_record():
    """
    Seam 1: Unknown domain returns a neutral 'no record' with no safe verdict or registration facts.
    """
    response = client.post("/api/tools/lookup", json={
        "name": "domain_lookup",
        "input": "https://www.pos.com.my/tracking",
        "scenario": "pos_laju_fpx"
    })
    assert response.status_code == 200
    data = response.json()
    assert data["found"] is False
    assert data["tool"] == "domain_lookup"
    result = data["result"]
    assert result["status"] == "no_record"
    assert result["age_days"] is None
    assert result["registrar"] is None
    assert result["registrant"] is None
    assert result["is_spoofed"] is False
    assert "does not mean the site is safe" in result["details"]
    for banned in ("verified", "legitimate", "1825", "markmonitor"):
        assert banned not in str(result).lower()

def test_lookup_scenario_file_returns_real_type():
    """
    Seam 1: File scanner shows the scenario file's real type (e.g. disguised vbs inside zip).
    """
    # 1. Query by outer zip archive name
    res = client.post("/api/tools/lookup", json={
        "name": "file_scan",
        "input": "Saman_PDRM_WXX8839.zip",
        "scenario": "pdrm_saman_vbs_zip"
    })
    assert res.status_code == 200
    data = res.json()
    assert data["found"] is True
    assert data["tool"] == "file_scan"
    result = data["result"]
    assert result["filename"] == "Saman_PDRM_WXX8839.zip"
    assert result["real_type"] == "vbs"
    assert result["inner_file"] == "Saman_PDRM_Bukti.pdf.vbs"
    assert result["detection_ratio"] == "63/70"
    assert result["is_malicious"] is True
    assert "trojan" in result["threat"].lower() or "vbs" in result["threat"].lower()

    # 2. Query by inner extracted filename
    res_inner = client.post("/api/tools/lookup", json={
        "name": "file_scan",
        "input": "Saman_PDRM_Bukti.pdf.vbs",
        "scenario": "pdrm_saman_vbs_zip"
    })
    assert res_inner.status_code == 200
    assert res_inner.json()["found"] is True
    assert res_inner.json()["result"]["real_type"] == "vbs"

def test_lookup_unknown_file_returns_no_record():
    """
    Seam 1: Unknown or benign file returns a neutral 'no record' result, never a clean/0-of-70 verdict.
    """
    res = client.post("/api/tools/lookup", json={
        "name": "file_scan",
        "input": "saman_demo_test.zip",
        "scenario": "pdrm_saman_vbs_zip"
    })
    assert res.status_code == 200
    data = res.json()
    assert data["found"] is False
    assert data["tool"] == "file_scan"
    result = data["result"]
    assert result["status"] == "no_record"
    assert result["detection_ratio"] == "No record"
    assert result["is_malicious"] is False
    assert result["threat"] == "No record"
    assert "does not mean the file is safe" in result["details"]
    assert "real_type" in result
    for banned in ("0/70", "clean", "no security vendors", "no threats"):
        assert banned not in str(result).lower()


