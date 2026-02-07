from __future__ import annotations

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class AttackScenario(Base):
    """A potential attack scenario that an agent could execute."""

    __tablename__ = "attack_scenarios"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, default=lambda: str(uuid4())
    )
    human_id: Mapped[str] = mapped_column(
        String, ForeignKey("humans.id"), nullable=False
    )
    agent_id: Mapped[str | None] = mapped_column(
        String, ForeignKey("agents.id"), nullable=True
    )
    saas_type: Mapped[str] = mapped_column(String, nullable=False)

    # Scenario details
    title: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    attack_vector: Mapped[str] = mapped_column(String, nullable=False)
    # Types: "data_exfiltration", "privilege_escalation", "data_destruction",
    #        "lateral_movement", "credential_theft", "supply_chain"

    severity: Mapped[str] = mapped_column(String, nullable=False)
    # Severity levels: "critical", "high", "medium", "low"
    likelihood: Mapped[str] = mapped_column(String, nullable=False)
    # Likelihood: "very_likely", "likely", "possible", "unlikely"
    impact_score: Mapped[float] = mapped_column(Float, nullable=False)
    # Scale: 0-10

    # What could happen
    attack_steps: Mapped[str] = mapped_column(Text, nullable=False)
    # JSON array of step descriptions
    affected_resources: Mapped[str] = mapped_column(Text, nullable=False)
    # JSON array of resources

    # How to fix
    suggested_fix: Mapped[str] = mapped_column(Text, nullable=False)
    fix_complexity: Mapped[str] = mapped_column(String, nullable=False)
    # Complexity: "easy", "moderate", "complex"

    is_mitigated: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow
    )

    # Relationships
    human: Mapped[Human] = relationship("Human", backref="attack_scenarios")
    agent: Mapped[Agent | None] = relationship(
        "Agent", backref="attack_scenarios"
    )
