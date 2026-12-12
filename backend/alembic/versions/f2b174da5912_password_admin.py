"""Allow explicitly provisioned administrator accounts to use password login."""
from alembic import op
import sqlalchemy as sa

revision = "f2b174da5912"
down_revision = "e13f0d4b9ca2"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("password_superadmin", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade():
    op.drop_column("users", "password_superadmin")
