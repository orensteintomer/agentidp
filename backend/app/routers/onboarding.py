from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.correlation import SaasConnection
from app.models.human import Human
from app.schemas.onboarding import (
    PlatformOnboardRequest,
    SaasConnectRequest,
    SaasConnectionResponse,
)

router = APIRouter(prefix="/onboard")

VALID_PLATFORM_TYPES = {"cursor", "n8n", "aws_bedrock", "gcp_vertex"}


@router.post("/platform", status_code=201)
def onboard_platform(request: PlatformOnboardRequest, db: Session = Depends(get_db)):
    """Register a platform for a human. For MVP, just validate and return success."""
    human = db.query(Human).filter(Human.id == request.human_id).first()
    if not human:
        raise HTTPException(status_code=404, detail="Human not found")

    if request.platform_type not in VALID_PLATFORM_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid platform_type '{request.platform_type}'. "
            f"Must be one of: {', '.join(sorted(VALID_PLATFORM_TYPES))}",
        )

    return {
        "status": "ok",
        "platform": request.platform_type,
        "human_id": request.human_id,
    }


@router.post("/saas", response_model=SaasConnectionResponse, status_code=201)
def connect_saas(request: SaasConnectRequest, db: Session = Depends(get_db)):
    """Connect a SaaS tool for audit log monitoring."""
    human = db.query(Human).filter(Human.id == request.human_id).first()
    if not human:
        raise HTTPException(status_code=404, detail="Human not found")

    connection = SaasConnection(
        human_id=request.human_id,
        saas_type=request.saas_type,
        saas_username=request.saas_username,
        config=request.config,
    )
    db.add(connection)
    db.commit()
    db.refresh(connection)
    return connection


@router.get("/connections/{human_id}", response_model=list[SaasConnectionResponse])
def list_connections(human_id: str, db: Session = Depends(get_db)):
    """List all SaaS connections for a human."""
    human = db.query(Human).filter(Human.id == human_id).first()
    if not human:
        raise HTTPException(status_code=404, detail="Human not found")
    return human.saas_connections
