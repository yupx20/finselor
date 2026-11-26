"""Finselor API — FastAPI application entry point."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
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
from app.core.database import ensure_db_ready, get_db

settings = get_settings()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan: create tables and seed default categories."""
    logger.info("Starting Finselor API...")
    if get_db not in app.dependency_overrides:
        await ensure_db_ready()
    logger.info("Database tables and master categories verified")
    yield
    logger.info("Shutting down Finselor API...")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Personal finance management with AI-powered investment advice",
    lifespan=lifespan,
)


@app.middleware("http")
async def init_db_on_cold_start(request: Request, call_next):
    """Ensure schema and master categories exist on serverless cold starts (Vercel)."""
    if request.url.path != "/health" and get_db not in app.dependency_overrides:
        await ensure_db_ready()
    return await call_next(request)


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


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
    }
