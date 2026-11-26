"""Shared test fixtures — single-session SQLite testing for FastAPI."""

import os
import sqlite3
import uuid
from datetime import datetime, timezone
from typing import AsyncGenerator

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.api.deps import get_current_user
from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import app
from app.models.user import User

sqlite3.register_adapter(uuid.UUID, lambda u: str(u))
sqlite3.register_converter("UUID", lambda b: uuid.UUID(b.decode()))

TEST_DB_PATH = os.path.join(os.path.dirname(__file__), "test_finselor.db")
TEST_DB_URL = f"sqlite+aiosqlite:///{TEST_DB_PATH}"

test_engine = create_async_engine(
    TEST_DB_URL,
    echo=False,
    connect_args={"check_same_thread": False},
)

TEST_USER_ID = uuid.UUID("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee")
TEST_USER_HASH = hash_password("testpass123")

_test_user_obj = User(
    id=TEST_USER_ID,
    full_name="Test User",
    email="test@finselor.com",
    password_hash=TEST_USER_HASH,
    risk_profile="Moderate",
)


async def _override_get_current_user() -> User:
    """Return a pre-built test user — bypasses JWT and DB lookup."""
    return _test_user_obj


@pytest_asyncio.fixture(autouse=True)
async def db_session():
    """Create tables, seed data, and provide a single shared session per test."""
    for suffix in ["", "-wal", "-shm"]:
        path = TEST_DB_PATH + suffix
        if os.path.exists(path):
            try:
                os.remove(path)
            except OSError:
                pass

    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    connection = await test_engine.connect()
    transaction = await connection.begin()
    session = AsyncSession(bind=connection, expire_on_commit=False)

    now = datetime.now(timezone.utc).isoformat()
    await session.execute(
        text(
            "INSERT INTO users (id, full_name, email, password_hash, risk_profile, created_at) "
            "VALUES (:id, :name, :email, :pw, :risk, :created)"
        ),
        {
            "id": str(TEST_USER_ID),
            "name": "Test User",
            "email": "test@finselor.com",
            "pw": TEST_USER_HASH,
            "risk": "Moderate",
            "created": now,
        },
    )

    for cat_id, name, trx_type in [
        (1, "Salary", "INCOME"),
        (2, "Freelance", "INCOME"),
        (3, "Food & Drink", "EXPENSE"),
        (4, "Transport", "EXPENSE"),
        (5, "Entertainment", "EXPENSE"),
    ]:
        await session.execute(
            text("INSERT INTO categories (id, name, trx_type) VALUES (:id, :name, :type)"),
            {"id": cat_id, "name": name, "type": trx_type},
        )

    await session.flush()

    async def _shared_get_db() -> AsyncGenerator[AsyncSession, None]:
        yield session
        await session.flush()

    app.dependency_overrides[get_db] = _shared_get_db
    app.dependency_overrides[get_current_user] = _override_get_current_user

    yield session

    await transaction.rollback()
    await connection.close()
    await test_engine.dispose()
    for suffix in ["", "-wal", "-shm"]:
        path = TEST_DB_PATH + suffix
        if os.path.exists(path):
            try:
                os.remove(path)
            except OSError:
                pass


@pytest_asyncio.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest_asyncio.fixture
async def auth_test_client() -> AsyncGenerator[AsyncClient, None]:
    """Client WITHOUT the get_current_user override."""
    saved = app.dependency_overrides.pop(get_current_user, None)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    if saved is not None:
        app.dependency_overrides[get_current_user] = saved


TEST_USER = {
    "full_name": "Test User",
    "email": "test@finselor.com",
    "password": "testpass123",
    "risk_profile": "Moderate",
}
