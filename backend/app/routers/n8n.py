"""n8n integration API endpoints.

Allows humans to connect their n8n instances, trigger workflow syncs,
and check connection status.
"""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.agent import Agent
from app.models.correlation import SaasConnection
from app.models.human import Human
from app.services.n8n_service import sync_n8n_agents

router = APIRouter(prefix="/n8n")


# ── Request / response schemas ────────────────────────────────────────


class N8nConnectRequest(BaseModel):
    """Credentials needed to connect an n8n instance."""

    human_id: str
    instance_url: str  # e.g. "https://n8n.acme.com"
    api_key: str


# ── Endpoints ─────────────────────────────────────────────────────────


@router.post("/connect")
def connect_n8n(
    request: N8nConnectRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Register an n8n instance for a human.

    Validates that the human exists, then stores the connection details as
    a SaasConnection with saas_type="n8n".
    """
    human = db.query(Human).filter(Human.id == request.human_id).first()
    if not human:
        raise HTTPException(status_code=404, detail="Human not found")

    connection = SaasConnection(
        human_id=request.human_id,
        saas_type="n8n",
        saas_username=None,
        config=json.dumps(
            {"instance_url": request.instance_url, "api_key": request.api_key}
        ),
    )
    db.add(connection)
    db.commit()
    db.refresh(connection)

    return {
        "status": "ok",
        "connection_id": connection.id,
        "human_id": request.human_id,
    }


@router.post("/sync/{human_id}")
def sync_n8n(
    human_id: str,
    db: Session = Depends(get_db),
) -> dict:
    """Trigger a workflow sync for a human's n8n instance.

    Looks up the stored n8n SaasConnection, extracts credentials, and
    delegates to n8n_service.sync_n8n_agents.
    """
    connection = (
        db.query(SaasConnection)
        .filter(
            SaasConnection.human_id == human_id,
            SaasConnection.saas_type == "n8n",
        )
        .first()
    )
    if not connection:
        raise HTTPException(
            status_code=404, detail="n8n connection not found for this human"
        )

    config = json.loads(connection.config)
    instance_url: str = config["instance_url"]
    api_key: str = config["api_key"]

    summary = sync_n8n_agents(db, human_id, instance_url, api_key)
    return summary


@router.get("/status/{human_id}")
def n8n_status(
    human_id: str,
    db: Session = Depends(get_db),
) -> dict:
    """Check whether a human has a connected n8n instance.

    Returns connectivity flag, instance URL, workflow count, and
    last-synced timestamp.
    """
    connection = (
        db.query(SaasConnection)
        .filter(
            SaasConnection.human_id == human_id,
            SaasConnection.saas_type == "n8n",
        )
        .first()
    )

    if not connection:
        return {
            "connected": False,
            "instance_url": None,
            "workflows_count": 0,
            "last_synced": None,
        }

    config = json.loads(connection.config)

    workflows_count = (
        db.query(Agent)
        .filter(Agent.human_id == human_id, Agent.platform == "n8n")
        .count()
    )

    return {
        "connected": True,
        "instance_url": config.get("instance_url"),
        "workflows_count": workflows_count,
        "last_synced": (
            connection.connected_at.isoformat() if connection.connected_at else None
        ),
    }
