"""Dashboard API endpoint — monthly financial summary."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.dashboard import (
    CategoryBreakdown,
    DashboardResponse,
    MonthlySummary,
    MonthlyTrendPoint,
)
from app.schemas.transaction import TransactionResponse
from app.services.finance_service import (
    get_category_breakdowns,
    get_month_date_range,
    get_monthly_totals,
    get_monthly_trend,
    resolve_month_year,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/", response_model=DashboardResponse)
async def get_dashboard(
    month: int | None = Query(default=None, ge=1, le=12),
    year: int | None = Query(default=None, ge=2000, le=2100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get monthly dashboard summary with income/expense breakdowns and 6-month trend."""
    resolved_month, resolved_year = resolve_month_year(month, year)
    start_date, end_date = get_month_date_range(resolved_month, resolved_year)

    total_income, total_expense, transaction_count = await get_monthly_totals(
        db, current_user.id, start_date, end_date
    )

    summary = MonthlySummary(
        month=resolved_month,
        year=resolved_year,
        total_income=total_income,
        total_expense=total_expense,
        surplus=total_income - total_expense,
        transaction_count=transaction_count,
    )

    income_breakdown, expense_breakdown = await get_category_breakdowns(
        db, current_user.id, start_date, end_date
    )

    recent_query = (
        select(Transaction)
        .options(selectinload(Transaction.category))
        .where(
            Transaction.user_id == current_user.id,
            Transaction.trx_date >= start_date,
            Transaction.trx_date < end_date,
        )
        .order_by(Transaction.trx_date.desc())
        .limit(5)
    )
    recent = (await db.execute(recent_query)).scalars().all()

    trend = await get_monthly_trend(db, current_user.id, resolved_month, resolved_year)

    return DashboardResponse(
        summary=summary,
        income_breakdown=[CategoryBreakdown(**item) for item in income_breakdown],
        expense_breakdown=[CategoryBreakdown(**item) for item in expense_breakdown],
        recent_transactions=[TransactionResponse.model_validate(t) for t in recent],
        monthly_trend=[MonthlyTrendPoint(**point) for point in trend],
    )
