from datetime import datetime

from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, ForeignKey, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func

from app.db.base import Base


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        Index("uq_users_normalized_email", text("lower(trim(email))"), unique=True),
        CheckConstraint("tutorial_status IN ('NOT_STARTED', 'IN_PROGRESS', 'SKIPPED', 'COMPLETED')", name="ck_users_tutorial_status"),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    full_name: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False,
    )

    github_id: Mapped[int | None] = mapped_column(
        BigInteger,
        unique=True,
        nullable=True,
        index=True,
    )

    is_suspended: Mapped[bool] = mapped_column(Boolean, server_default=text("false"), default=False)
    password_superadmin: Mapped[bool] = mapped_column(Boolean, server_default=text("false"), default=False)
    session_version: Mapped[int] = mapped_column(server_default="0", default=0)

    github_login: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    github_avatar_url: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    auth_provider: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
        default='email',
        server_default='email',
    )

    onboarding_tenant_id: Mapped[int | None] = mapped_column(
        ForeignKey("tenants.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    onboarding_prompt_shown_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    tutorial_status: Mapped[str] = mapped_column(String(20), nullable=False, default="NOT_STARTED", server_default="NOT_STARTED")


    hashed_password: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    # 👇 Add these new fields here
    is_verified: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    verification_token: Mapped[str | None] = mapped_column(
        String(255),
        unique=True,
        nullable=True,
    )

    verification_token_expiry: Mapped[datetime | None] = mapped_column(
    DateTime(timezone=True),
    nullable=True,
    )

    reset_password_token: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    reset_password_expiry: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )
