# 生产部署 Runbook（db + server + web + Caddy HTTPS）

覆盖：买课 + 后台 + **实战环境（华为云昇腾优先）** 全栈上线。单机 Docker Compose 即可承载首批
≤30 人班级（GPU 按量租用，不预购服务器）。

## 1. 前置

- 一台云主机（华为云 ECS 即可，2C4G 起步），已装 Docker Engine + Compose v2；
- 域名两个：`SITE_DOMAIN`（学员站）与 `API_DOMAIN`（API，支付回调也用），都解析到主机公网 IP；
- 华为云账号就绪：AK/SK、project_id、VPC/子网、安全组放行 `HUAWEI_CODE_PORT`（8080）；
  昇腾镜像已预烘焙并导入账号（见 `docs/huawei-onboarding.md`）。

## 2. 配置

```bash
cd <repo root>
cp .env.example .env
# 必填：POSTGRES_PASSWORD / SECRET_KEY / JWT_SECRET / ADMIN_SESSION_SECRET
#       SITE_DOMAIN / API_DOMAIN
# 实战环境：WS_PROVIDER=huawei + HUAWEI_*（AK/SK/project/vpc/subnet/flavor/image/digest）
```

密钥生成：`openssl rand -hex 32` 三条各生成一个。

## 3. 首次联调（真机前必做，只读不创建资源）

```bash
$env:HUAWEI_ACCESS_KEY="..."; $env:HUAWEI_SECRET_KEY="..."; $env:HUAWEI_PROJECT_ID="..."
python deploy/workspace/huawei_smoke.py          # 验证签名 + 权限
python deploy/huawei/list_resources.py           # 列出账号内 flavor / 镜像，抄进 .env
```

## 4. 上线

```bash
docker compose -f deploy/prod/docker-compose.yml up -d --build
docker compose -f deploy/prod/docker-compose.yml logs -f server   # 看迁移/启动
```

验证：

- `https://<SITE_DOMAIN>/` 打开、`/workspaces/plans` 有内容；
- 后台 `/admin` 首次 bootstrap 拿到 owner 密码，进「算力环境」；
- 后台「开班管理」选 p1 → 一键开班 → 学员端出现「启动中」→ 轮询到「运行中」（云上创建 1~3 分钟）。

## 5. 运维

| 动作 | 命令 |
|---|---|
| 看日志 | `docker compose -f deploy/prod/docker-compose.yml logs -f server web` |
| 备份 | `bash deploy/prod/backup.sh`（建议 cron 每日 + 转存对象存储） |
| 升级 | `git pull && docker compose -f deploy/prod/docker-compose.yml up -d --build` |
| 重启调度 | server 容器内置调度线程（计费/轮询/回收），重启容器即重载 |
| 扩容 GPU | 后台「资源池」`nvidia/ascend +N`，排队学员自动补位 |
| 预算 | 后台「成本告警」调阈值；`WS_ALERT_*` 只对新库生效 |

## 6. 成本守则（首批班级不烧钱）

- EIP 用**流量计费**（`HUAWEI_EIP_BANDWIDTH`，默认 10 Mbps），不用固定带宽；
- 学员闲置 15 分钟自动挂起（`WS_IDLE_TIMEOUT_MINUTES`）；每日 07:00 强制回收过夜实例；
  调度器每 30 tick 对账一次云上孤儿实例（销毁残留 + 外部死亡实例停止计费）；
- GPU 额度随课附赠、按分钟计费、用尽自动暂停；容量上限 ≠ 预留成本，真实上限是云账号 GPU 配额；
- 预算估算：30 人班最坏 ≈ 30 卡 × 8h × ¥1.8 ≈ ¥432/班，占 p1 收入比例 < 0.7%。

## 7. 恢复

```bash
# 1) 数据库：解压后用 psql 恢复（与 backup.sh 对称）
gunzip -c backups/academy-db-<stamp>.sql.gz | \
  docker compose -f deploy/prod/docker-compose.yml exec -T db \
  psql -U academy -d academy
# 2) 课程产品卷 academy_products：停 server 后解包到卷
docker compose -f deploy/prod/docker-compose.yml stop server
docker run --rm -v academy_products:/data \
  -v "$(pwd)/backups:/in:ro" alpine \
  sh -c "rm -rf /data/* && tar xzf /in/academy-products-<stamp>.tgz -C /data"
docker compose -f deploy/prod/docker-compose.yml start server
```
