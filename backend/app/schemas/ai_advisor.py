"""Pydantic schemas for AI advisor endpoints."""

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, Field


class AIAdvisorRequest(BaseModel):
    """Optional overrides for generating an AI investment recommendation."""
    risk_profile: Optional[str] = Field(
        default=None, pattern="^(Conservative|Moderate|Aggressive)$"
    )
    month: Optional[int] = Field(default=None, ge=1, le=12)
    year: Optional[int] = Field(default=None, ge=2000, le=2100)


class AIAllocation(BaseModel):
    """Schema for a single asset allocation recommendation."""
    asset_class: str
    percentage: float
    amount: Decimal
    rationale: str


class AIAdvisorResponse(BaseModel):
    """Schema for AI advisor recommendation response."""
    surplus_basis: Decimal
    risk_profile: str
    allocations: list[AIAllocation]
    market_analysis: str
    risk_notes: str
    disclaimer: str


class AILogResponse(BaseModel):
    """Schema for AI recommendation log entry."""
    id: uuid.UUID
    surplus_basis: Decimal
    raw_response: dict
    generated_at: datetime

    model_config = {"from_attributes": True}
