from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.agent import ActionLogResponse


class AuditLogEntryResponse(BaseModel):
    """Response representing a single audit log entry."""

    id: str
    user_identity: str
    action: str | None
    query_text: str | None
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)


class CorrelatedActionResponse(BaseModel):
    """Response representing a correlation between an agent action and an audit log."""

    id: str
    agent_action_id: str
    audit_log_id: str
    confidence_score: float
    correlation_reason: str | None

    model_config = ConfigDict(from_attributes=True)


class TimelineEntryResponse(BaseModel):
    """A single entry in an agent's correlated timeline."""

    action: ActionLogResponse
    correlation: CorrelatedActionResponse | None = None
    audit_log: AuditLogEntryResponse | None = None
