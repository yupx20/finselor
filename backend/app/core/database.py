"""Async SQLAlchemy database engine, Neon URL normalization, and session management."""

import asyncio
from collections.abc import AsyncGenerator
import os
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool

from app.core.config import get_settings

settings = get_settings()


def normalize_async_database_url(raw_url: str) -> tuple[str, dict]:
    """Normalize PostgreSQL/Neon connection strings for SQLAlchemy + asyncpg."""
    cleaned = raw_url.strip()
    if cleaned.lower().startswith("psql "):
        cleaned = cleaned[5:].strip()
    cleaned = cleaned.strip('"').strip("'")
    if cleaned.startswith("sqlite"):
        return cleaned, {}

    parsed = urlsplit(cleaned)
    scheme = parsed.scheme
    if scheme in ("postgres", "postgresql"):
        scheme = "postgresql+asyncpg"

    query_params = dict(parse_qsl(parsed.query, keep_blank_values=True))
    sslmode = query_params.pop("sslmode", "").lower()
    query_params.pop("channel_binding", None)

    connect_args: dict = {}
    hostname = (parsed.hostname or "").lower()
    is_neon = "neon.tech" in hostname
    if sslmode in ("require", "verify-ca", "verify-full", "prefer") or is_neon:
        connect_args["ssl"] = "require"

    normalized_url = urlunsplit(
        (scheme, parsed.netloc, parsed.path, urlencode(query_params), parsed.fragment)
    )
    return normalized_url, connect_args


DATABASE_URL, CONNECT_ARGS = normalize_async_database_url(settings.DATABASE_URL)
IS_SQLITE = DATABASE_URL.startswith("sqlite")
IS_SERVERLESS = bool(os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"))

engine_kwargs: dict = {
    "echo": settings.DEBUG,
    "connect_args": CONNECT_ARGS,
}

if IS_SERVERLESS and not IS_SQLITE:
    engine_kwargs["poolclass"] = NullPool
elif not IS_SQLITE:
    engine_kwargs.update(
        pool_size=10,
        max_overflow=20,
        pool_pre_ping=True,
    )

engine = create_async_engine(DATABASE_URL, **engine_kwargs)

async_session_factory = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    """Declarative base for all SQLAlchemy models."""
    pass


_db_initialized = False
_init_lock: asyncio.Lock | None = None
_init_lock_loop: asyncio.AbstractEventLoop | None = None


async def create_tables():
    """Create all tables if they do not exist."""
    import app.models  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def ensure_db_ready() -> None:
    """Idempotently verify tables & master categories once per cold start."""
    global _db_initialized, _init_lock, _init_lock_loop
    if _db_initialized:
        return

    loop = asyncio.get_running_loop()
    if _init_lock is None or _init_lock_loop is not loop:
        _init_lock = asyncio.Lock()
        _init_lock_loop = loop

    async with _init_lock:
        if _db_initialized:
            return

        from app.services.finance_service import ensure_default_categories

        await create_tables()
        async with async_session_factory() as session:
            await ensure_default_categories(session)
            await session.commit()
        _db_initialized = True


async def check_db_connection() -> tuple[bool, str]:
    """Verify database connectivity without exposing credentials."""
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return True, "connected"
    except Exception as exc:
        return False, f"{type(exc).__name__}: {exc}"


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Dependency that yields an async database session."""
    await ensure_db_ready()
    async with async_session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
