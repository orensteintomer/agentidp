from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.detection import Detection
from app.schemas.detection import (
    DetectionResponse,
    DetectionStatsResponse,
    DetectionUpdate,
)

router = APIRouter(prefix="/detections")


@router.get("/stats", response_model=DetectionStatsResponse)
def get_detection_stats(
    db: Session = Depends(get_db),
) -> DetectionStatsResponse:
    """Return summary statistics for all detections."""
    detections = db.query(Detection).all()

    by_severity: dict[str, int] = {}
    by_type: dict[str, int] = {}
    by_status: dict[str, int] = {}

    for d in detections:
        by_severity[d.severity] = by_severity.get(d.severity, 0) + 1
        by_type[d.detection_type] = by_type.get(d.detection_type, 0) + 1
        by_status[d.status] = by_status.get(d.status, 0) + 1

    return DetectionStatsResponse(
        total=len(detections),
        by_severity=by_severity,
        by_type=by_type,
        by_status=by_status,
    )


@router.get("/", response_model=list[DetectionResponse])
def list_detections(
    severity: str | None = Query(None, description="Filter by severity level"),
    status: str | None = Query(None, description="Filter by status"),
    human_id: str | None = Query(None, description="Filter by human ID"),
    saas_type: str | None = Query(None, description="Filter by SaaS type"),
    db: Session = Depends(get_db),
) -> list[DetectionResponse]:
    """List all detections with optional filters."""
    query = db.query(Detection)

    if severity:
        query = query.filter(Detection.severity == severity)
    if status:
        query = query.filter(Detection.status == status)
    if human_id:
        query = query.filter(Detection.human_id == human_id)
    if saas_type:
        query = query.filter(Detection.saas_type == saas_type)

    query = query.order_by(Detection.detected_at.desc())
    detections = query.all()
    return [DetectionResponse.model_validate(d) for d in detections]


@router.get("/{detection_id}", response_model=DetectionResponse)
def get_detection(
    detection_id: str,
    db: Session = Depends(get_db),
) -> DetectionResponse:
    """Return a single detection by ID."""
    detection = db.query(Detection).filter(Detection.id == detection_id).first()
    if detection is None:
        raise HTTPException(status_code=404, detail="Detection not found")
    return DetectionResponse.model_validate(detection)


@router.put("/{detection_id}", response_model=DetectionResponse)
def update_detection(
    detection_id: str,
    payload: DetectionUpdate,
    db: Session = Depends(get_db),
) -> DetectionResponse:
    """Update a detection's status or resolution flag."""
    detection = db.query(Detection).filter(Detection.id == detection_id).first()
    if detection is None:
        raise HTTPException(status_code=404, detail="Detection not found")

    if payload.status is not None:
        detection.status = payload.status
    if payload.is_resolved is not None:
        detection.is_resolved = payload.is_resolved
        if payload.is_resolved:
            detection.resolved_at = datetime.utcnow()

    db.commit()
    db.refresh(detection)
    return DetectionResponse.model_validate(detection)
