"""AI Advisor API endpoint."""

from decimal import Decimal

from fastapi import APIRouter, Body, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.ai_log import AIRecommendationLog
from app.models.user import User
from app.schemas.ai_advisor import (
    AIAdvisorRequest,
    AIAdvisorResponse,
    AIAllocation,
    AILogResponse,
)
from app.services.ai_service import get_ai_recommendation
from app.services.finance_service import (
    get_month_date_range,
    get_monthly_totals,
    resolve_month_year,
)

router = APIRouter(prefix="/advisor", tags=["AI Advisor"])


@router.post("/recommend", response_model=AIAdvisorResponse)
async def get_recommendation(
    payload: AIAdvisorRequest | None = Body(default=None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get AI investment recommendation based on monthly surplus."""
    month, year = resolve_month_year(
        payload.month if payload else None,
        payload.year if payload else None,
    )
    start_date, end_date = get_month_date_range(month, year)

    total_income, total_expense, _ = await get_monthly_totals(
        db, current_user.id, start_date, end_date
    )
    surplus = total_income - total_expense

    if surplus <= 0:
        raise HTTPException(
            status_code=400,
            detail=(
                f"No surplus available for investment."
                f" Income: {total_income},"
                f" Expenses: {total_expense}."
                f" You need a positive surplus to get recommendations."
            ),
        )

    risk_profile = (
        payload.risk_profile
        if payload and payload.risk_profile
        else current_user.risk_profile
    )

    # Get AI recommendation (anonymized - no PII sent)
    raw_response = await get_ai_recommendation(surplus, risk_profile)

    log_entry = AIRecommendationLog(
        user_id=current_user.id,
        surplus_basis=surplus,
        raw_response=raw_response,
    )
    db.add(log_entry)
    await db.flush()

    allocations = [
        AIAllocation(
            asset_class=a["asset_class"],
            percentage=a["percentage"],
            amount=Decimal(str(a["amount"])),
            rationale=a["rationale"],
        )
        for a in raw_response.get("allocations", [])
    ]

    return AIAdvisorResponse(
        surplus_basis=surplus,
        risk_profile=risk_profile,
        allocations=allocations,
        market_analysis=raw_response.get("market_analysis", ""),
        risk_notes=raw_response.get("risk_notes", ""),
        disclaimer=raw_response.get("disclaimer", ""),
    )


@router.get("/history", response_model=list[AILogResponse])
async def get_recommendation_history(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get AI recommendation history for audit purposes."""
    result = await db.execute(
        select(AIRecommendationLog)
        .where(AIRecommendationLog.user_id == current_user.id)
        .order_by(AIRecommendationLog.generated_at.desc())
        .limit(10)
    )
    logs = result.scalars().all()
    return [AILogResponse.model_validate(log) for log in logs]
