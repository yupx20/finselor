"""Shared financial domain helpers and aggregations."""

import uuid
from collections import defaultdict
from datetime import date
from decimal import Decimal
from typing import Protocol, TypeVar

from fastapi import HTTPException
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Mapped

from app.models.category import Category
from app.models.transaction import Transaction


class UserOwnedModel(Protocol):
    """Protocol for SQLAlchemy models owned by a user."""

    id: Mapped[uuid.UUID]
    user_id: Mapped[uuid.UUID]


ModelT = TypeVar("ModelT", bound=UserOwnedModel)

DEFAULT_CATEGORIES = [
    # Income
    {"name": "Salary", "trx_type": "INCOME"},
    {"name": "Freelance", "trx_type": "INCOME"},
    {"name": "Investment Returns", "trx_type": "INCOME"},
    {"name": "Bonus", "trx_type": "INCOME"},
    {"name": "Other Income", "trx_type": "INCOME"},
    # Expense
    {"name": "Housing & Rent", "trx_type": "EXPENSE"},
    {"name": "Electricity Bill", "trx_type": "EXPENSE"},
    {"name": "Water Bill", "trx_type": "EXPENSE"},
    {"name": "Internet & Phone", "trx_type": "EXPENSE"},
    {"name": "Food & Groceries", "trx_type": "EXPENSE"},
    {"name": "Transportation", "trx_type": "EXPENSE"},
    {"name": "Healthcare", "trx_type": "EXPENSE"},
    {"name": "Education", "trx_type": "EXPENSE"},
    {"name": "Entertainment", "trx_type": "EXPENSE"},
    {"name": "Shopping", "trx_type": "EXPENSE"},
    {"name": "Insurance", "trx_type": "EXPENSE"},
    {"name": "Charity & Donations", "trx_type": "EXPENSE"},
    {"name": "Other Expenses", "trx_type": "EXPENSE"},
]


def resolve_month_year(month: int | None, year: int | None) -> tuple[int, int]:
    """Return concrete (month, year), defaulting to today's month and year."""
    today = date.today()
    return (month or today.month, year or today.year)


def get_month_date_range(month: int, year: int) -> tuple[date, date]:
    """Return index-friendly [start_date, end_date) bounds for a given month."""
    start_date = date(year, month, 1)
    end_date = date(year + 1, 1, 1) if month == 12 else date(year, month + 1, 1)
    return start_date, end_date


def shift_month(year: int, month: int, delta: int) -> tuple[int, int]:
    """Shift (year, month) by delta months."""
    total_months = year * 12 + (month - 1) + delta
    return total_months // 12, (total_months % 12) + 1


async def get_owned_or_404(
    db: AsyncSession,
    model: type[ModelT],
    record_id: uuid.UUID,
    user_id: uuid.UUID,
    detail: str,
) -> ModelT:
    """Fetch a user-owned record by ID or raise 404."""
    result = await db.execute(
        select(model).where(model.id == record_id, model.user_id == user_id)
    )
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail=detail)
    return record


async def get_monthly_totals(
    db: AsyncSession,
    user_id: uuid.UUID,
    start_date: date,
    end_date: date,
) -> tuple[Decimal, Decimal, int]:
    """Return (total_income, total_expense, transaction_count) in one SQL query."""
    query = (
        select(
            func.coalesce(
                func.sum(
                    case(
                        (Category.trx_type == "INCOME", Transaction.amount),
                        else_=Decimal("0"),
                    )
                ),
                Decimal("0"),
            ).label("total_income"),
            func.coalesce(
                func.sum(
                    case(
                        (Category.trx_type == "EXPENSE", Transaction.amount),
                        else_=Decimal("0"),
                    )
                ),
                Decimal("0"),
            ).label("total_expense"),
            func.count(Transaction.id).label("transaction_count"),
        )
        .join(Category, Transaction.category_id == Category.id)
        .where(
            Transaction.user_id == user_id,
            Transaction.trx_date >= start_date,
            Transaction.trx_date < end_date,
        )
    )
    row = (await db.execute(query)).one()
    return (
        row.total_income or Decimal("0"),
        row.total_expense or Decimal("0"),
        row.transaction_count or 0,
    )


async def get_category_breakdowns(
    db: AsyncSession,
    user_id: uuid.UUID,
    start_date: date,
    end_date: date,
) -> tuple[list[dict], list[dict]]:
    """Return (income_breakdown, expense_breakdown) in a single grouped query."""
    query = (
        select(
            Category.name,
            Category.trx_type,
            func.sum(Transaction.amount).label("total"),
        )
        .join(Category, Transaction.category_id == Category.id)
        .where(
            Transaction.user_id == user_id,
            Transaction.trx_date >= start_date,
            Transaction.trx_date < end_date,
        )
        .group_by(Category.name, Category.trx_type)
        .order_by(func.sum(Transaction.amount).desc())
    )
    rows = (await db.execute(query)).all()

    grouped: dict[str, list] = {"INCOME": [], "EXPENSE": []}
    totals: dict[str, float] = {"INCOME": 0.0, "EXPENSE": 0.0}

    for r in rows:
        grouped.setdefault(r.trx_type, []).append(r)
        totals[r.trx_type] = totals.get(r.trx_type, 0.0) + float(r.total)

    def _format(trx_type: str) -> list[dict]:
        grand_total = totals.get(trx_type, 0.0)
        return [
            {
                "category_name": r.name,
                "trx_type": r.trx_type,
                "total": r.total,
                "percentage": round((float(r.total) / grand_total) * 100, 1)
                if grand_total > 0
                else 0.0,
            }
            for r in grouped.get(trx_type, [])
        ]

    return _format("INCOME"), _format("EXPENSE")


async def get_monthly_trend(
    db: AsyncSession,
    user_id: uuid.UUID,
    month: int,
    year: int,
    num_months: int = 6,
) -> list[dict]:
    """Return cashflow trend for the trailing `num_months` ending at (month, year)."""
    start_year, start_month = shift_month(year, month, -(num_months - 1))
    window_start, _ = get_month_date_range(start_month, start_year)
    _, window_end = get_month_date_range(month, year)

    query = (
        select(Transaction.trx_date, Category.trx_type, Transaction.amount)
        .join(Category, Transaction.category_id == Category.id)
        .where(
            Transaction.user_id == user_id,
            Transaction.trx_date >= window_start,
            Transaction.trx_date < window_end,
        )
    )
    rows = (await db.execute(query)).all()

    buckets: dict[tuple[int, int], dict[str, Decimal]] = defaultdict(
        lambda: {"INCOME": Decimal("0"), "EXPENSE": Decimal("0")}
    )
    for trx_date, trx_type, amount in rows:
        buckets[(trx_date.year, trx_date.month)][trx_type] += amount

    trend = []
    for offset in range(-(num_months - 1), 1):
        y, m = shift_month(year, month, offset)
        income = buckets[(y, m)]["INCOME"]
        expense = buckets[(y, m)]["EXPENSE"]
        trend.append(
            {
                "month": m,
                "year": y,
                "label": date(y, m, 1).strftime("%b %y"),
                "income": income,
                "expense": expense,
                "surplus": income - expense,
            }
        )
    return trend


async def ensure_default_categories(db: AsyncSession) -> list[Category]:
    """Idempotently seed master categories if the table is empty."""
    existing = (await db.execute(select(Category))).scalars().all()
    if existing:
        return list(existing)

    created = [Category(**cat_data) for cat_data in DEFAULT_CATEGORIES]
    db.add_all(created)
    await db.flush()
    return created
