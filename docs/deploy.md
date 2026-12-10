# 部署指南

三容器部署：`web`(Next.js) + `server`(FastAPI) + `db`(PostgreSQL 16)。支持本地 Docker 验证与云服务器生产部署同一套 compose。

## 一、本地 Docker 部署（验证用）

前置：Docker Desktop（或 Docker Engine 18.09+ / Compose v2）。

```bash
cd ai-infra-academy
cp .env.example .env

# 生成三个密钥并填入 .env（三处 change-me-32-bytes-hex）
openssl rand -hex 32   # SECRET_KEY / JWT_SECRET / ADMIN_SESSION_SECRET 各一次

docker compose up -d --build
```

启动后：

| 服务 | 地址 |
|---|---|
| 官网 | http://localhost:3000 |
| API | http://localhost:8000/healthz |
| 管理后台 | http://localhost:3000/admin/login |

**首次初始化**（生成 owner 密码，仅能执行一次）：

```bash
curl -X POST http://localhost:8000/admin/bootstrap
# {"username":"owner","initial_password":"..."}  立即记录并妥善保存
```

> 注意：compose 里 `ENVIRONMENT=prod` 时，`/auth/sms-code` 不再返回
> `debug_code`（会因未配置短信服务而失败）。部署验证阶段可在
> `.env` 临时设置 `ENVIRONMENT=dev` 并重建 server，体验完再改回。
> 开发环境提供模拟支付确认，任何非 dev 环境均禁用模拟支付和模拟回调。
> 生产支持微信 Native、支付宝当面付和腾讯云短信。正式环境填写各服务配置后执行联调。缺少配置的支付渠道或短信服务返回 503。

## 二、云服务器生产部署

### 1. 服务器准备（2C4G 起步）

```bash
# Debian/Ubuntu 示例
curl -fsSL https://get.docker.com | sh
```

### 2. 域名与解析

- 主域（官网）`www.yourdomain.com` → 服务器 IP
- API 子域 `api.yourdomain.com` → 服务器 IP
- **先完成 ICP 备案再解析 80/443**（国内服务器必须）

### 3. HTTPS（Nginx 反代 + certbot）

```nginx
# /etc/nginx/sites-available/academy
server {
    server_name www.yourdomain.com;
    location / { proxy_pass http://127.0.0.1:3000; proxy_set_header Host $host; }
}
server {
    server_name api.yourdomain.com;
    location / { proxy_pass http://127.0.0.1:8000; proxy_set_header Host $host; }
    client_max_body_size 50m;   # 视频上传走 VOD 直传，这里给资料上传留余量
}
```

```bash
certbot --nginx -d www.yourdomain.com -d api.yourdomain.com
```

### 4. compose 生产化差异

```bash
# .env 关键差异：
PUBLIC_API_BASE_URL=https://api.yourdomain.com
PAY_NOTIFY_BASE_URL=https://api.yourdomain.com
POSTGRES_PASSWORD=<强密码>
SECRET_KEY/JWT_SECRET/ADMIN_SESSION_SECRET=<三个独立随机值>
```

```bash
# 宿主机 Nginx 反代时，将端口绑定到回环地址（编辑 compose）：
#   server: "127.0.0.1:8000:8000"
#   web:    "127.0.0.1:3000:3000"
docker compose up -d --build
```

### 5. 数据库迁移说明

server 容器启动命令已内置 `alembic upgrade head`（单容器模式）。**多实例/滚动发布时**：把 CMD 里的迁移拆成独立步骤（`docker compose run --rm server alembic upgrade head`），避免并发迁移竞争。

### 6. 备份

```bash
# 每日凌晨（cron: 0 3 * * *）
docker exec $(docker ps -qf name=academy-db-1) pg_dump -U academy academy \
  | gzip > /backup/academy-$(date +\%F).sql.gz
```

## 三、第三方服务接入清单（按上线阶段）

### 收款与短信联调

微信商户需开通 Native，填写商户号、应用 ID、API v3 密钥、商户 API 证书序列号、商户 RSA 私钥路径、微信支付公钥 ID 和公钥路径。支付宝应用需签约当面付，填写应用 ID、实际收款方的 `seller_id`、应用私钥路径和支付宝公钥路径。密钥文件使用 PEM，`*_FILE` 按 API 容器内的绝对路径填写。通过生产 Compose 的覆盖文件把宿主机密钥目录只读挂载到 API 容器，覆盖文件和密钥留在服务器的部署目录。

腾讯云短信需有已审核的签名与验证码模板。模板使用一个验证码变量，短信应用 ID 填 SDK App ID。API 使用 `SMS_REGION` 指定的地域和独立的短信凭据。`alembic upgrade head` 会建验证码表，生产 Compose 启动时自动执行。

支付通知入口由 `PAY_NOTIFY_BASE_URL` 和 `/payments/notify/wechat`、`/payments/notify/alipay` 组成。生产 Compose 按 `API_DOMAIN` 配置。联调先确认手机验证码可达，再用两种渠道各完成一笔经授权的小额订单。核对价格、渠道、订单与商户流水，检查付款前后的付费正文及私有课包权限，并记录重复通知只开通一次。真实收款、短信送达及付费交付以目标环境的验收记录为准。

接口资料见 [微信 Native 支付回调](https://pay.wechatpay.cn/doc/v3/merchant/4012791882)、[支付宝 Easy SDK](https://github.com/alipay/alipay-easysdk) 和 [腾讯云发送短信](https://cloud.tencent.com/document/api/382/55981)。

| 阶段 | 服务 | 接入点（代码已留位） |
|---|---|---|
| 视频 | 腾讯云 VOD | `server/app/services/vod.py`（填 VOD_SUB_APP_ID/密钥即生效签名） |
| 支付 | 微信支付 Native | `server/app/services/payment_providers.py` 的 `WechatPayGateway` |
| 支付 | 支付宝当面付 | `server/app/services/payment_providers.py` 的 `AlipayGateway` |
| 短信 | 腾讯云 SMS | `server/app/routers/auth.py::_send_sms_via_provider` |
| 内容分发 | 公众号草稿箱 | `server/app/services/publisher.py`（填 WECHAT_MP_APP_ID/WECHAT_MP_SECRET/WECHAT_MP_THUMB_MEDIA_ID 即走真实 API，否则 dev mock 记录） |
| 内容分发 | 抖音/小红书/B站 | 同上 MockPublisher（记录式，各平台开放 API 需企业资质后逐个接） |
| 对象存储 | 腾讯云 COS | 课程资料/源码包（未建模块，蓝图预留） |

## 四、升级与回滚

```bash
git pull
docker compose up -d --build        # 重建（迁移自动执行）
# 回滚：git checkout <tag> && docker compose up -d --build
# 数据回滚：恢复对应日期的 pg_dump
```
