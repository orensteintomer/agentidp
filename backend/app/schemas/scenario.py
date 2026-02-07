from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AttackScenarioResponse(BaseModel):
    """Response schema for a single attack scenario."""

    id: str
    human_id: str
    agent_id: str | None = None
    saas_type: str
    title: str
    description: str
    attack_vector: str
    severity: str
    likelihood: str
    impact_score: float
    attack_steps: str  # JSON string
    affected_resources: str  # JSON string
    suggested_fix: str
    fix_complexity: str
    is_mitigated: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AttackScenarioUpdate(BaseModel):
    """Request body to update a scenario's mitigation status."""

    is_mitigated: bool | None = None


class AttackScenarioStatsResponse(BaseModel):
    """Summary statistics for attack scenarios."""

    total: int
    by_severity: dict[str, int]
    by_vector: dict[str, int]
    by_saas: dict[str, int]
    mitigated_count: int
