from typing import Optional
from fastapi import APIRouter, HTTPException, Header
from app.schemas.call import (
    StartCallRequest,
    StartCallResponse,
    CallState,
    CallTurnRequest,
    CallTurnResponse,
    CallEvent,
    PressureRequest,
    PressureResponse,
    ActsAloneRequest,
)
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
        return call_service.record_event(call_id, event)
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))

@router.post("/{call_id}/resume", response_model=CallState)
def resume_call(call_id: str):
    state = call_service.resume_call(call_id)
    if not state:
        raise HTTPException(status_code=404, detail=f"Call '{call_id}' not found")
    return state

@router.post("/{call_id}/acts-alone", response_model=CallTurnResponse)
def mum_acts_alone(call_id: str, request: Optional[ActsAloneRequest] = None):
    t_ms = int(round(max(0.0, float(request.t_ms)))) if (request and request.t_ms is not None) else 0
    try:
        return call_service.acts_alone(call_id=call_id, t_ms=t_ms)
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))

def _resolve_llm_override(
    x_api_key: Optional[str] = None,
    x_gemini_key: Optional[str] = None,
    x_openai_key: Optional[str] = None,
    x_model_provider: Optional[str] = None,
    x_model_name: Optional[str] = None,
) -> dict:
    return {
        "header_api_key": x_gemini_key or x_openai_key or x_api_key,
        "header_provider": x_model_provider or ("gemini" if x_gemini_key else "openai" if x_openai_key else None),
        "header_model": x_model_name,
    }

@router.post("/{call_id}/pressure", response_model=PressureResponse)
async def send_pressure_events(
    call_id: str,
    request: PressureRequest,
    x_api_key: Optional[str] = Header(None, alias="X-Api-Key"),
    x_gemini_key: Optional[str] = Header(None, alias="X-Gemini-Key"),
    x_openai_key: Optional[str] = Header(None, alias="X-OpenAI-Key"),
    x_model_provider: Optional[str] = Header(None, alias="X-Model-Provider"),
    x_model_name: Optional[str] = Header(None, alias="X-Model-Name"),
):
    # Same key and provider mapping as /message, so scripted pressure uses the helper's own key.
    llm_override = _resolve_llm_override(
        x_api_key=x_api_key,
        x_gemini_key=x_gemini_key,
        x_openai_key=x_openai_key,
        x_model_provider=x_model_provider,
        x_model_name=x_model_name,
    )
    try:
        return await call_service.process_pressure(
            call_id,
            t_ms=request.t_ms or 0,
            **llm_override,
        )
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))

@router.post("/{call_id}/message", response_model=CallTurnResponse)
@router.post("/{call_id}/turn", response_model=CallTurnResponse)
async def send_call_message(
    call_id: str,
    request: CallTurnRequest,
    x_api_key: Optional[str] = Header(None, alias="X-Api-Key"),
    x_gemini_key: Optional[str] = Header(None, alias="X-Gemini-Key"),
    x_openai_key: Optional[str] = Header(None, alias="X-OpenAI-Key"),
    x_model_provider: Optional[str] = Header(None, alias="X-Model-Provider"),
    x_model_name: Optional[str] = Header(None, alias="X-Model-Name"),
):
    llm_override = _resolve_llm_override(
        x_api_key=x_api_key,
        x_gemini_key=x_gemini_key,
        x_openai_key=x_openai_key,
        x_model_provider=x_model_provider,
        x_model_name=x_model_name,
    )
    try:
        return await call_service.process_turn(
            call_id=call_id,
            user_message=request.get_message(),
            t_ms=request.t_ms or 0,
            conversation_history=request.conversation_history,
            interrupted_text=request.interrupted_text,
            **llm_override,
        )
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
