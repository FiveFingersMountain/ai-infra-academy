#!/usr/bin/env bash
# 生产备份：Postgres 全量 dump + 课程产品卷（storage/products）归档。
# 用法：在 <repo root> 下执行  bash deploy/prod/backup.sh
# 建议：crontab 每日执行 + 把产物同步到对象存储（COS/SWR 之外）。

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
STAMP="$(date +%Y%m%d-%H%M%S)"
COMPOSE_FILE="deploy/prod/docker-compose.yml"
mkdir -p "$BACKUP_DIR"

echo "==> Postgres dump"
docker compose -f "$COMPOSE_FILE" exec -T db \
  pg_dump -U academy -d academy --no-owner --no-privileges \
  > "$BACKUP_DIR/academy-db-$STAMP.sql"
gzip -f "$BACKUP_DIR/academy-db-$STAMP.sql"

echo "==> products volume archive"
docker run --rm \
  -v "$(basename "$(pwd)")_products:/data:ro" \
  -v "$(pwd)/$BACKUP_DIR:/out" \
  alpine sh -c "tar czf /out/academy-products-$STAMP.tgz -C /data ."

echo "==> done: $BACKUP_DIR/academy-db-$STAMP.sql.gz  $BACKUP_DIR/academy-products-$STAMP.tgz"
echo "保留策略建议：保留近 7 份，其余转存对象存储。"
