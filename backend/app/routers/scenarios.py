from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.scenario import AttackScenario
from app.schemas.scenario import (
    AttackScenarioResponse,
    AttackScenarioStatsResponse,
    AttackScenarioUpdate,
)

router = APIRouter(prefix="/scenarios")


@router.get("/stats", response_model=AttackScenarioStatsResponse)
def get_scenario_stats(
    db: Session = Depends(get_db),
) -> AttackScenarioStatsResponse:
    """Return summary statistics for all attack scenarios."""
    scenarios = db.query(AttackScenario).all()

    by_severity: dict[str, int] = {}
    by_vector: dict[str, int] = {}
    by_saas: dict[str, int] = {}
    mitigated_count = 0

    for s in scenarios:
        by_severity[s.severity] = by_severity.get(s.severity, 0) + 1
        by_vector[s.attack_vector] = by_vector.get(s.attack_vector, 0) + 1
        by_saas[s.saas_type] = by_saas.get(s.saas_type, 0) + 1
        if s.is_mitigated:
            mitigated_count += 1

    return AttackScenarioStatsResponse(
        total=len(scenarios),
        by_severity=by_severity,
        by_vector=by_vector,
        by_saas=by_saas,
        mitigated_count=mitigated_count,
    )


@router.get("/", response_model=list[AttackScenarioResponse])
def list_scenarios(
    human_id: str | None = Query(None, description="Filter by human ID"),
    saas_type: str | None = Query(None, description="Filter by SaaS type"),
    severity: str | None = Query(None, description="Filter by severity level"),
    attack_vector: str | None = Query(None, description="Filter by attack vector"),
    is_mitigated: bool | None = Query(None, description="Filter by mitigation status"),
    db: Session = Depends(get_db),
) -> list[AttackScenarioResponse]:
    """List all attack scenarios with optional filters."""
    query = db.query(AttackScenario)

    if human_id:
        query = query.filter(AttackScenario.human_id == human_id)
    if saas_type:
        query = query.filter(AttackScenario.saas_type == saas_type)
    if severity:
        query = query.filter(AttackScenario.severity == severity)
    if attack_vector:
        query = query.filter(AttackScenario.attack_vector == attack_vector)
    if is_mitigated is not None:
        query = query.filter(AttackScenario.is_mitigated == is_mitigated)

    query = query.order_by(AttackScenario.impact_score.desc())
    scenarios = query.all()
    return [AttackScenarioResponse.model_validate(s) for s in scenarios]


@router.get("/{scenario_id}", response_model=AttackScenarioResponse)
def get_scenario(
    scenario_id: str,
    db: Session = Depends(get_db),
) -> AttackScenarioResponse:
    """Return a single attack scenario by ID."""
    scenario = (
        db.query(AttackScenario)
        .filter(AttackScenario.id == scenario_id)
        .first()
    )
    if scenario is None:
        raise HTTPException(status_code=404, detail="Scenario not found")
    return AttackScenarioResponse.model_validate(scenario)


@router.put("/{scenario_id}", response_model=AttackScenarioResponse)
def update_scenario(
    scenario_id: str,
    payload: AttackScenarioUpdate,
    db: Session = Depends(get_db),
) -> AttackScenarioResponse:
    """Update a scenario's mitigation status."""
    scenario = (
        db.query(AttackScenario)
        .filter(AttackScenario.id == scenario_id)
        .first()
    )
    if scenario is None:
        raise HTTPException(status_code=404, detail="Scenario not found")

    if payload.is_mitigated is not None:
        scenario.is_mitigated = payload.is_mitigated

    db.commit()
    db.refresh(scenario)
    return AttackScenarioResponse.model_validate(scenario)
