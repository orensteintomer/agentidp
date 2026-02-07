from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict

# Shared config that disables Pydantic v2's "model_" protected namespace
# so we can use "model" as a field name (the LLM model).
_SHARED_CONFIG = ConfigDict(from_attributes=True, protected_namespaces=())


class AgentRegisterRequest(BaseModel):
    """Request body to register a new agent."""

    human_id: str
    platform: str
    purpose: str | None = None


class AgentRegisterResponse(BaseModel):
    """Response after successfully registering an agent."""

    id: str
    human_id: str
    platform: str
    purpose: str | None
    model: str | None = None
    workspace: str | None = None
    status: str = "active"
    created_at: datetime
    action_count: int = 0

    model_config = _SHARED_CONFIG


class ActionLogRequest(BaseModel):
    """Request body to log an agent action."""

    action_type: str
    tool_name: str | None = None
    mcp_server: str | None = None
    parameters: str | None = None
    raw_intent: str | None = None
    timestamp: datetime | None = None


class ActionLogResponse(BaseModel):
    """Response after logging an agent action."""

    id: str
    agent_id: str
    action_type: str
    tool_name: str | None
    mcp_server: str | None
    raw_intent: str | None = None
    parameters: str | None = None
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)


class AgentDetailResponse(BaseModel):
    """Detailed agent information including action count."""

    id: str
    human_id: str
    platform: str
    purpose: str | None
    model: str | None = None
    workspace: str | None = None
    status: str
    created_at: datetime
    last_active_at: datetime | None
    action_count: int

    model_config = _SHARED_CONFIG
