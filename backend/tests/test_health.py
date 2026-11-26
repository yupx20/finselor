"""Tests for root and health endpoints."""

import pytest


@pytest.mark.asyncio
async def test_root_endpoint(client):
    """Root endpoint returns service info."""
    response = await client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["health"] == "/health"


@pytest.mark.asyncio
async def test_health_endpoint(client):
    """Health endpoint returns non-fatal DB status."""
    response = await client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] in ("healthy", "degraded")
    assert "database" in data
    assert "env_database_url_set" in data
