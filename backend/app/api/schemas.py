"""Minimal Pydantic models for clean API contracts."""
from typing import List, Optional
from pydantic import BaseModel


class WatchlistModifyRequest(BaseModel):
    symbol: str


class HealthResponse(BaseModel):
    status: str
    version: str
    universes: dict
    angel_one_configured: bool
    session: dict
