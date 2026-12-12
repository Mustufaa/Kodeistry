"""Limit automatic reviews to an optional workspace list of repository IDs."""
from alembic import op
import sqlalchemy as sa

revision = "d7e91c80aa14"
down_revision = "cd53ea42f803"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("tenants", sa.Column("review_repository_ids", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("tenants", "review_repository_ids")
