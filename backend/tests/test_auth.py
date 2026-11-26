"""Tests for authentication endpoints: register and login.

Uses auth_test_client (no get_current_user override) to test the real auth flow.
"""

import pytest


@pytest.mark.asyncio
async def test_register_success(auth_test_client):
    """Register a new user returns 201 with access token."""
    response = await auth_test_client.post("/api/v1/auth/register", json={
        "full_name": "New User",
        "email": "new@finselor.com",
        "password": "securepass123",
        "risk_profile": "Conservative",
    })
    assert response.status_code == 201
    data = response.json()
    assert "access_token" in data
    assert data["user"]["email"] == "new@finselor.com"
    assert data["user"]["risk_profile"] == "Conservative"


@pytest.mark.asyncio
async def test_register_duplicate_email(auth_test_client):
    """Registering with an existing email returns 409.

    The test user (test@finselor.com) is seeded by setup_database,
    so registering again must fail.
    """
    response = await auth_test_client.post("/api/v1/auth/register", json={
        "full_name": "Duplicate",
        "email": "test@finselor.com",
        "password": "password123",
        "risk_profile": "Moderate",
    })
    assert response.status_code == 409
    assert "already registered" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_login_nonexistent_email(auth_test_client):
    """Login with non-existent email returns 401."""
    response = await auth_test_client.post("/api/v1/auth/login", json={
        "email": "nobody@finselor.com",
        "password": "password123",
    })
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_protected_route_no_token(auth_test_client):
    """Accessing a protected route without token returns 403."""
    response = await auth_test_client.get("/api/v1/dashboard/")
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_protected_route_invalid_token(auth_test_client):
    """Accessing a protected route with invalid token returns 401."""
    response = await auth_test_client.get(
        "/api/v1/dashboard/",
        headers={"Authorization": "Bearer invalid.token.here"},
    )
    assert response.status_code == 401
