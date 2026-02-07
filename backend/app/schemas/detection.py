from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class DetectionResponse(BaseModel):
    """Response schema for a single detection."""

    id: str
    human_id: str
    agent_id: str | None = None
    detection_type: str
    severity: str
    title: str
    description: str
    saas_type: str | None = None
    evidence: str | None = None
    status: str
    is_resolved: bool
    detected_at: datetime
    resolved_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class DetectionUpdate(BaseModel):
    """Request body to update a detection's status."""

    status: str | None = None
    is_resolved: bool | None = None


class DetectionStatsResponse(BaseModel):
    """Summary statistics for detections."""

    total: int
    by_severity: dict[str, int]
    by_type: dict[str, int]
    by_status: dict[str, int]
