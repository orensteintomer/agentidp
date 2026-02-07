from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.agent import (
    ActionLogRequest,
    ActionLogResponse,
    AgentDetailResponse,
    AgentRegisterRequest,
    AgentRegisterResponse,
)
from app.services import agent_service

router = APIRouter(prefix="/agents")


@router.post("/register", response_model=AgentRegisterResponse, status_code=201)
def register_agent(
    request: AgentRegisterRequest,
    db: Session = Depends(get_db),
) -> AgentRegisterResponse:
    """Register a new AI agent under an existing human."""
    try:
        agent = agent_service.register_agent(db, request)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return AgentRegisterResponse.model_validate(agent)


@router.post(
    "/{agent_id}/actions",
    response_model=ActionLogResponse,
    status_code=201,
)
def log_agent_action(
    agent_id: str,
    request: ActionLogRequest,
    db: Session = Depends(get_db),
) -> ActionLogResponse:
    """Log an action performed by the specified agent."""
    try:
        action = agent_service.log_action(db, agent_id, request)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return ActionLogResponse.model_validate(action)


@router.get("/{agent_id}", response_model=AgentDetailResponse)
def get_agent(
    agent_id: str,
    db: Session = Depends(get_db),
) -> AgentDetailResponse:
    """Return detailed information for a single agent."""
    agent = agent_service.get_agent_detail(db, agent_id)
    if agent is None:
        raise HTTPException(status_code=404, detail="Agent not found")
    return AgentDetailResponse(
        id=agent.id,
        human_id=agent.human_id,
        platform=agent.platform,
        purpose=agent.purpose,
        model=agent.model,
        workspace=agent.workspace,
        status=agent.status,
        created_at=agent.created_at,
        last_active_at=agent.last_active_at,
        action_count=len(agent.actions),
    )
