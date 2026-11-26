"""Tests for savings goals CRUD endpoints."""

import pytest


@pytest.mark.asyncio
async def test_create_savings_goal(client):
    """Create a new savings goal returns 201."""
    response = await client.post("/api/v1/savings/", json={
        "title": "Emergency Fund",
        "target_amount": 50000000,
        "deadline_date": "2027-12-31",
    })
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Emergency Fund"
    assert float(data["target_amount"]) == 50000000
    assert float(data["current_amount"]) == 0
    assert data["progress_percentage"] == 0


@pytest.mark.asyncio
async def test_list_savings_goals(client):
    """List savings goals returns all goals for the user."""
    await client.post("/api/v1/savings/", json={
        "title": "Vacation", "target_amount": 10000000,
    })
    await client.post("/api/v1/savings/", json={
        "title": "New Laptop", "target_amount": 20000000,
    })

    response = await client.get("/api/v1/savings/")
    assert response.status_code == 200
    assert len(response.json()) == 2


@pytest.mark.asyncio
async def test_update_savings_goal(client):
    """Update a savings goal returns updated data."""
    create_resp = await client.post("/api/v1/savings/", json={
        "title": "Old Title", "target_amount": 10000000,
    })
    assert create_resp.status_code == 201
    goal_id = create_resp.json()["id"]

    response = await client.put(
        f"/api/v1/savings/{goal_id}",
        json={"title": "New Title", "target_amount": 15000000},
    )
    assert response.status_code == 200
    assert response.json()["title"] == "New Title"
    assert float(response.json()["target_amount"]) == 15000000


@pytest.mark.asyncio
async def test_deposit_to_savings_goal(client):
    """Adding a deposit increases current_amount and progress."""
    create_resp = await client.post("/api/v1/savings/", json={
        "title": "Fund", "target_amount": 10000000,
    })
    assert create_resp.status_code == 201
    goal_id = create_resp.json()["id"]

    resp1 = await client.post(
        f"/api/v1/savings/{goal_id}/deposit",
        json={"amount": 2500000},
    )
    assert resp1.status_code == 200
    assert float(resp1.json()["current_amount"]) == 2500000
    assert resp1.json()["progress_percentage"] == 25

    resp2 = await client.post(
        f"/api/v1/savings/{goal_id}/deposit",
        json={"amount": 7500000},
    )
    assert resp2.status_code == 200
    assert float(resp2.json()["current_amount"]) == 10000000
    assert resp2.json()["progress_percentage"] == 100


@pytest.mark.asyncio
async def test_delete_savings_goal(client):
    """Delete a savings goal returns 204."""
    create_resp = await client.post("/api/v1/savings/", json={
        "title": "Temp Goal", "target_amount": 5000000,
    })
    assert create_resp.status_code == 201
    goal_id = create_resp.json()["id"]

    response = await client.delete(f"/api/v1/savings/{goal_id}")
    assert response.status_code == 204

    list_resp = await client.get("/api/v1/savings/")
    assert len(list_resp.json()) == 0


@pytest.mark.asyncio
async def test_deposit_nonexistent_goal(client):
    """Depositing to a non-existent goal returns 404."""
    response = await client.post(
        "/api/v1/savings/00000000-0000-0000-0000-000000000001/deposit",
        json={"amount": 1000000},
    )
    assert response.status_code == 404
