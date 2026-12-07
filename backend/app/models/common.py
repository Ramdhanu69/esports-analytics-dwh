"""
Common Pydantic models for API request/response envelopes and pagination.
"""
from datetime import datetime, timezone
from typing import Any, Generic, List, Optional, TypeVar
from pydantic import BaseModel, Field

T = TypeVar("T")


class MetaEnvelope(BaseModel):
    data_origin: str = Field(default="SYNTHETIC_DEMO", description="Data provenance: SYNTHETIC_DEMO or CUSTOMER_IMPORT")
    refreshed_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat(), description="ISO timestamp of last view refresh")
    request_id: Optional[str] = Field(default=None, description="Unique trace request ID")


class ResponseEnvelope(BaseModel, Generic[T]):
    data: T
    meta: MetaEnvelope = Field(default_factory=MetaEnvelope)


class ErrorDetail(BaseModel):
    code: str = Field(..., description="Machine-readable error code")
    message: str = Field(..., description="Safe user-facing error message")
    request_id: Optional[str] = Field(default=None, description="Unique trace request ID")


class ErrorEnvelope(BaseModel):
    error: ErrorDetail


class PaginationParams(BaseModel):
    page: int = Field(default=1, ge=1, description="1-based page number")
    page_size: int = Field(default=25, ge=1, le=100, description="Items per page (max 100)")


class PaginatedData(BaseModel, Generic[T]):
    items: List[T]
    total: int = Field(..., ge=0)
    page: int = Field(..., ge=1)
    page_size: int = Field(..., ge=1, le=100)
    total_pages: int = Field(..., ge=0)
