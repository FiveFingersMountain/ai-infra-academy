"""add scheduler lease singleton

Revision ID: d4a2b8e1c6f9
Revises: c3f1a9d2b7e4
Create Date: 2026-11-13

调度器单例租约表：防多 worker/多容器重复计费。持有者每个 tick 续租，
崩溃后租约到期由其他进程接管（见 app/services/workspaces.py 的
_acquire_scheduler_lease）。
"""

from alembic import op
import sqlalchemy as sa


revision = 'd4a2b8e1c6f9'
down_revision = 'c3f1a9d2b7e4'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'scheduler_lease',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('owner', sa.String(length=128), nullable=False),
        sa.Column('expires_at', sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint('id'),
    )
    # 预置唯一的租约行（id=1），调度器直接读/续租
    op.execute("INSERT INTO scheduler_lease (id, owner, expires_at) VALUES (1, '', NULL)")


def downgrade() -> None:
    op.drop_table('scheduler_lease')
