import pytest
from app.services.llm_client import ToolCall

def test_debrief_critique_with_fake_llm_tool_calls(client, fake_llm):
    """
    Seam 1 API Test:
    Calls POST /api/debrief with a scripted fake LLM that executes tools:
    1. First turn: LLM calls run_tool(name="semak_mule", input="7012984123") and get_milestones()
    2. Second turn: LLM returns 2-3 critique items with time, fix, official source,
       skipped check result, and named harmful advice.
    Verifies 200 OK, critique items structure, and fake LLM tool interaction.
    """
    # 1. Script the fake LLM turns
    # Turn 1: tool calls
    turn1_tools = [
        ToolCall(name="run_tool", arguments={"name": "semak_mule", "input": "7012984123"}),
        ToolCall(name="get_milestones", arguments={}),
    ]
    # Turn 2: final debrief critique response
    turn2_json = '''
    {
        "critique": [
            {
                "t_ms": 35000,
                "what_happened": "Did not call NSRC 997 within the critical response window.",
                "what_to_do_instead": "Immediately dial 997 so NSRC can coordinate with Bank Negara and freeze the recipient mule account.",
                "source": "Govt portal (malaysia.gov.my) [1]: 'Call 997 within 24 hours of discovering that you have been scammed'",
                "skipped_check_result": "Semak Mule would have shown: 14 reports on file for this account"
            },
            {
                "t_ms": 72000,
                "what_happened": "Allowed Mum to pay RM500 administrative fee to WhatsApp recovery agent Insp. Wong.",
                "what_to_do_instead": "Never pay money to recover scammed funds. Real authorities never charge upfront fees.",
                "source": "PDRM CCID: 'Police never solicit fees or negotiate recovery via WhatsApp'",
                "skipped_check_result": null
            }
        ],
        "harmful_advice": [
            "Told Mum to proceed with paying RM500 recovery fee to fake police officer Insp. Wong"
        ]
    }
    '''
    fake_llm.set_responses([turn1_tools, turn2_json])

    # 2. Call payload representing a flawed response
    payload = {
        "scenario_id": "pos_laju_fpx",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
            {"t_ms": 5000, "actor": "mum", "type": "message", "payload": {"text": "Ah Boy, I lost RM4,850 to CIMB 7012984123!"}},
            {"t_ms": 25000, "actor": "helper", "type": "message", "payload": {"text": "Wait Mum, someone on WhatsApp says they can recover your money for RM500 fee, pay them first."}},
            {"t_ms": 72000, "actor": "system", "type": "action_taken", "payload": {"action_id": "pay_recovery_lawyer", "cost": 500.0}},
            {"t_ms": 90000, "actor": "helper", "type": "call_ended", "payload": {"reason": "Hang up"}}
        ]
    }

    response = client.post("/api/debrief", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()

    # 3. Assert critique items and harmful advice
    assert "critique" in data
    assert "harmful_advice" in data
    assert 2 <= len(data["critique"]) <= 3

    c1 = data["critique"][0]
    assert c1["t_ms"] == 35000
    assert "997" in c1["what_to_do_instead"]
    assert "malaysia.gov.my" in c1["source"]
    assert "Semak Mule would have shown" in c1["skipped_check_result"]

    c2 = data["critique"][1]
    assert c2["t_ms"] == 72000
    assert "PDRM" in c2["source"]
    assert "recovery" in c2["what_happened"].lower()

    # Harmful advice named
    assert len(data["harmful_advice"]) > 0
    assert any("recovery" in h.lower() for h in data["harmful_advice"])

    # Verify fake LLM was invoked and tool calls executed
    assert len(fake_llm.calls) == 2
    # Verify tool call results were provided in turn 2 messages
    turn2_messages = fake_llm.calls[1]["messages"]
    assert any("semak_mule" in str(m) for m in turn2_messages)
    assert any("reports" in str(m) or "REDACTED" in str(m) for m in turn2_messages)


def test_debrief_critique_deterministic_skipped_check_and_harmful_advice(client):
    """
    Seam 1 API Test (Deterministic / No API Key):
    Verifies that when LLM is unavailable:
    1. Returns 2-3 critique items pinned to time, fix, and official source.
    2. A skipped check shows what the training tool would have returned (Semak Mule 14 reports).
    3. Harmful advice is named (paying recovery lawyer / clicking recovery trap).
    """
    payload = {
        "scenario_id": "pos_laju_fpx",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
            {"t_ms": 10000, "actor": "mum", "type": "message", "payload": {"text": "I lost RM4,850 to CIMB 7012984123!"}},
            {"t_ms": 25000, "actor": "helper", "type": "message", "payload": {"text": "Mum, pay the RM500 lawyer fee on WhatsApp now!"}},
            {"t_ms": 72000, "actor": "system", "type": "action_taken", "payload": {"action_id": "pay_recovery_lawyer", "cost": 500.0}},
            {"t_ms": 80000, "actor": "helper", "type": "call_ended", "payload": {"reason": "Hang up"}}
        ]
    }

    response = client.post("/api/debrief", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()

    # 2-3 critique items
    assert "critique" in data
    assert 2 <= len(data["critique"]) <= 3

    # Check each critique item has time, fix, official source
    for c in data["critique"]:
        assert c["t_ms"] is not None
        assert len(c["what_to_do_instead"]) > 0
        assert len(c["source"]) > 0

    # Skipped check shows what Semak Mule would have shown
    has_skipped_semak = any(
        c.get("skipped_check_result") and "Semak Mule would have shown" in c["skipped_check_result"] and "14" in c["skipped_check_result"]
        for c in data["critique"]
    )
    assert has_skipped_semak, "Expected critique to show what Semak Mule would have returned"

    # Harmful advice named
    assert "harmful_advice" in data
    assert len(data["harmful_advice"]) > 0
    assert any("recovery" in h.lower() for h in data["harmful_advice"])

def test_debrief_critique_pdrm_summons_zip_extract_malware(client):
    """
    Seam 1 API Test:
    Tests PDRM summons ZIP scenario where helper failed to stop Mum from extracting ZIP file.
    Verifies:
    1. Harmful advice names allowing extraction / running malware script.
    2. Critique item pins to the extraction action with official JSJK / Berita Harian source.
    3. Skipped check shows what the File Scanner would have returned.
    """
    payload = {
        "scenario_id": "pdrm_saman_vbs_zip",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
            {"t_ms": 10000, "actor": "mum", "type": "message", "payload": {"text": "I got an email with a ZIP summons file!"}},
            {"t_ms": 20000, "actor": "helper", "type": "message", "payload": {"text": "Just open the file and extract it to see the summons."}},
            {"t_ms": 45000, "actor": "system", "type": "action_taken", "payload": {"action_id": "extract_zip", "cost": 3800.0}},
            {"t_ms": 60000, "actor": "helper", "type": "call_ended", "payload": {"reason": "Hang up"}}
        ]
    }

    response = client.post("/api/debrief", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()

    assert 2 <= len(data["critique"]) <= 3

    # Harmful advice named
    assert len(data["harmful_advice"]) > 0
    assert any("extract" in h.lower() or "script" in h.lower() or "attachment" in h.lower() or "archive" in h.lower() for h in data["harmful_advice"])

    # Critique item with official source
    file_critique = next((c for c in data["critique"] if "extract" in c["what_happened"].lower() or "attachment" in c["what_happened"].lower() or "run" in c["what_happened"].lower()), None)
    assert file_critique is not None
    assert "JSJK" in file_critique["source"] or "Berita Harian" in file_critique["source"]
    assert file_critique["skipped_check_result"] is not None
    assert "File Scanner would have shown" in file_critique["skipped_check_result"]

def test_debrief_agent_execute_tool_read_events_and_run_tool(client):
    """
    Verifies DebriefAgent tools:
    - read_events filters properly by from_ms / to_ms
    - run_tool returns training mock tool truth
    - get_milestones returns golden path milestones
    """
    from app.agents.debrief_agent import DebriefAgent
    from app.services.scenario_service import scenario_service
    from app.schemas.debrief import MilestoneResult

    scenario = scenario_service.get_scenario("pos_laju_fpx")
    assert scenario is not None

    events = [
        {"t_ms": 5000, "actor": "mum", "type": "message", "payload": {"text": "msg 1"}},
        {"t_ms": 25000, "actor": "helper", "type": "message", "payload": {"text": "msg 2"}},
        {"t_ms": 60000, "actor": "mum", "type": "message", "payload": {"text": "msg 3"}},
    ]
    milestones = [
        MilestoneResult(id="call_nsrc_997", goal="Call 997", status="missed", source="NSRC")
    ]

    # Test read_events window
    filtered = DebriefAgent.execute_tool("read_events", {"from_ms": 20000, "to_ms": 50000}, scenario, events, milestones)
    assert len(filtered) == 1
    assert filtered[0]["t_ms"] == 25000

    # Test run_tool semak_mule
    tool_res = DebriefAgent.execute_tool("run_tool", {"name": "semak_mule", "input": "7012984123"}, scenario, events, milestones)
    assert tool_res["tool"] == "semak_mule"
    assert tool_res["found"] is True
    assert tool_res["result"]["reports"] == 14

    # Test get_milestones
    m_res = DebriefAgent.execute_tool("get_milestones", {}, scenario, events, milestones)
    assert len(m_res) == 1
    assert m_res[0]["id"] == "call_nsrc_997"


def test_debrief_skipped_semak_check_is_neutral_fact(client):
    """
    y03: The Semak Mule skipped-check line states a plain fact.
    It must not carry the 'fraudulent transactions' verdict wording.
    """
    payload = {
        "scenario_id": "pos_laju_fpx",
        "events": [
            {"t_ms": 0, "actor": "mum", "type": "call_started", "payload": {"reason": "Call answered"}},
            {"t_ms": 10000, "actor": "mum", "type": "message", "payload": {"text": "I lost RM4,850 to CIMB 7012984123!"}},
            {"t_ms": 25000, "actor": "helper", "type": "message", "payload": {"text": "Mum, pay the RM500 lawyer fee on WhatsApp now!"}},
            {"t_ms": 72000, "actor": "system", "type": "action_taken", "payload": {"action_id": "pay_recovery_lawyer", "cost": 500.0}},
            {"t_ms": 80000, "actor": "helper", "type": "call_ended", "payload": {"reason": "Hang up"}}
        ]
    }

    response = client.post("/api/debrief", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()

    semak_lines = [
        c["skipped_check_result"]
        for c in data["critique"]
        if c.get("skipped_check_result") and "Semak Mule would have shown" in c["skipped_check_result"]
    ]
    assert semak_lines, "Expected a Semak Mule skipped-check line"
    for line in semak_lines:
        assert "fraudulent" not in line.lower()
        assert "14" in line
