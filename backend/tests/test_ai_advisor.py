"""Tests for AI Advisor endpoint — tests the rule-based fallback logic."""

from datetime import date

import pytest


@pytest.mark.asyncio
async def test_advisor_no_surplus(client):
    """Recommendation with no surplus returns 400."""
    response = await client.post("/api/v1/advisor/recommend")
    assert response.status_code == 400
    assert "no surplus" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_advisor_with_surplus(client):
    """Recommendation with positive surplus returns allocations."""
    today = date.today()
    month_str = f"{today.year}-{today.month:02d}"

    await client.post("/api/v1/transactions/", json={
        "category_id": 1, "amount": 10000000, "trx_date": f"{month_str}-05",
    })
    await client.post("/api/v1/transactions/", json={
        "category_id": 3, "amount": 2000000, "trx_date": f"{month_str}-06",
    })

    response = await client.post("/api/v1/advisor/recommend")
    assert response.status_code == 200
    data = response.json()

    assert "allocations" in data
    assert "market_analysis" in data
    assert "risk_notes" in data
    assert "disclaimer" in data
    assert "surplus_basis" in data
    assert data["risk_profile"] == "Moderate"

    total_pct = sum(a["percentage"] for a in data["allocations"])
    assert total_pct == 100

    for alloc in data["allocations"]:
        assert "asset_class" in alloc
        assert "percentage" in alloc
        assert "amount" in alloc
        assert "rationale" in alloc
        assert float(alloc["amount"]) > 0


@pytest.mark.asyncio
async def test_advisor_negative_surplus(client):
    """Recommendation when expenses exceed income returns 400."""
    today = date.today()
    month_str = f"{today.year}-{today.month:02d}"

    await client.post("/api/v1/transactions/", json={
        "category_id": 3, "amount": 5000000, "trx_date": f"{month_str}-10",
    })

    response = await client.post("/api/v1/advisor/recommend")
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_advisor_history_empty(client):
    """History with no recommendations returns empty list."""
    response = await client.get("/api/v1/advisor/history")
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_advisor_risk_profile_override(client):
    """Recommendation supports simulating a different risk profile."""
    today = date.today()
    month_str = f"{today.year}-{today.month:02d}"

    await client.post("/api/v1/transactions/", json={
        "category_id": 1, "amount": 8000000, "trx_date": f"{month_str}-05",
    })

    response = await client.post(
        "/api/v1/advisor/recommend",
        json={"risk_profile": "Aggressive"},
    )
    assert response.status_code == 200
    assert response.json()["risk_profile"] == "Aggressive"
