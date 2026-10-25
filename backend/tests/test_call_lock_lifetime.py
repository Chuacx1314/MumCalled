# Ticket 35 (call-realism, review 4). Written by the orchestrator; builders must not edit this file.
import asyncio
from fastapi.testclient import TestClient
from app.main import app
from app.schemas.call import CallEvent
from app.services.call_service import call_service

client = TestClient(app)


def _start():
    res = client.post("/api/calls/start", json={"scenario_id": "pdrm_saman_vbs_zip"})
    assert res.status_code == 200
    return res.json()["call_id"]


def test_call_ended_while_locked_keeps_the_same_lock():
    call_id = _start()

    async def scenario():
        lock = call_service._call_lock(call_id)
        async with lock:
            # Mum hangs up while a pressure turn holds the lock.
            call_service.record_event(call_id, CallEvent(type="call_ended", actor="mum"))
            # A callback/resume turn arriving now must wait on the SAME lock.
            assert call_service._call_lock(call_id) is lock
            assert call_service._call_lock(call_id).locked()

    asyncio.run(scenario())


def test_second_turn_waits_for_the_first_across_call_ended():
    call_id = _start()
    order = []

    async def first():
        async with call_service._call_lock(call_id):
            order.append("first-start")
            call_service.record_event(call_id, CallEvent(type="call_ended", actor="mum"))
            await asyncio.sleep(0.05)
            order.append("first-end")

    async def second():
        await asyncio.sleep(0.01)
        async with call_service._call_lock(call_id):
            order.append("second")

    async def scenario():
        await asyncio.gather(first(), second())

    asyncio.run(scenario())
    assert order == ["first-start", "first-end", "second"]
