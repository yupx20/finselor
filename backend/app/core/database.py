"""Async SQLAlchemy database engine, Neon URL normalization, and session management."""

import asyncio
import os
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool

from app.core.config import get_settings

settings = get_settings()


def normalize_async_database_url(raw_url: str) -> tuple[str, dict]:
    """Normalize PostgreSQL/Neon connection strings for SQLAlchemy + asyncpg.

    Neon Console provides URLs like:
      postgresql://user:pass@host.neon.tech/db?sslmode=require&channel_binding=require

    asyncpg requires the `postgresql+asyncpg://` driver prefix and rejects
    `sslmode` / `channel_binding` query params, expecting `ssl="require"` in
    connect_args instead.
    """
    if raw_url.startswith("sqlite"):
        return raw_url, {}

    parsed = urlsplit(raw_url.strip())
    scheme = parsed.scheme
    if scheme in ("postgres", "postgresql"):
        scheme = "postgresql+asyncpg"

    query_params = dict(parse_qsl(parsed.query, keep_blank_values=True))
    sslmode = query_params.pop("sslmode", "").lower()
    query_params.pop("channel_binding", None)

    connect_args: dict = {}
    hostname = (parsed.hostname or "").lower()
    if sslmode in ("require", "verify-ca", "verify-full", "prefer") or "neon.tech" in hostname:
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
    # Avoid holding open connection pools across frozen serverless invocations.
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


async def get_db():
    """Dependency that yields an async database session."""
    async with async_session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def create_tables():
    """Create all tables if they do not exist."""
    import app.models  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


_init_lock = asyncio.Lock()
_db_initialized = False


async def ensure_db_ready() -> None:
    """Idempotently verify tables & master categories once per cold start."""
    global _db_initialized
    if _db_initialized:
        return

    async with _init_lock:
        if _db_initialized:
            return
        from app.services.finance_service import ensure_default_categories

        await create_tables()
        async with async_session_factory() as session:
            await ensure_default_categories(session)
            await session.commit()
        _db_initialized = True
