from __future__ import annotations

"""Agent identity and action logging service."""

from datetime import datetime

from sqlalchemy.orm import Session

from app.models.agent import Agent, AgentAction
from app.models.human import Human
from app.schemas.agent import ActionLogRequest, AgentRegisterRequest


def register_agent(db: Session, request: AgentRegisterRequest) -> Agent:
    """Register a new agent under an existing human.

    Creates an Agent record with a generated UUID, storing the platform and
    optional purpose.  The referenced human must already exist.

    Raises:
        ValueError: If the ``human_id`` does not match any human record.
    """
    human = db.get(Human, request.human_id)
    if human is None:
        raise ValueError(f"Human with id '{request.human_id}' not found")

    agent = Agent(
        human_id=request.human_id,
        platform=request.platform,
        purpose=request.purpose,
    )
    db.add(agent)
    db.commit()
    db.refresh(agent)
    return agent


def log_action(
    db: Session, agent_id: str, request: ActionLogRequest
) -> AgentAction:
    """Log an action performed by an agent.

    If ``request.timestamp`` is *None*, the current UTC time is used.  The
    agent's ``last_active_at`` field is updated to the action's timestamp.

    Raises:
        ValueError: If no agent with the given *agent_id* exists.
    """
    agent = db.get(Agent, agent_id)
    if agent is None:
        raise ValueError(f"Agent with id '{agent_id}' not found")

    action_ts = request.timestamp or datetime.utcnow()

    action = AgentAction(
        agent_id=agent_id,
        action_type=request.action_type,
        tool_name=request.tool_name,
        mcp_server=request.mcp_server,
        parameters=request.parameters,
        raw_intent=request.raw_intent,
        timestamp=action_ts,
    )
    db.add(action)

    agent.last_active_at = action_ts

    db.commit()
    db.refresh(action)
    return action


def get_agent_detail(db: Session, agent_id: str) -> Agent | None:
    """Return an agent by ID, or *None* if it does not exist.

    The caller can access ``agent.actions`` to derive the action count.
    """
    return db.get(Agent, agent_id)


def get_agent_actions(
    db: Session, agent_id: str, limit: int = 50
) -> list[AgentAction]:
    """Return an agent's actions ordered by timestamp descending."""
    return (
        db.query(AgentAction)
        .filter(AgentAction.agent_id == agent_id)
        .order_by(AgentAction.timestamp.desc())
        .limit(limit)
        .all()
    )
