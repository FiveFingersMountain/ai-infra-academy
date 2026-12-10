"""Store production SMS login challenges across API workers."""

import sqlalchemy as sa
from alembic import op

revision = "e4c8a607d92b"
down_revision = "d4a2b8e1c6f9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "sms_login_challenges",
        sa.Column("phone", sa.String(20), primary_key=True),
        sa.Column("issued_at", sa.Integer(), nullable=False),
        sa.Column("expires_at", sa.Integer(), nullable=False),
        sa.Column("attempts_remaining", sa.Integer(), nullable=False),
        sa.Column("code_digest", sa.String(64), nullable=True),
    )


def downgrade() -> None:
    op.drop_table("sms_login_challenges")
