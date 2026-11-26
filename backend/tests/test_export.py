"""Tests for export endpoint — CSV and XLSX download."""

import pytest


@pytest.mark.asyncio
async def test_export_csv(client):
    """Export CSV returns a valid CSV file."""
    await client.post("/api/v1/transactions/", json={
        "category_id": 1, "amount": 5000000, "trx_date": "2026-07-15",
        "notes": "Salary",
    })

    response = await client.get(
        "/api/v1/export/transactions",
        params={"format": "csv", "month": 7, "year": 2026},
    )
    assert response.status_code == 200
    assert "text/csv" in response.headers["content-type"]
    assert "attachment" in response.headers.get("content-disposition", "")
    assert "Salary" in response.text


@pytest.mark.asyncio
async def test_export_xlsx(client):
    """Export XLSX returns a valid Excel file."""
    await client.post("/api/v1/transactions/", json={
        "category_id": 1, "amount": 5000000, "trx_date": "2026-07-15",
    })

    response = await client.get(
        "/api/v1/export/transactions",
        params={"format": "xlsx", "month": 7, "year": 2026},
    )
    assert response.status_code == 200
    assert "spreadsheetml" in response.headers["content-type"]
    assert "attachment" in response.headers.get("content-disposition", "")
    assert len(response.content) > 100


@pytest.mark.asyncio
async def test_export_empty_month(client):
    """Export with no transactions returns a valid but empty file."""
    response = await client.get(
        "/api/v1/export/transactions",
        params={"format": "csv", "month": 1, "year": 2025},
    )
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_export_no_auth(auth_test_client):
    """Export without authentication returns 403."""
    response = await auth_test_client.get(
        "/api/v1/export/transactions",
        params={"format": "csv", "month": 7, "year": 2026},
    )
    assert response.status_code == 403
