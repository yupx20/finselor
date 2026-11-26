"""Finselor API — FastAPI application entry point."""

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import app.models  # noqa: F401
from app.api.v1.ai_advisor import router as ai_advisor_router
from app.api.v1.auth import router as auth_router
from app.api.v1.categories import router as categories_router
from app.api.v1.dashboard import router as dashboard_router
from app.api.v1.export import router as export_router
from app.api.v1.savings import router as savings_router
from app.api.v1.transactions import router as transactions_router
from app.core.config import get_settings
from app.core.database import check_db_connection, ensure_db_ready, get_db

settings = get_settings()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan: best-effort schema verification on startup."""
    logger.info("Starting Finselor API...")
    if get_db not in app.dependency_overrides:
        try:
            await ensure_db_ready()
            logger.info("Database tables and master categories verified")
        except Exception as exc:
            logger.warning("Startup DB initialization deferred: %s", exc)
    yield
    logger.info("Shutting down Finselor API...")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Personal finance management with AI-powered investment advice",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_V1_PREFIX = "/api/v1"
app.include_router(auth_router, prefix=API_V1_PREFIX)
app.include_router(categories_router, prefix=API_V1_PREFIX)
app.include_router(transactions_router, prefix=API_V1_PREFIX)
app.include_router(dashboard_router, prefix=API_V1_PREFIX)
app.include_router(savings_router, prefix=API_V1_PREFIX)
app.include_router(ai_advisor_router, prefix=API_V1_PREFIX)
app.include_router(export_router, prefix=API_V1_PREFIX)


@app.get("/")
async def root():
    """Root endpoint so visiting the deployment base URL returns service info."""
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "health": "/health",
        "docs": "/docs",
    }


@app.get("/health")
async def health_check():
    """Health check endpoint with non-fatal database status."""
    db_ok, db_detail = await check_db_connection()
    return {
        "status": "healthy" if db_ok else "degraded",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "database": db_detail,
        "env_database_url_set": bool(os.getenv("DATABASE_URL")),
    }
