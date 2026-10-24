from fastapi import APIRouter, HTTPException
from app.schemas.call import StartCallRequest, StartCallResponse, CallState, CallEvent
from app.services.call_service import call_service

router = APIRouter(prefix="/api/calls", tags=["Calls"])

@router.post("/start", response_model=StartCallResponse)
def start_call(request: StartCallRequest):
    try:
        return call_service.create_call(request.scenario_id)
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))

@router.get("/{call_id}", response_model=CallState)
def get_call_state(call_id: str):
    state = call_service.get_call(call_id)
    if not state:
        raise HTTPException(status_code=404, detail=f"Call '{call_id}' not found")
    return state

@router.post("/{call_id}/events")
def record_call_event(call_id: str, event: CallEvent):
    try:
        return call_service.record_event(call_id, event.model_dump())
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
