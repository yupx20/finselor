"""Tests for Neon/PostgreSQL URL normalization."""

from app.core.database import normalize_async_database_url


def test_normalize_neon_postgresql_url():
    """Neon Console URLs are converted to asyncpg with SSL connect_args."""
    raw = (
        "postgresql://neondb_owner:secret@ep-cool-rain-123.ap-southeast-1.aws.neon.tech"
        "/neondb?sslmode=require&channel_binding=require"
    )
    url, connect_args = normalize_async_database_url(raw)
    assert url.startswith("postgresql+asyncpg://")
    assert "sslmode" not in url
    assert "channel_binding" not in url
    assert connect_args == {"ssl": "require"}


def test_normalize_postgres_scheme():
    """Legacy postgres:// scheme is promoted to postgresql+asyncpg://."""
    raw = "postgres://user:pass@localhost:5432/finselor_db"
    url, connect_args = normalize_async_database_url(raw)
    assert url == "postgresql+asyncpg://user:pass@localhost:5432/finselor_db"
    assert connect_args == {}


def test_normalize_sqlite_url():
    """SQLite URLs are left untouched."""
    raw = "sqlite+aiosqlite:///./test.db"
    url, connect_args = normalize_async_database_url(raw)
    assert url == raw
    assert connect_args == {}
