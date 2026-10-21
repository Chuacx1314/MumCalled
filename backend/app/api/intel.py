from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException
from app.schemas.intel import SemakMuleRequest, SemakMuleResponse, SemakMuleQueryType
from app.services.semakmule_service import SemakMuleService
from app.services.security import require_ai_access

router = APIRouter(prefix="/api/intel", tags=["Threat Intelligence & SemakMule"])

@router.post(
    "/semakmule",
    response_model=SemakMuleResponse,
    dependencies=[require_ai_access],
    summary="Verify bank account or phone number against PDRM CCID SemakMule blacklist"
)
async def check_semakmule_post(request: SemakMuleRequest) -> SemakMuleResponse:
    """
    Simulates the official Malaysian Royal Police (PDRM) CCID SemakMule portal
    (semakmule.rmp.gov.my) to detect mule bank accounts (Akaun Keldai) and reported scammer phone numbers.
    """
    try:
        return SemakMuleService.check_entity(request)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"SemakMule intelligence query failed: {str(e)}")

@router.get(
    "/semakmule",
    response_model=SemakMuleResponse,
    dependencies=[require_ai_access],
    summary="Quick query endpoint for SemakMule blacklist verification via URL parameters"
)
async def check_semakmule_get(
    value: str = Query(..., description="Bank account number or phone number"),
    query_type: SemakMuleQueryType = Query(SemakMuleQueryType.BANK_ACCOUNT, description="Type: 'bank_account' or 'phone_number'"),
    bank_name: Optional[str] = Query(None, description="Optional bank name"),
    scenario_id: Optional[str] = Query(None, description="Active scenario context ID")
) -> SemakMuleResponse:
    """
    Convenience GET endpoint for checking a single account or phone number.
    """
    request = SemakMuleRequest(
        query_type=query_type,
        value=value,
        bank_name=bank_name,
        scenario_id=scenario_id
    )
    return SemakMuleService.check_entity(request)
