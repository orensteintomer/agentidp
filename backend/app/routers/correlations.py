from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.agent import ActionLogResponse
from app.schemas.correlation import (
    AuditLogEntryResponse,
    CorrelatedActionResponse,
    TimelineEntryResponse,
)
from app.services.correlation_service import correlate_agent_actions, get_agent_timeline

router = APIRouter(prefix="/correlations")


@router.get(
    "/agents/{agent_id}/timeline",
    response_model=list[TimelineEntryResponse],
)
def get_timeline(
    agent_id: str,
    db: Session = Depends(get_db),
) -> list[TimelineEntryResponse]:
    """Get the correlated timeline for an agent.

    Returns a list of timeline entries ordered newest-first.  Each entry
    contains the agent action and, when a match was found, the correlated
    audit-log entry together with its confidence score.
    """
    timeline = get_agent_timeline(db, agent_id)
    if timeline is None:
        raise HTTPException(status_code=404, detail="Agent not found")

    return [
        TimelineEntryResponse(
            action=ActionLogResponse.model_validate(entry["action"]),
            correlation=(
                CorrelatedActionResponse.model_validate(entry["correlation"])
                if entry["correlation"]
                else None
            ),
            audit_log=(
                AuditLogEntryResponse.model_validate(entry["audit_log"])
                if entry["audit_log"]
                else None
            ),
        )
        for entry in timeline
    ]


@router.post("/agents/{agent_id}/correlate")
def trigger_correlation(
    agent_id: str,
    db: Session = Depends(get_db),
) -> dict:
    """Trigger correlation analysis for all of an agent's actions.

    Matches each tool/MCP action against audit-log entries within a time
    window and persists high-confidence correlations.
    """
    results = correlate_agent_actions(db, agent_id)
    if results is None:
        raise HTTPException(status_code=404, detail="Agent not found")

    correlated_count = sum(1 for r in results if r.get("correlation"))
    return {"correlated_count": correlated_count, "total_actions": len(results)}
