"""Transactions CRUD API endpoints."""

import uuid
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import contains_eager, selectinload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.transaction import (
    TransactionCreate,
    TransactionListResponse,
    TransactionResponse,
    TransactionUpdate,
)
from app.services.finance_service import get_month_date_range, get_owned_or_404

router = APIRouter(prefix="/transactions", tags=["Transactions"])


@router.get("/", response_model=TransactionListResponse)
async def list_transactions(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    month: int | None = Query(None, ge=1, le=12),
    year: int | None = Query(None, ge=2000, le=2100),
    trx_type: str | None = Query(None, pattern="^(INCOME|EXPENSE)$"),
    category_id: int | None = Query(None, ge=1),
    search: str | None = Query(None, max_length=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List transactions with optional filters and pagination."""
    query = (
        select(Transaction)
        .join(Category, Transaction.category_id == Category.id)
        .where(Transaction.user_id == current_user.id)
    )

    if month and year:
        start_date, end_date = get_month_date_range(month, year)
        query = query.where(
            Transaction.trx_date >= start_date,
            Transaction.trx_date < end_date,
        )
    elif year:
        query = query.where(
            Transaction.trx_date >= date(year, 1, 1),
            Transaction.trx_date < date(year + 1, 1, 1),
        )

    if trx_type:
        query = query.where(Category.trx_type == trx_type)

    if category_id:
        query = query.where(Transaction.category_id == category_id)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.where(
            or_(Transaction.notes.ilike(pattern), Category.name.ilike(pattern))
        )

    paged_query = (
        query.add_columns(func.count(Transaction.id).over().label("total_count"))
        .options(contains_eager(Transaction.category))
        .order_by(Transaction.trx_date.desc(), Transaction.id.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    )
    rows = (await db.execute(paged_query)).all()

    if rows:
        transactions = [row[0] for row in rows]
        total = int(rows[0].total_count)
    else:
        transactions = []
        if page == 1:
            total = 0
        else:
            count_query = select(func.count()).select_from(query.subquery())
            total = (await db.execute(count_query)).scalar() or 0

    return TransactionListResponse(
        items=[TransactionResponse.model_validate(t) for t in transactions],
        total=total,
        page=page,
        per_page=per_page,
    )


@router.post("/", response_model=TransactionResponse, status_code=status.HTTP_201_CREATED)
async def create_transaction(
    data: TransactionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Create a new transaction."""
    category = (
        await db.execute(select(Category).where(Category.id == data.category_id))
    ).scalar_one_or_none()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    transaction = Transaction(
        user_id=current_user.id,
        category_id=data.category_id,
        amount=data.amount,
        trx_date=data.trx_date,
        notes=data.notes,
        category=category,
    )
    db.add(transaction)
    await db.flush()

    return TransactionResponse.model_validate(transaction)


@router.put("/{transaction_id}", response_model=TransactionResponse)
async def update_transaction(
    transaction_id: uuid.UUID,
    data: TransactionUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update an existing transaction."""
    result = await db.execute(
        select(Transaction)
        .options(selectinload(Transaction.category))
        .where(Transaction.id == transaction_id, Transaction.user_id == current_user.id)
    )
    transaction = result.scalar_one_or_none()
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")

    update_data = data.model_dump(exclude_unset=True)

    if "category_id" in update_data:
        category = (
            await db.execute(
                select(Category).where(Category.id == update_data["category_id"])
            )
        ).scalar_one_or_none()
        if not category:
            raise HTTPException(status_code=404, detail="Category not found")
        transaction.category = category

    for field, value in update_data.items():
        setattr(transaction, field, value)

    await db.flush()
    return TransactionResponse.model_validate(transaction)


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_transaction(
    transaction_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a transaction."""
    transaction = await get_owned_or_404(
        db, Transaction, transaction_id, current_user.id, "Transaction not found"
    )
    await db.delete(transaction)
