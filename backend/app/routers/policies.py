from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.policy import BehavioralFingerprint, PolicyRule
from app.schemas.policy import (
    BehavioralFingerprintResponse,
    PolicyRuleCreate,
    PolicyRuleResponse,
    PolicyRuleUpdate,
)

router = APIRouter(prefix="/policies")


# ---------------------------------------------------------------------------
# Behavioral Fingerprints
# ---------------------------------------------------------------------------


@router.get("/fingerprints", response_model=list[BehavioralFingerprintResponse])
def list_fingerprints(db: Session = Depends(get_db)):
    """List all behavioral fingerprints."""
    fingerprints = db.query(BehavioralFingerprint).all()
    return fingerprints


@router.get("/fingerprints/{human_id}", response_model=BehavioralFingerprintResponse)
def get_fingerprint(human_id: str, db: Session = Depends(get_db)):
    """Get the behavioral fingerprint for a specific human."""
    fingerprint = (
        db.query(BehavioralFingerprint)
        .filter(BehavioralFingerprint.human_id == human_id)
        .first()
    )
    if not fingerprint:
        raise HTTPException(
            status_code=404, detail="Fingerprint not found for this human"
        )
    return fingerprint


# ---------------------------------------------------------------------------
# Policy Rules
# ---------------------------------------------------------------------------


@router.get("/rules", response_model=list[PolicyRuleResponse])
def list_rules(
    human_id: str | None = Query(None, description="Filter by human ID"),
    org_only: bool = Query(False, description="Show only org-wide rules"),
    db: Session = Depends(get_db),
):
    """List policy rules with optional filters."""
    query = db.query(PolicyRule)
    if org_only:
        query = query.filter(PolicyRule.human_id.is_(None))
    elif human_id:
        query = query.filter(PolicyRule.human_id == human_id)
    return query.all()


@router.get("/rules/organization", response_model=list[PolicyRuleResponse])
def list_org_rules(db: Session = Depends(get_db)):
    """Get organization-wide rules only (where human_id is null)."""
    rules = db.query(PolicyRule).filter(PolicyRule.human_id.is_(None)).all()
    return rules


@router.post("/rules", response_model=PolicyRuleResponse, status_code=201)
def create_rule(request: PolicyRuleCreate, db: Session = Depends(get_db)):
    """Create a new policy rule."""
    rule = PolicyRule(
        human_id=request.human_id,
        name=request.name,
        description=request.description,
        rule_type=request.rule_type,
        saas_type=request.saas_type,
        condition=request.condition,
        severity=request.severity,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


@router.put("/rules/{rule_id}", response_model=PolicyRuleResponse)
def update_rule(
    rule_id: str, request: PolicyRuleUpdate, db: Session = Depends(get_db)
):
    """Update an existing policy rule."""
    rule = db.query(PolicyRule).filter(PolicyRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Policy rule not found")

    update_data = request.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(rule, field, value)

    db.commit()
    db.refresh(rule)
    return rule


@router.delete("/rules/{rule_id}", status_code=204)
def delete_rule(rule_id: str, db: Session = Depends(get_db)):
    """Delete a policy rule."""
    rule = db.query(PolicyRule).filter(PolicyRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Policy rule not found")
    db.delete(rule)
    db.commit()
