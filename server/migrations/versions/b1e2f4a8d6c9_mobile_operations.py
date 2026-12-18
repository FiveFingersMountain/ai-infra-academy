"""Add support workflow state and a durable notification outbox."""

import sqlalchemy as sa
from alembic import op

revision = "b1e2f4a8d6c9"
down_revision = "f8b1c2d4a6e0"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("admin_users", sa.Column("token_version", sa.Integer(), server_default=sa.text("0"), nullable=False))
    op.add_column("support_requests", sa.Column(
        "status", sa.String(16), server_default="pending", nullable=False,
    ))
    op.add_column("support_requests", sa.Column(
        "revision", sa.Integer(), server_default=sa.text("0"), nullable=False,
    ))
    op.execute("UPDATE support_requests SET status = 'handled' WHERE handled_at IS NOT NULL")
    op.create_index("ix_support_requests_status", "support_requests", ["status"])
    op.create_table(
        "support_notifications",
        sa.Column("ticket_id", sa.String(36), sa.ForeignKey("support_requests.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("next_attempt_at", sa.DateTime(), nullable=False),
        sa.Column("sent_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_support_notifications_next_attempt_at", "support_notifications", ["next_attempt_at"])


def downgrade() -> None:
    op.drop_table("support_notifications")
    op.drop_index("ix_support_requests_status", table_name="support_requests")
    op.drop_column("support_requests", "revision")
    op.drop_column("support_requests", "status")
    op.drop_column("admin_users", "token_version")
