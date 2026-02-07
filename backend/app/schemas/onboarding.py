from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class PlatformOnboardRequest(BaseModel):
    """Request body to onboard an agent platform."""

    platform_type: str  # cursor / n8n / aws_bedrock / gcp_vertex
    human_id: str


class SaasConnectRequest(BaseModel):
    """Request body to connect a SaaS tool for audit log monitoring."""

    human_id: str
    saas_type: str  # snowflake / salesforce / gmail
    saas_username: str
    config: str | None = None


class SaasConnectionResponse(BaseModel):
    """Response after connecting a SaaS tool."""

    id: str
    human_id: str
    saas_type: str
    saas_username: str | None
    is_active: bool
    connected_at: datetime

    model_config = ConfigDict(from_attributes=True)


class N8nOnboardRequest(BaseModel):
    """Request body for n8n platform onboarding with credentials."""

    human_id: str
    instance_url: str
    api_key: str
