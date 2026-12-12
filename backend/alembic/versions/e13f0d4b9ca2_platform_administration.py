"""Platform administration, audit trail and optional PR review usage."""
from alembic import op
import sqlalchemy as sa

revision = "e13f0d4b9ca2"
down_revision = "d7e91c80aa14"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("is_suspended", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("users", sa.Column("session_version", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("tenants", sa.Column("reviews_paused", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("review_runs", sa.Column("ai_model", sa.String(255)))
    op.add_column("review_runs", sa.Column("ai_tokens", sa.Integer()))
    op.add_column("review_runs", sa.Column("ai_cost_usd", sa.Float()))
    op.create_table("admin_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("actor_id", sa.Integer(), nullable=False),
        sa.Column("action", sa.String(40), nullable=False),
        sa.Column("target_id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )


def downgrade():
    op.drop_table("admin_events")
    for column in ("ai_cost_usd", "ai_tokens", "ai_model"):
        op.drop_column("review_runs", column)
    op.drop_column("tenants", "reviews_paused")
    op.drop_column("users", "session_version")
    op.drop_column("users", "is_suspended")
