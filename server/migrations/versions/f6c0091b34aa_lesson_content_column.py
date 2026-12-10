"""Bring migrated PostgreSQL and SQLite lesson tables in line with the ORM."""

import sqlalchemy as sa
from alembic import context, op

revision = "f6c0091b34aa"
down_revision = "e4c8a607d92b"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Some environments added the column before it had an Alembic revision.
    if not context.is_offline_mode():
        columns = sa.inspect(op.get_bind()).get_columns("lessons")
        if any(column["name"] == "content_md" for column in columns):
            return
    op.add_column("lessons", sa.Column("content_md", sa.Text(), nullable=False, server_default=""))


def downgrade() -> None:
    # The previous schema can ignore the column while retaining lesson content.
    pass
