from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class BehavioralFingerprintResponse(BaseModel):
    """Behavioral fingerprint for a human."""

    id: str
    human_id: str
    saas_usage_summary: dict | None = None
    active_hours: dict | None = None
    common_actions: list[str] | None = None
    risk_score: float
    last_updated: datetime

    model_config = ConfigDict(from_attributes=True)


class PolicyRuleResponse(BaseModel):
    """Policy rule response."""

    id: str
    human_id: str | None = None
    name: str
    description: str | None = None
    rule_type: str
    saas_type: str | None = None
    condition: str
    severity: str
    is_enabled: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PolicyRuleCreate(BaseModel):
    """Request body to create a new policy rule."""

    human_id: str | None = None
    name: str
    description: str | None = None
    rule_type: str = "deny"
    saas_type: str | None = None
    condition: str
    severity: str = "medium"


class PolicyRuleUpdate(BaseModel):
    """Request body to update an existing policy rule."""

    name: str | None = None
    description: str | None = None
    rule_type: str | None = None
    condition: str | None = None
    severity: str | None = None
    is_enabled: bool | None = None
