from datetime import datetime
from enum import Enum

from sqlalchemy import DateTime, ForeignKey, Integer, String, Float
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func

from app.db.base import Base

# GitHub numbers start at 1. The existing non-null column reserves 0 for snapshots.
MANUAL_REVIEW = 0


class ReviewRunStatus(str, Enum):
    PENDING = "PENDING"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    PARTIAL = "PARTIAL"
    FAILED = "FAILED"


class ReviewRun(Base):
    __tablename__ = "review_runs"

    ai_model: Mapped[str | None] = mapped_column(String(255))
    ai_tokens: Mapped[int | None] = mapped_column(Integer)
    ai_cost_usd: Mapped[float | None] = mapped_column(Float)

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    tenant_id: Mapped[int] = mapped_column(
        ForeignKey(
            "tenants.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        index=True,
    )

    repository_id: Mapped[int] = mapped_column(
        ForeignKey(
            "repositories.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        index=True,
    )

    pull_request_number: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        index=True,
    )

    commit_sha: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    status: Mapped[ReviewRunStatus] = mapped_column(
        String(20),
        nullable=False,
        default=ReviewRunStatus.PENDING.value,
        index=True,
    )

    findings_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
