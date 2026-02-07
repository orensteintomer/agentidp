from __future__ import annotations

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from app.database import Base


class BehavioralFingerprint(Base):
    """Learned behavioral pattern for a human based on SaaS usage."""

    __tablename__ = "behavioral_fingerprints"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, default=lambda: str(uuid4())
    )
    human_id: Mapped[str] = mapped_column(
        String, ForeignKey("humans.id"), nullable=False, unique=True
    )
    saas_usage_summary: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    active_hours: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    common_actions: Mapped[list | None] = mapped_column(JSON, nullable=True)
    risk_score: Mapped[float] = mapped_column(Float, default=0.0)
    last_updated: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    human: Mapped["Human"] = relationship("Human", backref="fingerprint")


class PolicyRule(Base):
    """A specific rule within a policy (per-person or org-wide)."""

    __tablename__ = "policy_rules"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, default=lambda: str(uuid4())
    )
    human_id: Mapped[str | None] = mapped_column(
        String, ForeignKey("humans.id"), nullable=True
    )
    name: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    rule_type: Mapped[str] = mapped_column(String, nullable=False)
    saas_type: Mapped[str | None] = mapped_column(String, nullable=True)
    condition: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(String, default="medium")
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    human: Mapped["Human | None"] = relationship("Human", backref="policy_rules")
