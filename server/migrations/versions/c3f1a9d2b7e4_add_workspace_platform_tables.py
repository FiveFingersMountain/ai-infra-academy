"""add workspace platform tables

Revision ID: c3f1a9d2b7e4
Revises: fcc81dbb63d5
Create Date: 2026-11-13

补齐「实战环境平台」的 6 张表。此前这些表只在 dev 由
create_all 建出，生产 `alembic upgrade head` 后缺失，导致
/workspaces 与开班直接报错。

注：WsStatus/VendorKind 在库中以枚举 *名字* 存储（RUNNING/CPU），
这里用固定长度字符串列表达，兼容 SQLite 与 PostgreSQL，且与
dev create_all 生成的 VARCHAR 结构一致。
"""
from alembic import op
import sqlalchemy as sa


revision = 'c3f1a9d2b7e4'
down_revision = 'fcc81dbb63d5'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'workspaces',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('course_slug', sa.String(length=64), nullable=False),
        sa.Column('title', sa.String(length=200), nullable=False),
        sa.Column('flavor', sa.String(length=32), nullable=False),
        sa.Column('vendor', sa.String(length=6), nullable=False),
        sa.Column('image', sa.String(length=200), nullable=False),
        sa.Column('status', sa.String(length=8), nullable=False),
        sa.Column('provider', sa.String(length=32), nullable=False),
        sa.Column('instance_id', sa.String(length=128), nullable=False),
        sa.Column('access_url', sa.String(length=500), nullable=False),
        sa.Column('access_token', sa.String(length=200), nullable=False),
        sa.Column('region', sa.String(length=32), nullable=False),
        sa.Column('granted_minutes', sa.Integer(), nullable=False),
        sa.Column('used_minutes', sa.Integer(), nullable=False),
        sa.Column('cost_cents', sa.Integer(), nullable=False),
        sa.Column('start_count', sa.Integer(), nullable=False),
        sa.Column('start_failed', sa.Integer(), nullable=False),
        sa.Column('last_error', sa.String(length=500), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('started_at', sa.DateTime(), nullable=True),
        sa.Column('last_heartbeat_at', sa.DateTime(), nullable=True),
        sa.Column('paused_at', sa.DateTime(), nullable=True),
        sa.Column('recycled_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_workspaces_user_id'), 'workspaces', ['user_id'], unique=False)
    op.create_index(op.f('ix_workspaces_course_slug'), 'workspaces', ['course_slug'], unique=False)
    op.create_index(op.f('ix_workspaces_status'), 'workspaces', ['status'], unique=False)

    op.create_table(
        'workspace_ledger',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('workspace_id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('course_slug', sa.String(length=64), nullable=False),
        sa.Column('kind', sa.String(length=16), nullable=False),
        sa.Column('vendor', sa.String(length=6), nullable=False),
        sa.Column('minutes', sa.Integer(), nullable=False),
        sa.Column('cost_cents', sa.Integer(), nullable=False),
        sa.Column('bucket_date', sa.String(length=10), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['workspace_id'], ['workspaces.id'], ),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_workspace_ledger_workspace_id'), 'workspace_ledger', ['workspace_id'], unique=False)
    op.create_index(op.f('ix_workspace_ledger_user_id'), 'workspace_ledger', ['user_id'], unique=False)
    op.create_index(op.f('ix_workspace_ledger_course_slug'), 'workspace_ledger', ['course_slug'], unique=False)
    op.create_index(op.f('ix_workspace_ledger_bucket_date'), 'workspace_ledger', ['bucket_date'], unique=False)

    op.create_table(
        'workspace_quota_grants',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('course_slug', sa.String(length=64), nullable=False),
        sa.Column('delta_minutes', sa.Integer(), nullable=False),
        sa.Column('reason', sa.String(length=200), nullable=False),
        sa.Column('operator', sa.String(length=64), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_workspace_quota_grants_user_id'), 'workspace_quota_grants', ['user_id'], unique=False)
    op.create_index(op.f('ix_workspace_quota_grants_course_slug'), 'workspace_quota_grants', ['course_slug'], unique=False)

    op.create_table(
        'workspace_pools',
        sa.Column('vendor', sa.String(length=16), nullable=False),
        sa.Column('running_limit', sa.Integer(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('vendor'),
    )

    op.create_table(
        'cost_alert_rules',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('scope', sa.String(length=32), nullable=False),
        sa.Column('threshold_cents', sa.Integer(), nullable=False),
        sa.Column('enabled', sa.Boolean(), nullable=False),
        sa.Column('notify_channel', sa.String(length=32), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table(
        'cost_alert_events',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('rule_id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=True),
        sa.Column('workspace_id', sa.Integer(), nullable=True),
        sa.Column('amount_cents', sa.Integer(), nullable=False),
        sa.Column('message', sa.String(length=500), nullable=False),
        sa.Column('acknowledged', sa.Boolean(), nullable=False),
        sa.Column('triggered_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['rule_id'], ['cost_alert_rules.id'], ),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.ForeignKeyConstraint(['workspace_id'], ['workspaces.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_cost_alert_events_rule_id'), 'cost_alert_events', ['rule_id'], unique=False)
    op.create_index(op.f('ix_cost_alert_events_user_id'), 'cost_alert_events', ['user_id'], unique=False)

    op.create_table(
        'admin_op_logs',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('admin_id', sa.Integer(), nullable=False),
        sa.Column('admin_name', sa.String(length=64), nullable=False),
        sa.Column('action', sa.String(length=64), nullable=False),
        sa.Column('target_type', sa.String(length=32), nullable=False),
        sa.Column('target_id', sa.String(length=64), nullable=False),
        sa.Column('detail', sa.String(length=1000), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_admin_op_logs_action'), 'admin_op_logs', ['action'], unique=False)
    op.create_index(op.f('ix_admin_op_logs_created_at'), 'admin_op_logs', ['created_at'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_admin_op_logs_created_at'), table_name='admin_op_logs')
    op.drop_index(op.f('ix_admin_op_logs_action'), table_name='admin_op_logs')
    op.drop_table('admin_op_logs')
    op.drop_index(op.f('ix_cost_alert_events_user_id'), table_name='cost_alert_events')
    op.drop_index(op.f('ix_cost_alert_events_rule_id'), table_name='cost_alert_events')
    op.drop_table('cost_alert_events')
    op.drop_table('cost_alert_rules')
    op.drop_table('workspace_pools')
    op.drop_index(op.f('ix_workspace_quota_grants_course_slug'), table_name='workspace_quota_grants')
    op.drop_index(op.f('ix_workspace_quota_grants_user_id'), table_name='workspace_quota_grants')
    op.drop_table('workspace_quota_grants')
    op.drop_index(op.f('ix_workspace_ledger_bucket_date'), table_name='workspace_ledger')
    op.drop_index(op.f('ix_workspace_ledger_course_slug'), table_name='workspace_ledger')
    op.drop_index(op.f('ix_workspace_ledger_user_id'), table_name='workspace_ledger')
    op.drop_index(op.f('ix_workspace_ledger_workspace_id'), table_name='workspace_ledger')
    op.drop_table('workspace_ledger')
    op.drop_index(op.f('ix_workspaces_status'), table_name='workspaces')
    op.drop_index(op.f('ix_workspaces_course_slug'), table_name='workspaces')
    op.drop_index(op.f('ix_workspaces_user_id'), table_name='workspaces')
    op.drop_table('workspaces')
