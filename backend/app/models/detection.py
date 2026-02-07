from __future__ import annotations

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Detection(Base):
    """An anomaly detection finding."""

    __tablename__ = "detections"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, default=lambda: str(uuid4())
    )
    human_id: Mapped[str] = mapped_column(
        String, ForeignKey("humans.id"), nullable=False
    )
    agent_id: Mapped[str | None] = mapped_column(
        String, ForeignKey("agents.id"), nullable=True
    )
    detection_type: Mapped[str] = mapped_column(String, nullable=False)
    # Types: "unused_saas_access", "off_hours_activity", "unusual_resource",
    #        "high_volume", "destructive_operation", "privilege_escalation"
    severity: Mapped[str] = mapped_column(String, nullable=False)
    # Severity levels: "low", "medium", "high", "critical"
    title: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    saas_type: Mapped[str | None] = mapped_column(String, nullable=True)
    evidence: Mapped[str | None] = mapped_column(Text, nullable=True)
    # JSON string with supporting data
    status: Mapped[str] = mapped_column(String, default="open")
    # Statuses: "open", "investigating", "resolved", "dismissed"
    is_resolved: Mapped[bool] = mapped_column(Boolean, default=False)
    detected_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow
    )
    resolved_at: Mapped[datetime | None] = mapped_column(
        DateTime, nullable=True
    )

    # Relationships
    human: Mapped[Human] = relationship("Human", backref="detections")
    agent: Mapped[Agent | None] = relationship("Agent", backref="detections")
