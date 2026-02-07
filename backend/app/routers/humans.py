from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.agent import Agent
from app.models.human import Human
from app.schemas.agent import AgentRegisterResponse
from app.schemas.human import (
    HumanCreateRequest,
    HumanResponse,
    HumanWithAgentsResponse,
)

router = APIRouter(prefix="/humans")


@router.get("/", response_model=list[HumanResponse])
def list_humans(db: Session = Depends(get_db)):
    """List all humans with agent counts."""
    humans = db.query(Human).all()
    return [
        HumanResponse(
            id=h.id,
            name=h.name,
            email=h.email,
            organization=h.organization,
            created_at=h.created_at,
            agent_count=len(h.agents),
        )
        for h in humans
    ]


@router.post("/", response_model=HumanResponse, status_code=201)
def create_human(request: HumanCreateRequest, db: Session = Depends(get_db)):
    """Create a new human."""
    human = Human(
        name=request.name,
        email=request.email,
        organization=request.organization,
    )
    db.add(human)
    db.commit()
    db.refresh(human)
    return HumanResponse(
        id=human.id,
        name=human.name,
        email=human.email,
        organization=human.organization,
        created_at=human.created_at,
        agent_count=0,
    )


@router.get("/{human_id}", response_model=HumanWithAgentsResponse)
def get_human(human_id: str, db: Session = Depends(get_db)):
    """Get human with all their agents."""
    human = db.query(Human).filter(Human.id == human_id).first()
    if not human:
        raise HTTPException(status_code=404, detail="Human not found")
    return HumanWithAgentsResponse(
        id=human.id,
        name=human.name,
        email=human.email,
        organization=human.organization,
        created_at=human.created_at,
        agent_count=len(human.agents),
        agents=human.agents,
    )


@router.get("/{human_id}/agents", response_model=list[AgentRegisterResponse])
def get_human_agents(human_id: str, db: Session = Depends(get_db)):
    """Get all agents for a human."""
    human = db.query(Human).filter(Human.id == human_id).first()
    if not human:
        raise HTTPException(status_code=404, detail="Human not found")
    return [
        AgentRegisterResponse(
            id=a.id,
            human_id=a.human_id,
            platform=a.platform,
            purpose=a.purpose,
            model=a.model,
            workspace=a.workspace,
            status=a.status,
            created_at=a.created_at,
            action_count=len(a.actions),
        )
        for a in human.agents
    ]
