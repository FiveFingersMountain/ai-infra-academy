# 华为云接入指南（昇腾优先）

平台生产默认 `WS_PROVIDER=huawei`：按量租用华为云 ECS GPU/NPU 实例，不自购服务器。
本文给运维一条完整的「从账号准备到开班」路径。所有变量名与 `.env.example`、代码
（`server/app/services/workspaces.py` 的 `HuaweiProvider`）一一对应。

> 首次联调顺序：**先 `huawei_smoke.py`（只读）→ 再 `list_resources.py` 抄规格/镜像 → 配 .env → 开班**。

## 1. 账号与项目

| 要拿到的东西 | 控制台/入口 | 填到 |
|---|---|---|
| AK/SK | 我的凭证 → 访问密钥 → 新建密钥 | `HUAWEI_ACCESS_KEY` / `HUAWEI_SECRET_KEY` |
| Project ID | 我的凭证 → 项目列表 | `HUAWEI_PROJECT_ID` |
| 区域 | 控制台左上角（昇腾建议 `cn-north-4`） | `HUAWEI_REGION` |

> 建议给该 AK 只配 **ECS 只读+创建+开关+删除** 的细粒度权限，别用账号主密钥。

## 2. 网络

| 要拿到的东西 | 入口 | 填到 |
|---|---|---|
| VPC ID | 虚拟私有云 VPC → 详情页 ID | `HUAWEI_VPC_ID` |
| 子网 ID | VPC → 子网 → ID | `HUAWEI_SUBNET_ID` |
| 安全组 | 新建安全组，放行 `HUAWEI_CODE_PORT`(8080) 和 22 | `HUAWEI_SECURITY_GROUP`（默认 default） |

安全组规则示例：入方向放行 `TCP 8080/0.0.0.0/0`（学员浏览器访问 code-server）。

## 3. 预烘焙镜像（一次性，每门课一个）

平台要求「权重/数据/依赖全打进去，学员零下载」，云上直接用私有镜像起实例。

1. 本地/CI 构建课程镜像（CPU 沙箱见 `deploy/workspace/Dockerfile.cpu`；昇腾推理镜像按
   `server/content/materials/p1-trustworthy/profiles/ascend-a2.json` 的依赖契约打）；
2. 镜像内开机自启 code-server（端口 = `HUAWEI_CODE_PORT`），启动密码读实例元数据
   `code_server_password`（适配器创建实例时通过 metadata + user_data 注入，见
   `HuaweiProvider._user_data`），写入 `/etc/academy-code-password`；
3. 镜像推到华为云 SWR → 从 SWR 导入为 **私有镜像**（ECS 镜像服务），拿到**镜像 ID**；
4. 昇腾镜像同时记下 **digest**（SWR 仓库页或 `docker manifest inspect`），填到
   `HUAWEI_ASCEND_IMAGE_DIGEST`（平台创建昇腾实例前会校验，防用到旧/错版本）。

填 .env：
```env
HUAWEI_IMAGE_ACADEMY_CPU_U2=<镜像UUID>
HUAWEI_IMAGE_ACADEMY_INFER_ASCEND_910B=<镜像UUID>
HUAWEI_ASCEND_IMAGE_DIGEST=sha256:xxxxxxxx...
```
（规则：tag `academy/infer:ascend-910b` → `HUAWEI_IMAGE_ACADEMY_INFER_ASCEND_910B`。）

## 4. 规格映射（flavor）

课程档位是逻辑档位（`b1.gpu-24g` / `b1.ascend-16g` / `c1.ascend-64g` …），要映射到
**账号内实际可创建的 ECS 规格**：

```bash
python deploy/huawei/list_resources.py --flavors   # 列出账号内 flavor ID
```

把昇腾 NPU 规格（名字含 ascend/910）抄进：
```env
HUAWEI_FLAVOR_B1_ASCEND_16G=<账号内昇腾910B-16G规格ID>
HUAWEI_FLAVOR_C1_ASCEND_64G=<账号内昇腾910B-64G规格ID>
```
NVIDIA 同理抄 `HUAWEI_FLAVOR_B1_GPU_24G` / `HUAWEI_FLAVOR_C1_GPU_80G`。
CPU 沙箱默认 `c6.large.2 / c6.xlarge.2`，可用同名变量覆盖。

> 真实瓶颈是**云账号 GPU/NPU 配额**：开班前先在控制台申请对应规格的配额，
> 容量门禁（默认 nvidia=20 / ascend=6）只是并发门槛，不是预留资源。

## 5. 首次联调与开班

```bash
# 1) 只读验证签名 + 权限（不创建资源）
python deploy/workspace/huawei_smoke.py

# 2) 配完 .env 后起服务
docker compose -f deploy/prod/docker-compose.yml up -d --build

# 3) 后台「算力环境」→ 开班管理 → 选课 → 一键开班
#    学员端应看到：启动中（云上创建）→ 轮询就绪 → 运行中（开始计费）
```

如果学员停在 `error`：后台环境列表看 `last_error`，多为 flavor 不存在 / 镜像未导入 /
配额不足 / digest 不匹配；修好后「重置」即重新创建。

## 6. 成本守则（首批班级）

| 守则 | 配置/行为 |
|---|---|
| EIP 流量计费 | `HUAWEI_EIP_BANDWIDTH=10`（Mbps，traffic 计费） |
| 闲置挂起 | `WS_IDLE_TIMEOUT_MINUTES=15`，关掉 15 分钟自动停 |
| 过夜回收 | `WS_RECYCLE_HOUR=7` 每日强制回收 |
| 额度封顶 | GPU 按分钟计费、随课附赠额度、用尽自动暂停 |
| 告警封顶 | `WS_ALERT_*_CENTS`（学员单日/单工作区/平台单日），后台可改 |
| 估算 | 20 人班最坏 ≈ ¥288/班（20 卡×8h×¥1.8） |

## 上线前 Checklist

- [ ] `huawei_smoke.py` 通过（签名/权限 OK）
- [ ] `HUAWEI_FLAVOR_*` 全部映射为账号内真实规格，昇腾规格已申请配额
- [ ] 各课程镜像已导入，`HUAWEI_IMAGE_*` 配齐
- [ ] 昇腾镜像 `HUAWEI_ASCEND_IMAGE_DIGEST` 已填（首次联调可临时 `HUAWEI_ASCEND_SKIP_DIGEST=1`）
- [ ] 安全组放行 8080；VPC/子网 ID 正确
- [ ] `WS_PROVIDER=huawei`；确认没有遗留 `local`
- [ ] `.env` 的 `SITE_URL`/`API_DOMAIN` 已填（sitemap/robots 与支付回调用）
