from __future__ import annotations

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class SaasConnection(Base):
    __tablename__ = "saas_connections"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, default=lambda: str(uuid4())
    )
    human_id: Mapped[str] = mapped_column(
        String, ForeignKey("humans.id"), nullable=False
    )
    saas_type: Mapped[str] = mapped_column(String, nullable=False)
    config: Mapped[str | None] = mapped_column(Text, nullable=True)
    saas_username: Mapped[str | None] = mapped_column(String, nullable=True)
    connected_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    # Relationships
    human: Mapped[Human] = relationship(
        "Human", back_populates="saas_connections"
    )
    audit_logs: Mapped[list[AuditLogEntry]] = relationship(
        "AuditLogEntry", back_populates="connection", cascade="all, delete-orphan"
    )


class AuditLogEntry(Base):
    __tablename__ = "audit_log_entries"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, default=lambda: str(uuid4())
    )
    connection_id: Mapped[str] = mapped_column(
        String, ForeignKey("saas_connections.id"), nullable=False
    )
    user_identity: Mapped[str] = mapped_column(String, nullable=False)
    action: Mapped[str | None] = mapped_column(String, nullable=True)
    query_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    raw_log: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships
    connection: Mapped[SaasConnection] = relationship(
        "SaasConnection", back_populates="audit_logs"
    )
    correlation: Mapped[CorrelatedAction | None] = relationship(
        "CorrelatedAction", back_populates="audit_log", uselist=False
    )


class CorrelatedAction(Base):
    __tablename__ = "correlated_actions"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, default=lambda: str(uuid4())
    )
    agent_action_id: Mapped[str] = mapped_column(
        String, ForeignKey("agent_actions.id"), nullable=False, unique=True
    )
    audit_log_id: Mapped[str] = mapped_column(
        String, ForeignKey("audit_log_entries.id"), nullable=False, unique=True
    )
    confidence_score: Mapped[float] = mapped_column(Float, nullable=False)
    correlation_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow
    )

    # Relationships
    agent_action: Mapped[AgentAction] = relationship(
        "AgentAction", back_populates="correlation"
    )
    audit_log: Mapped[AuditLogEntry] = relationship(
        "AuditLogEntry", back_populates="correlation"
    )
