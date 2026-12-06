from typing import Optional
from fastapi import APIRouter, HTTPException, Header
from app.schemas.debrief import (
    DebriefRequest,
    DebriefResponse,
    DebriefQuestionRequest,
    DebriefQuestionResponse,
    ExpertScriptRequest,
    ExpertScriptResponse,
)
from app.services.debrief_service import debrief_service
from app.services.expert_script_service import expert_script_service

router = APIRouter(prefix="/api/debrief", tags=["Debrief"])

def _resolve_llm_headers(
    x_api_key: Optional[str],
    x_gemini_key: Optional[str],
    x_openai_key: Optional[str],
    x_model_provider: Optional[str],
):
    header_key = x_gemini_key or x_openai_key or x_api_key
    provider = x_model_provider or ("gemini" if x_gemini_key else "openai" if x_openai_key else None)
    return header_key, provider


@router.post("", response_model=DebriefResponse)
async def get_debrief(
    request: DebriefRequest,
    x_api_key: Optional[str] = Header(None, alias="X-Api-Key"),
    x_gemini_key: Optional[str] = Header(None, alias="X-Gemini-Key"),
    x_openai_key: Optional[str] = Header(None, alias="X-OpenAI-Key"),
    x_model_provider: Optional[str] = Header(None, alias="X-Model-Provider"),
    x_model_name: Optional[str] = Header(None, alias="X-Model-Name"),
    x_base_url: Optional[str] = Header(None, alias="X-Base-Url"),
):
    try:
        header_key, provider = _resolve_llm_headers(x_api_key, x_gemini_key, x_openai_key, x_model_provider)
        return await debrief_service.debrief(
            scenario_id=request.scenario_id,
            events=request.get_events(),
            call_id=request.call_id,
            past_summaries=request.past_summaries,
            header_api_key=header_key,
            header_provider=provider,
            header_model=x_model_name,
            header_base_url=x_base_url,
        )
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Debrief evaluation failed: {str(e)}")

@router.post("/question", response_model=DebriefQuestionResponse)
async def ask_debrief_question(
    request: DebriefQuestionRequest,
    x_api_key: Optional[str] = Header(None, alias="X-Api-Key"),
    x_gemini_key: Optional[str] = Header(None, alias="X-Gemini-Key"),
    x_openai_key: Optional[str] = Header(None, alias="X-OpenAI-Key"),
    x_model_provider: Optional[str] = Header(None, alias="X-Model-Provider"),
    x_model_name: Optional[str] = Header(None, alias="X-Model-Name"),
    x_base_url: Optional[str] = Header(None, alias="X-Base-Url"),
):
    try:
        header_key, provider = _resolve_llm_headers(x_api_key, x_gemini_key, x_openai_key, x_model_provider)
        return await debrief_service.answer_question(
            scenario_id=request.scenario_id,
            question=request.question,
            events=request.get_events(),
            call_id=request.call_id,
            header_api_key=header_key,
            header_provider=provider,
            header_model=x_model_name,
            header_base_url=x_base_url,
        )
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Debrief question failed: {str(e)}")

@router.post("/expert-script", response_model=ExpertScriptResponse)
async def get_expert_script(
    request: ExpertScriptRequest,
    x_api_key: Optional[str] = Header(None, alias="X-Api-Key"),
    x_gemini_key: Optional[str] = Header(None, alias="X-Gemini-Key"),
    x_openai_key: Optional[str] = Header(None, alias="X-OpenAI-Key"),
    x_model_provider: Optional[str] = Header(None, alias="X-Model-Provider"),
    x_model_name: Optional[str] = Header(None, alias="X-Model-Name"),
    x_base_url: Optional[str] = Header(None, alias="X-Base-Url"),
):
    try:
        header_key, provider = _resolve_llm_headers(x_api_key, x_gemini_key, x_openai_key, x_model_provider)
        return await expert_script_service.generate_expert_script(
            scenario_id=request.scenario_id,
            helper_timeline=request.helper_timeline,
            header_api_key=header_key,
            header_provider=provider,
            header_model=x_model_name,
            header_base_url=x_base_url,
        )
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Expert script failed: {str(e)}")
