"""Cursor hooks API endpoints.

These endpoints receive payloads from Cursor IDE hooks (sessionStart,
postToolUse, afterMCPExecution, sessionEnd) and translate them into
AgentIDP agent registrations and action logs.

Key design decisions:
- Humans are auto-created from user_email (no pre-registration needed).
- conversation_id from Cursor is used as the agent ID (idempotent).
- All endpoints fail-open: errors return 200 to never block the IDE.
"""

from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.agent import Agent, AgentAction
from app.models.human import Human

router = APIRouter(prefix="/hooks")


# ── Request schemas ───────────────────────────────────────────────────


class SessionStartRequest(BaseModel):
    """Payload from the sessionStart hook."""

    model_config = ConfigDict(protected_namespaces=())

    conversation_id: str
    user_email: str
    model: str | None = None
    workspace: str | None = None
    platform: str = "cursor"


class ToolUseRequest(BaseModel):
    """Payload from postToolUse / afterMCPExecution hooks."""

    conversation_id: str
    action_type: str = "tool_call"
    tool_name: str | None = None
    mcp_server: str | None = None
    parameters: str | None = None
    tool_output: str | None = None
    duration_ms: int | None = None
    hook_event: str | None = None


class PromptCaptureRequest(BaseModel):
    """Payload from the beforeSubmitPrompt hook (first prompt → purpose)."""

    conversation_id: str
    prompt: str


class SessionEndRequest(BaseModel):
    """Payload from the sessionEnd hook."""

    conversation_id: str


# ── Response schemas ──────────────────────────────────────────────────


class SessionStartResponse(BaseModel):
    """Returned to the hook script so it can inject context."""

    agent_id: str
    human_id: str
    status: str = "ok"


class HookAckResponse(BaseModel):
    """Simple acknowledgement."""

    status: str = "ok"


# ── Helpers ───────────────────────────────────────────────────────────


def _get_or_create_human(db: Session, email: str) -> Human:
    """Find a human by email or auto-create one."""
    human = db.query(Human).filter(Human.email == email).first()
    if human:
        return human

    # Derive a display name from the email (e.g. "tomer@acme.com" → "Tomer")
    local_part = email.split("@")[0]
    name = local_part.replace(".", " ").replace("_", " ").replace("-", " ").title()

    human = Human(name=name, email=email)
    db.add(human)
    db.commit()
    db.refresh(human)
    return human


def _get_or_create_agent(
    db: Session,
    conversation_id: str,
    human_id: str,
    platform: str,
    model: str | None,
    workspace: str | None,
) -> Agent:
    """Find an agent by conversation_id or create one (idempotent)."""
    agent = db.get(Agent, conversation_id)
    if agent:
        return agent

    agent = Agent(
        id=conversation_id,
        human_id=human_id,
        platform=platform,
        purpose=None,
        model=model,
        workspace=workspace,
    )
    db.add(agent)
    db.commit()
    db.refresh(agent)
    return agent


# ── Endpoints ─────────────────────────────────────────────────────────


@router.post("/session-start", response_model=SessionStartResponse)
def hook_session_start(
    request: SessionStartRequest,
    db: Session = Depends(get_db),
) -> SessionStartResponse:
    """Handle Cursor sessionStart hook.

    Auto-creates the human from user_email if needed, then registers the
    agent using conversation_id as its ID.  Returns the agent_id so the
    hook script can inject it as context.
    """
    human = _get_or_create_human(db, request.user_email)
    agent = _get_or_create_agent(
        db,
        conversation_id=request.conversation_id,
        human_id=human.id,
        platform=request.platform,
        model=request.model,
        workspace=request.workspace,
    )
    return SessionStartResponse(agent_id=agent.id, human_id=human.id)


@router.post("/tool-use", response_model=HookAckResponse)
def hook_tool_use(
    request: ToolUseRequest,
    db: Session = Depends(get_db),
) -> HookAckResponse:
    """Handle Cursor postToolUse / afterMCPExecution hooks.

    Logs the action against the agent identified by conversation_id.
    If the agent doesn't exist yet (race condition — sessionStart hasn't
    completed), the action is silently dropped.
    """
    agent = db.get(Agent, request.conversation_id)
    if agent is None:
        # Agent not registered yet — drop silently
        return HookAckResponse(status="agent_not_found")

    action = AgentAction(
        agent_id=agent.id,
        action_type=request.action_type,
        tool_name=request.tool_name,
        mcp_server=request.mcp_server,
        parameters=request.parameters,
        raw_intent=request.tool_output,
        timestamp=datetime.utcnow(),
    )
    db.add(action)

    agent.last_active_at = datetime.utcnow()

    db.commit()
    return HookAckResponse()


@router.post("/prompt-capture", response_model=HookAckResponse)
def hook_prompt_capture(
    request: PromptCaptureRequest,
    db: Session = Depends(get_db),
) -> HookAckResponse:
    """Handle Cursor beforeSubmitPrompt hook.

    Captures the first user prompt as the agent's purpose.  Only sets the
    purpose if it hasn't been set yet (first message in the conversation).
    """
    agent = db.get(Agent, request.conversation_id)
    if agent is None:
        return HookAckResponse(status="agent_not_found")

    if agent.purpose is None:
        # Truncate to a reasonable length for display
        agent.purpose = request.prompt[:200]
        db.commit()

    return HookAckResponse()


@router.post("/session-end", response_model=HookAckResponse)
def hook_session_end(
    request: SessionEndRequest,
    db: Session = Depends(get_db),
) -> HookAckResponse:
    """Handle Cursor sessionEnd hook.  Marks the agent as inactive."""
    agent = db.get(Agent, request.conversation_id)
    if agent is None:
        return HookAckResponse(status="agent_not_found")

    agent.status = "inactive"
    agent.last_active_at = datetime.utcnow()
    db.commit()
    return HookAckResponse()
