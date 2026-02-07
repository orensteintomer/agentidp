from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.agent import AgentRegisterResponse


class HumanCreateRequest(BaseModel):
    """Request body to create a new human record."""

    name: str
    email: str
    organization: str | None = None


class HumanResponse(BaseModel):
    """Human record response."""

    id: str
    name: str
    email: str
    organization: str | None
    created_at: datetime
    agent_count: int = 0

    model_config = ConfigDict(from_attributes=True)


class HumanWithAgentsResponse(HumanResponse):
    """Human record response including associated agents."""

    agents: list[AgentRegisterResponse] = []
