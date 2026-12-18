# 生产部署 Runbook（db + server + web + Caddy HTTPS）

数字客服的常见问题在浏览器内回答。人工工单由 API 写入数据库，部署时运行现有
`alembic upgrade head`。运营登录「运营后台 → 客服工单」后，可按待处理或已处理查询，
通过用户提供的邮箱或手机号回访，再标记已处理。

发布前由 `npm run build` 同步客服知识库。维护 [问答源](../../web/content/support/faq-source.json)
或课程内容后，进入 `web/` 运行 `npm run build:knowledge` 可查看生成的
[标准问答](../../web/content/support/FAQ.md) 和 [JSON 知识库](../../web/content/support/knowledge.generated.json)。
GitHub Pages、CI、标签发布及 Docker 前端构建使用同一个更新入口。

GitHub Pages 如需接人工工单、登录和下单，在仓库 Actions Variables 中设置
`ACADEMY_PUBLIC_API_URL` 为已部署的 HTTPS API 地址，将 Pages 的站点源加入 API 的
`CORS_ORIGINS`。可设置 `ACADEMY_CONTACT_EMAIL`、`ACADEMY_CONTACT_WECHAT` 作为直接联系渠道。
默认站点地图使用 GitHub Pages 域名，可通过 `ACADEMY_PAGES_ORIGIN` 指定站点源。

### 启用大模型客服

常见问法直接使用标准答复。其他问法可交给自托管的 Ollama 和 Qwen3 模型匹配站内知识。
模型最多选择两条，页面只展示审核过的答复和站内链接。没有匹配项会转人工，模型暂不可用时走本地问答。
在服务器 `.env` 设置以下配置，模型调用无需购买 API 额度，推理使用服务器的内存和算力。

```dotenv
COMPOSE_PROFILES=support-ai
SUPPORT_OLLAMA_URL=http://ollama:11434
SUPPORT_OLLAMA_MODEL=qwen3:4b
SUPPORT_AI_RULES=涉及具体客户的退款、班期和企业报价一律交给人工确认
# CPU 推理或小规格服务器可放宽到 60-90（秒），避免首次请求超时
SUPPORT_AI_TIMEOUT=90
```

从仓库根目录启动 Ollama 并下载模型，再按正常流程部署网站：

```bash
docker compose --env-file .env -f deploy/prod/docker-compose.yml up -d ollama
docker compose --env-file .env -f deploy/prod/docker-compose.yml exec -T ollama ollama pull qwen3:4b
docker compose --env-file .env -f deploy/prod/docker-compose.yml up -d --build
```

Ollama 只在 Compose 网络内提供服务。已有私有 Ollama 时，直接设置其地址和模型名称即可。
改变客服口径时编辑问答源，运行 `npm run build:knowledge`，一并发布生成的前端知识库和
`server/content/support-knowledge.generated.json`。自定义筛选规则写入 `SUPPORT_AI_RULES` 后重新创建 server。

### 手机端运维与新咨询提醒

后台 `/admin` 是响应式网页，可在手机浏览器使用，也可通过浏览器菜单添加到主屏幕。安装后仍需联网并登录；课程审核、客服处理、退款登记等动作由服务器执行。首次部署时，在 `.env` 设置长随机值 `ADMIN_BOOTSTRAP_TOKEN`，并在部署完成后由可信运维终端调用一次：

```bash
curl -X POST https://<API_DOMAIN>/admin/bootstrap \
  -H 'X-Admin-Bootstrap-Token: <ADMIN_BOOTSTRAP_TOKEN>'
```

保存返回的一次性初始密码并登录；在后台账号区立即修改为至少 12 位的新密码。修改密码会让该账号在其他设备上的已登录会话失效。owner 建好后 bootstrap 会拒绝再次创建，可从 `.env` 移除 bootstrap token 并重新部署。不要把 token 放进前端构建变量、浏览器页面或聊天群。

如需手机收到新人工咨询提醒，先在企业微信群添加群机器人并开启该群在手机上的消息通知，然后把机器人的完整 webhook 地址作为服务器私密环境变量 `SUPPORT_WECOM_WEBHOOK`，并设置 `SUPPORT_ADMIN_URL=https://<SITE_DOMAIN>/admin`。如果前端部署在 GitHub Pages 子路径，还要把该路径带上，例如 `https://<用户名>.github.io/ai-infra-academy/admin`。重新部署 server 后，运维工作台会显示提醒通道状态。通知只含问题分类和需登录的工单链接，不带姓名、手机号、邮箱或咨询正文；点击链接后登录即可处理。发送失败会自动重试，工作台会显示达到重试上限的提醒数。企业微信机器人推送为群消息提醒，不支持在消息里直接回复工单。

GitHub Pages 只托管前端静态文件，人工工单、后台登录和手机通知仍要求 API 持续在线；请保持 `ACADEMY_PUBLIC_API_URL` 指向已部署 API，并将 Pages 的准确来源加入 `CORS_ORIGINS`。

### 上线后验证

1. 检查 API：打开 `https://<API_DOMAIN>/healthz`，应返回 `{"ok":true,"env":"prod"}`。部署日志应能看到 Alembic 升级到 `b1e2f4a8d6c9`。
2. 在电脑或手机浏览器打开站点 `/admin`，用 owner 账号登录；打开“修改密码”，设至少 12 位新密码。修改后当前会话退出是预期行为，再用新密码登录。
3. 在“运营工作台”确认“企业微信提醒”显示已配置发送渠道。若仍显示等待配置，检查 server 运行环境里的 `SUPPORT_WECOM_WEBHOOK` 和 `SUPPORT_ADMIN_URL`，然后重启 server。
4. 用手机提交一条标记为“测试”的客服工单，联系方式填你能访问的邮箱或手机号。确认企业微信群收到分类和工单链接，正文/联系方式没有出现在群消息中。点击链接登录，工单详情应打开；把这条测试工单标记为已处理。
5. 手机打开 `/admin`，从 Safari 分享菜单或 Chrome 菜单添加到主屏幕；重新从桌面图标打开，登录后确认待办、工单筛选、工单详情和处理记录可用。手机操作需要网络连接。
6. 客服中输入不同于标准问法的课程问题，例如「公司想先让一个小组试跑销售报表，还要能验收，有现成流程吗」。在浏览器网络面板确认 `POST /support/answer` 返回 `matched`，检查答案和站内链接。再问一个需要核实具体订单的问题，应引导提交工单。浏览器端的标准问答在模型服务关闭时仍可使用。

如果推送没到，先看运营工作台的通道状态和失败计数，再检查 server 日志及群机器人是否仍有效；不要把 webhook 地址贴到工单、日志截图或聊天里。

运营在原支付渠道确认退款成功后，通过「订单 → 登记已成功的原路退款」记录凭证号。
登记成功和课程权限撤销同步写入数据库。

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
