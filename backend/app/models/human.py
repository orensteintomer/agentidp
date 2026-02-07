from __future__ import annotations

from datetime import datetime
from uuid import uuid4

from sqlalchemy import DateTime, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Human(Base):
    __tablename__ = "humans"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, default=lambda: str(uuid4())
    )
    name: Mapped[str] = mapped_column(String, nullable=False)
    email: Mapped[str] = mapped_column(String, nullable=False, unique=True)
    organization: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow
    )

    # Relationships
    agents: Mapped[list[Agent]] = relationship(
        "Agent", back_populates="human", cascade="all, delete-orphan"
    )
    saas_connections: Mapped[list[SaasConnection]] = relationship(
        "SaasConnection", back_populates="human", cascade="all, delete-orphan"
    )
