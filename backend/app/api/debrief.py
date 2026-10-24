from fastapi import APIRouter, HTTPException
from app.schemas.debrief import DebriefRequest, DebriefResponse, DebriefQuestionRequest, DebriefQuestionResponse
from app.services.debrief_service import debrief_service

router = APIRouter(prefix="/api/debrief", tags=["Debrief"])

@router.post("", response_model=DebriefResponse)
async def get_debrief(request: DebriefRequest):
    try:
        return await debrief_service.debrief(
            scenario_id=request.scenario_id,
            events=request.get_events(),
            call_id=request.call_id,
            past_summaries=request.past_summaries
        )
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Debrief evaluation failed: {str(e)}")

@router.post("/question", response_model=DebriefQuestionResponse)
async def ask_debrief_question(request: DebriefQuestionRequest):
    try:
        return await debrief_service.answer_question(
            scenario_id=request.scenario_id,
            question=request.question,
            events=request.get_events(),
            call_id=request.call_id
        )
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Debrief question failed: {str(e)}")
