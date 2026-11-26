"""Tests for dashboard endpoint."""

import pytest


@pytest.mark.asyncio
async def test_dashboard_empty(client):
    """Dashboard with no transactions returns zero totals."""
    response = await client.get(
        "/api/v1/dashboard/",
        params={"month": 7, "year": 2026},
    )
    assert response.status_code == 200
    data = response.json()
    assert float(data["summary"]["total_income"]) == 0
    assert float(data["summary"]["total_expense"]) == 0
    assert float(data["summary"]["surplus"]) == 0
    assert data["summary"]["transaction_count"] == 0


@pytest.mark.asyncio
async def test_dashboard_with_transactions(client):
    """Dashboard computes correct income, expense, and surplus."""
    await client.post("/api/v1/transactions/", json={
        "category_id": 1, "amount": 10000000, "trx_date": "2026-07-05",
    })
    await client.post("/api/v1/transactions/", json={
        "category_id": 3, "amount": 500000, "trx_date": "2026-07-06",
    })
    await client.post("/api/v1/transactions/", json={
        "category_id": 4, "amount": 300000, "trx_date": "2026-07-07",
    })

    response = await client.get(
        "/api/v1/dashboard/",
        params={"month": 7, "year": 2026},
    )
    assert response.status_code == 200
    data = response.json()

    assert float(data["summary"]["total_income"]) == 10000000
    assert float(data["summary"]["total_expense"]) == 800000
    assert float(data["summary"]["surplus"]) == 9200000
    assert data["summary"]["transaction_count"] == 3


@pytest.mark.asyncio
async def test_dashboard_breakdowns(client):
    """Dashboard returns expense breakdown by category."""
    await client.post("/api/v1/transactions/", json={
        "category_id": 3, "amount": 600000, "trx_date": "2026-07-06",
    })
    await client.post("/api/v1/transactions/", json={
        "category_id": 4, "amount": 400000, "trx_date": "2026-07-07",
    })

    response = await client.get(
        "/api/v1/dashboard/",
        params={"month": 7, "year": 2026},
    )
    assert response.status_code == 200
    data = response.json()

    assert len(data["expense_breakdown"]) == 2
    assert data["expense_breakdown"][0]["category_name"] == "Food & Drink"
    assert data["expense_breakdown"][0]["percentage"] == 60.0


@pytest.mark.asyncio
async def test_dashboard_recent_transactions(client):
    """Dashboard returns up to 5 recent transactions."""
    for i in range(6):
        await client.post("/api/v1/transactions/", json={
            "category_id": 3, "amount": 100000 * (i + 1),
            "trx_date": f"2026-07-{10+i:02d}",
        })

    response = await client.get(
        "/api/v1/dashboard/",
        params={"month": 7, "year": 2026},
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data["recent_transactions"]) == 5
    assert len(data["monthly_trend"]) == 6
