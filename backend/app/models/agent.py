from __future__ import annotations

from datetime import datetime
from uuid import uuid4

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Agent(Base):
    __tablename__ = "agents"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, default=lambda: str(uuid4())
    )
    human_id: Mapped[str] = mapped_column(
        String, ForeignKey("humans.id"), nullable=False
    )
    platform: Mapped[str] = mapped_column(String, nullable=False)
    purpose: Mapped[str | None] = mapped_column(String, nullable=True)
    model: Mapped[str | None] = mapped_column(String, nullable=True)
    workspace: Mapped[str | None] = mapped_column(String, nullable=True)
    status: Mapped[str] = mapped_column(String, default="active")
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow
    )
    last_active_at: Mapped[datetime | None] = mapped_column(
        DateTime, nullable=True
    )

    # Relationships
    human: Mapped[Human] = relationship("Human", back_populates="agents")
    actions: Mapped[list[AgentAction]] = relationship(
        "AgentAction", back_populates="agent", cascade="all, delete-orphan"
    )


class AgentAction(Base):
    __tablename__ = "agent_actions"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, default=lambda: str(uuid4())
    )
    agent_id: Mapped[str] = mapped_column(
        String, ForeignKey("agents.id"), nullable=False
    )
    action_type: Mapped[str] = mapped_column(String, nullable=False)
    tool_name: Mapped[str | None] = mapped_column(String, nullable=True)
    mcp_server: Mapped[str | None] = mapped_column(String, nullable=True)
    parameters: Mapped[str | None] = mapped_column(Text, nullable=True)
    raw_intent: Mapped[str | None] = mapped_column(Text, nullable=True)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=datetime.utcnow
    )

    # Relationships
    agent: Mapped[Agent] = relationship("Agent", back_populates="actions")
    correlation: Mapped[CorrelatedAction | None] = relationship(
        "CorrelatedAction", back_populates="agent_action", uselist=False
    )
