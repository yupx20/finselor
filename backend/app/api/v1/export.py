"""Export API endpoint — CSV and XLSX download."""

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.transaction import Transaction
from app.models.user import User
from app.services.export_service import generate_csv, generate_xlsx
from app.services.finance_service import get_month_date_range, resolve_month_year

router = APIRouter(prefix="/export", tags=["Export"])


@router.get("/transactions")
async def export_transactions(
    format: str = Query("csv", pattern="^(csv|xlsx)$"),
    month: int | None = Query(default=None, ge=1, le=12),
    year: int | None = Query(default=None, ge=2000, le=2100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Export transactions as CSV or XLSX."""
    resolved_month, resolved_year = resolve_month_year(month, year)
    start_date, end_date = get_month_date_range(resolved_month, resolved_year)

    query = (
        select(Transaction)
        .options(selectinload(Transaction.category))
        .where(
            Transaction.user_id == current_user.id,
            Transaction.trx_date >= start_date,
            Transaction.trx_date < end_date,
        )
        .order_by(Transaction.trx_date.asc())
    )
    transactions = (await db.execute(query)).scalars().all()

    trx_dicts = [
        {
            "trx_date": str(t.trx_date),
            "trx_type": t.category.trx_type,
            "category_name": t.category.name,
            "amount": float(t.amount),
            "notes": t.notes,
        }
        for t in transactions
    ]

    if format == "xlsx":
        output = generate_xlsx(trx_dicts, resolved_month, resolved_year)
        filename = f"finselor_transactions_{resolved_year}_{resolved_month:02d}.xlsx"
        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    output = generate_csv(trx_dicts)
    filename = f"finselor_transactions_{resolved_year}_{resolved_month:02d}.csv"
    return StreamingResponse(
        output,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
