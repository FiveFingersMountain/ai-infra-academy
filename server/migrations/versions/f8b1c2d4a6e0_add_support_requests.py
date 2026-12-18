"""Store support requests and merchant refund references."""

import sqlalchemy as sa
from alembic import op

revision = "f8b1c2d4a6e0"
down_revision = "f6c0091b34aa"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("refund_reference", sa.String(96), nullable=True))
    op.create_table(
        "support_requests",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("topic", sa.String(20), nullable=False),
        sa.Column("course", sa.String(64), nullable=False),
        sa.Column("audience", sa.String(8), nullable=False),
        sa.Column("contact", sa.String(160), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("handled_at", sa.DateTime(), nullable=True),
    )
    for column in ("contact", "created_at", "handled_at"):
        op.create_index(f"ix_support_requests_{column}", "support_requests", [column])


def downgrade() -> None:
    op.drop_table("support_requests")
    op.drop_column("orders", "refund_reference")
