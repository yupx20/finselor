"""Tests for transactions CRUD endpoints.

get_current_user is overridden — no auth headers needed.
Categories are seeded in setup_database.
"""

import pytest


@pytest.mark.asyncio
async def test_create_transaction(client):
    """Create a new transaction returns 201."""
    response = await client.post("/api/v1/transactions/", json={
        "category_id": 1,
        "amount": 5000000,
        "trx_date": "2026-07-15",
        "notes": "Monthly salary",
    })
    assert response.status_code == 201
    data = response.json()
    assert float(data["amount"]) == 5000000
    assert data["category"]["name"] == "Salary"
    assert data["category"]["trx_type"] == "INCOME"


@pytest.mark.asyncio
async def test_create_transaction_invalid_category(client):
    """Creating a transaction with non-existent category returns 404."""
    response = await client.post("/api/v1/transactions/", json={
        "category_id": 999,
        "amount": 100000,
        "trx_date": "2026-07-15",
    })
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_list_transactions(client):
    """List transactions returns paginated results."""
    await client.post("/api/v1/transactions/", json={
        "category_id": 1, "amount": 5000000, "trx_date": "2026-07-10",
    })
    await client.post("/api/v1/transactions/", json={
        "category_id": 3, "amount": 150000, "trx_date": "2026-07-11",
    })

    response = await client.get(
        "/api/v1/transactions/",
        params={"month": 7, "year": 2026},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 2
    assert len(data["items"]) == 2


@pytest.mark.asyncio
async def test_list_transactions_filter_by_type(client):
    """Filter transactions by type returns only matching results."""
    await client.post("/api/v1/transactions/", json={
        "category_id": 1, "amount": 5000000, "trx_date": "2026-07-10",
    })
    await client.post("/api/v1/transactions/", json={
        "category_id": 3, "amount": 150000, "trx_date": "2026-07-11",
    })

    response = await client.get(
        "/api/v1/transactions/",
        params={"month": 7, "year": 2026, "trx_type": "INCOME"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert data["items"][0]["category"]["trx_type"] == "INCOME"


@pytest.mark.asyncio
async def test_update_transaction(client):
    """Update a transaction returns updated data."""
    create_resp = await client.post("/api/v1/transactions/", json={
        "category_id": 1, "amount": 5000000, "trx_date": "2026-07-10",
    })
    assert create_resp.status_code == 201
    trx_id = create_resp.json()["id"]

    response = await client.put(
        f"/api/v1/transactions/{trx_id}",
        json={"amount": 6000000, "notes": "Updated salary"},
    )
    assert response.status_code == 200
    assert float(response.json()["amount"]) == 6000000
    assert response.json()["notes"] == "Updated salary"


@pytest.mark.asyncio
async def test_delete_transaction(client):
    """Delete a transaction returns 204."""
    create_resp = await client.post("/api/v1/transactions/", json={
        "category_id": 1, "amount": 5000000, "trx_date": "2026-07-10",
    })
    assert create_resp.status_code == 201
    trx_id = create_resp.json()["id"]

    response = await client.delete(f"/api/v1/transactions/{trx_id}")
    assert response.status_code == 204

    list_resp = await client.get(
        "/api/v1/transactions/",
        params={"month": 7, "year": 2026},
    )
    assert list_resp.json()["total"] == 0


@pytest.mark.asyncio
async def test_delete_nonexistent_transaction(client):
    """Delete a non-existent transaction returns 404."""
    response = await client.delete(
        "/api/v1/transactions/00000000-0000-0000-0000-000000000001",
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_list_transactions_search_and_category_filter(client):
    """Search and category_id filters narrow transaction results."""
    await client.post("/api/v1/transactions/", json={
        "category_id": 1, "amount": 5000000, "trx_date": "2026-07-10", "notes": "Acme Corp payroll",
    })
    await client.post("/api/v1/transactions/", json={
        "category_id": 3, "amount": 150000, "trx_date": "2026-07-11", "notes": "Coffee shop",
    })

    search_resp = await client.get(
        "/api/v1/transactions/",
        params={"month": 7, "year": 2026, "search": "Coffee"},
    )
    assert search_resp.status_code == 200
    assert search_resp.json()["total"] == 1
    assert search_resp.json()["items"][0]["notes"] == "Coffee shop"

    cat_resp = await client.get(
        "/api/v1/transactions/",
        params={"month": 7, "year": 2026, "category_id": 1},
    )
    assert cat_resp.status_code == 200
    assert cat_resp.json()["total"] == 1
    assert cat_resp.json()["items"][0]["category_id"] == 1
