#!/usr/bin/env bash
# 生产备份：Postgres 全量 dump + 课程产品卷（academy_products）归档。
# 用法：在 <repo root> 下执行  bash deploy/prod/backup.sh
# 建议：crontab 每日执行（如 03:30）+ 把产物同步到对象存储（COS/SWR）。
#
# 数据卷命名：docker-compose.yml 固定了 `name: academy`，因此卷为
#   academy_pgdata（Postgres 数据）、academy_products（课程产品文件）。
# 若你改过 COMPOSE_PROJECT_NAME，请同步传同名环境变量：COMPOSE_PROJECT_NAME=xxx
#
# 恢复（灾难演练请先在隔离环境验证）：
#   gunzip -c backups/academy-db-<stamp>.sql.gz | \
#     docker compose -f deploy/prod/docker-compose.yml exec -T db \
#     psql -U academy -d academy
#   docker run --rm -v academy_products:/data \
#     -v "$(pwd)/backups:/in:ro" alpine \
#     sh -c "rm -rf /data/* && tar xzf /in/academy-products-<stamp>.tgz -C /data"
#
# 保留策略：保留最近 7 份，其余转存对象存储后删除（脚本自动清理本地过期备份）。

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP="${BACKUP_KEEP:-7}"
STAMP="$(date +%Y%m%d-%H%M%S)"
COMPOSE_FILE="deploy/prod/docker-compose.yml"
PROJECT="${COMPOSE_PROJECT_NAME:-academy}"
PRODUCTS_VOLUME="${PROJECT}_products"
DB_OUT="$BACKUP_DIR/academy-db-$STAMP.sql.gz"
PRODUCTS_OUT="$BACKUP_DIR/academy-products-$STAMP.tgz"
mkdir -p "$BACKUP_DIR"
ABS_BACKUP_DIR="$(cd "$BACKUP_DIR" && pwd)"

echo "==> Postgres dump -> $DB_OUT"
docker compose -f "$COMPOSE_FILE" exec -T db \
  pg_dump -U academy -d academy --no-owner --no-privileges \
  | gzip > "$DB_OUT"
if [ ! -s "$DB_OUT" ]; then
  echo "ERROR: DB dump 为空，备份失败（检查 db 容器是否在运行）" >&2
  exit 1
fi

echo "==> products volume ($PRODUCTS_VOLUME) -> $PRODUCTS_OUT"
docker run --rm \
  -v "$PRODUCTS_VOLUME:/data:ro" \
  -v "$ABS_BACKUP_DIR:/out" \
  alpine sh -c "tar czf /out/academy-products-$STAMP.tgz -C /data ."
if [ ! -s "$PRODUCTS_OUT" ]; then
  echo "ERROR: products 归档为空（卷名是否被改过？期望 $PRODUCTS_VOLUME）" >&2
  exit 1
fi

echo "==> 清理本地过期备份（保留最近 $KEEP 份）"
ls -1t "$BACKUP_DIR"/academy-db-*.sql.gz 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -f
ls -1t "$BACKUP_DIR"/academy-products-*.tgz 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -f

echo "==> done: $DB_OUT  $PRODUCTS_OUT"
echo "下一步：把两份产物同步到对象存储（COS/SWR），并定期做一次恢复演练。"
