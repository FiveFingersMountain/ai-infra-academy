# 实战环境平台落地文档（培训 + 线上实战环境）

> 版本 v1.0 · 配套代码已落地：`server/app/models_workspaces.py`、`server/app/services/workspaces.py`、`server/app/routers/workspaces.py`、
> `web/app/workspaces/`、`web/app/components/workspace-launch.tsx`、`web/app/admin/workspace-panel.tsx`。
> 基础三容器部署见 [`docs/deploy.md`](deploy.md)。

## 一、一句话方案

> 学员在课程页点「启动实战环境」，1 分钟内得到一个浏览器里的 VS Code + 终端，课程代码与数据已预置；
> 后台可视化管控云 GPU（英伟达 + 昇腾）的**额度 / 配额 / 闲置回收 / 按分钟计费 / 成本看板 / 阈值告警 / 扩容**。
> 算力**按量购买云服务**，不自购服务器；起步阶段低成本、单卡 24G 为主、训练用 LoRA/小模型。

## 二、总体架构

```
┌───────────────┐    ┌──────────────────────────┐    ┌──────────────────────────────┐
│ 学员端 (Next.js)│    │ FastAPI (现有 server)      │    │ 调度服务 (同一进程内线程)         │
│ 课程页/环境中心  │───▶│ /workspaces/*            │───▶│ tick():                       │
│ /workspaces    │    │ /admin/workspaces/*      │    │  1. 排队补位（扩容即生效）       │
│ 课程页启动区     │    │ 鉴权：JWT / Admin RBAC     │    │  2. 按分钟计费 → 计费流水       │
└───────────────┘    └──────────────┬─────────────┘    │  3. 闲置 15 分钟自动挂起        │
                                    │                  │  4. 每日 07:00 强制回收         │
                                    │                  │  5. 阈值告警检查                │
                                    ▼                  └──────────────┬───────────────┘
                    ┌─────────────────────────────┐                   ▼
                    │ Provider 适配层（可插拔）      │        ┌─────────────────────┐
                    │  Local    = 开发/模拟驱动      │        │ SQLite/PostgreSQL    │
                    │  Tencent  = 腾讯云按量 GPU     │───────▶│ workspaces / ledger  │
                    │  Huawei   = 华为云昇腾(910B)  │        │ quota_grants / pools │
                    │  Aliyun   = 阿里云 PAI/ECS GPU │        │ alert_rules / events │
                    └─────────────────────────────┘        └─────────────────────┘
                                   │
                                   ▼
                    ┌─────────────────────────────┐
                    │ 云实例：CPU 沙箱 / NVIDIA 24G/80G │
                    │        / 昇腾 16G/64G           │
                    │ code-server + 预烘焙课程镜像      │
                    └─────────────────────────────┘
```

- **学员端**：课程页新增「实战环境」区块 + 独立页 `/workspaces`（我的环境中心）。
- **后台**：`/admin` 新增「算力环境」页签：概览 / 环境列表 / 额度管理 / 成本看板 / 成本告警 / 资源池扩容。
- **调度**：随 FastAPI 启动的内置线程（`TICK_SECONDS` 可调），无独立微服务，起步最简单。

## 三、学员端体验（学员视角）

| 触点 | 体验 |
|---|---|
| 课程页 | 「实战环境」区块：显示档位、单价、附赠额度；未登录→「登录后启动」 |
| 点击启动 | 资源充足→立即 running，给出访问地址与 token；资源占满→排队（显示第几位），扩容自动补位 |
| 打开环境 | 浏览器直接进 VS Code + 终端（code-server），课程镜像预置代码/数据/权重 |
| 用中 | 前端 60s 心跳，防止被闲置回收误挂起 |
| 停用 | 关标签 15 分钟自动挂起（不花钱）；再点「恢复」秒回 |
| 额度 | GPU 按分钟计费，附赠额度用尽自动暂停并提示加购入口；CPU 沙箱免费不限时 |
| 故障 | 一键「重置到本节初始状态」；启动失败显示原因，后台可在环境列表强制重置/恢复 |

## 四、课程 → 环境映射表（额度与价格）

价格均为「按量参考价」，实际以所选云厂商当日报价为准；GPU 为抢占式/按量为主。

| 课程 | 档位（默认） | 厂商 | 单价 | 附赠额度 | 镜像 |
|---|---|---|---|---|---|
| ai-infra-fieldguide / u1 / g1 | a1.cpu.small | CPU | 免费 | — | academy/cpu:u2 |
| rag-production | b1.gpu-24g | NVIDIA（可选昇腾 16G） | ≈¥1.8/时 | 4 小时 GPU | academy/rag:docpilot-v1 |
| g2-prep-camp | b1.gpu-24g | NVIDIA | ≈¥1.8/时 | 8 小时 | academy/rag:docpilot-v1 |
| u2-foundation-camp | a1.cpu.medium | CPU（GPU 可选 240 分） | 免费 | 4 小时 GPU | academy/cpu:u2 |
| u3-employment-camp | b1.gpu-24g | NVIDIA | ≈¥1.8/时 | 8 小时 | academy/infer:vllm-7b-q4 |
| u4-advanced-track | b1.gpu-24g | NVIDIA | ≈¥1.8/时 | 8 小时 | academy/train:torch-lora |
| p1-inference-specialty | b1.gpu-24g | NVIDIA（可选昇腾 16G） | ≈¥1.8/时 | 8 小时 | academy/infer:vllm-7b-q4 |
| p2-inference-system | b1.gpu-24g | NVIDIA（可选昇腾 16G） | ≈¥1.8/时 | 8 小时 | academy/infer:vllm-7b-q4 |
| p3-platform-system | b1.gpu-24g（共享池） | NVIDIA（可选昇腾 16G） | ≈¥1.8/时 | 8 小时 | academy/platform:k8s-lab |
| p4-training-rl-infra | b1.gpu-24g（LoRA/1B） | NVIDIA（可选昇腾 64G） | ≈¥1.8/时 | 8 小时 | academy/train:torch-lora |
| b1-enterprise | —（方案评审） | — | — | — | — |

- **主推单卡 24G**；高阶（p4 全参演示等）用 c1 档（A100/80G、昇腾 64G，≈¥12/时）。
- **昇腾适配**：同课程提供 `b1.ascend-16g / c1.ascend-64g` 互换，对应华为云 910B 按量实例。
  昇腾运行契约可复用 `server/content/materials/p1-trustworthy/profiles/ascend-a2.json`（镜像 digest / 驱动 / firmware 校验）。

## 五、成本模型（30 人 / 4 周 / 省钱档参考）

| 项 | 算法 | 估算 |
|---|---|---|
| CPU 沙箱（u2/u1/g1/rag 阅读） | 30 × 20 时 × 免费 | ¥0 |
| p1/p2 单卡 24G | 30 × 8h × ¥1.8 × 2 门 | ≈¥860 |
| p3 共享 4 卡池 | 8h × 4 卡 × ¥1.8 | ≈¥58/班 |
| p4 LoRA 小模型 | 30 × 8h × ¥1.8 | ≈¥430 |
| **合计** | | **≈¥1,400–2,400** |

GPU 成本占课程定价（rag ¥690 / p1 ¥2980 / p4 ¥12800）< 1%。**风险可控，核心投入在内容与运营。**

控制机制（均已实现）：赠额上限、按分钟计费、闲置 15 分钟挂起、每日 07:00 强制回收、额度用尽自动暂停、
抢占式（生产选型）、花费看板、阈值告警、后台加购/扣减。

## 六、后台能力对照需求

| 需求 | 落地 |
|---|---|
| 可视化管控 | `/admin` → 算力环境：概览卡片、环境列表（过滤/操作）、额度管理、成本看板、告警、资源池 |
| 易用 | 全部一键操作：挂起/恢复/停止/重置/加购/扩容/「一键空闲回收+补位」；中文界面，无需 SSH |
| 易运维 | 启动失败原因直接可见（last_error）；环境列表可按状态/厂商/课程过滤；实例 ID 可见 |
| 成本统计 | 今日/7天/30天、按日曲线、按课程、按厂商、Top 学员；计费流水 `workspace_ledger` |
| 快速恢复 | 环境重置（回到课程镜像初始态）；后台强制恢复/停止；失败环境一键重置重试 |
| 资源充足与扩容成功率 | 排队机制替代失败：资源满→排队显示第几位；`+1/+5` 扩容立即补位；启动成功率指标在概览 |
| 双厂商 | NVIDIA / 昇腾分池管理、各自容量与单价、同课程互换；云 API 失败计入成功率并标记 ERROR |

## 七、双厂商适配层（英伟达 + 昇腾）

`services/workspaces.py` 定义 `BaseProvider`（`provision / start / stop / destroy`）：

- **LocalProvider**（默认，开发/演示）：完整模拟生命周期，后台全流程可测。
- **CloudProvider**：`WS_PROVIDER=tencent|huawei|aliyun` 时启用，凭据齐备即切真实按量实例：
  - `tencent`：腾讯云 GPU 按量（TKE/CCS GPU CVM）
  - `huawei`：华为云昇腾（ECS GPU + ModelArts / 910B），对应 `ascend-*` 档位
  - `aliyun`：阿里云 PAI-DLC / ECS GPU
- 容量按厂商分池（`workspace_pools`）：`nvidia` 默认 5、`ascend` 默认 2，均可运行时扩容。

环境变量（`server` 侧，均可覆盖）：

```
WS_PROVIDER=local|tencent|huawei|aliyun        # 默认 local
WS_IDLE_TIMEOUT_MINUTES=15                     # 闲置挂起分钟
WS_RECYCLE_HOUR=7                              # 每日强制回收小时
WS_NVIDIA_CAPACITY=5  WS_ASCEND_CAPACITY=2     # 起步容量
WS_TICK_SECONDS=60                             # 计费/回收节拍
TENCENT_SECRET_ID/SECRET_KEY                   # 腾讯云
HUAWEI_ACCESS_KEY/SECRET_KEY                   # 华为云（昇腾）
ALIYUN_ACCESS_KEY/SECRET_KEY                   # 阿里云
```

## 八、分阶段落地

| 阶段 | 内容 | 成本 |
|---|---|---|
| **1 CPU 沙箱（已完成代码）** | 单机 Docker + code-server + 课程镜像；闲置回收；学员先有「买到环境」的感觉 | 服务器租费 ≈0 |
| **2 GPU 按量（代码就绪）** | 1 个 4090 池（+1 个昇腾池）+ 额度/计费/回收 + 队列扩容 | ¥1.8/时起步 |
| **3 成本后台（已完成代码）** | 花费看板 + 阈值告警 + 限额按钮 + 用量导出 | — |
| **4 K8s 多租户（按需）** | 大卡池 + 多租户调度（正好是 p3 课程内容） | 开班规模决定 |

## 九、阶段 1 部署样例（本地/云单机验证）

见 [`deploy/workspace/README.md`](../deploy/workspace/README.md)：

```bash
# 1) 预烘焙课程镜像（一次性）
cd deploy/workspace
docker build -f Dockerfile.cpu -t academy/cpu:u2 .
# 2) 起一个学员环境（教师演示 / 阶段1验收）
docker compose -f docker-compose.workspace.yml up -d
# 3) 打开 http://localhost:8080（code-server，token 见 README）
```

> 阶段 1 与「平台后台」的关系：后台调度已就绪（本地 Provider 模拟），
> 验证期学员端启动走模拟实例；接入真实云只需切换 `WS_PROVIDER` 并配置密钥。

## 九·零、生产部署与站点域名

- **全栈上线**（Postgres + server + web + Caddy HTTPS + 备份）见 `deploy/prod/README.md`；
- **华为云资源准备**（AK/SK、网络、镜像导入、规格映射、Checklist）见 `docs/huawei-onboarding.md`；
- **站点域名**：`sitemap.xml` / `robots.txt` 由 `web/app/sitemap.ts` + `web/app/robots.ts`
  动态生成，域名来自构建时环境变量 `SITE_URL`（默认 `https://academy.example.com`）。
  上线只需在 `.env` 设 `SITE_URL=https://你的域名` 并重新构建 web，无需改代码；
  支付回调域名用 `API_DOMAIN`（见 `deploy/prod/docker-compose.yml` 的 `PAY_NOTIFY_BASE_URL`）。

## 九·补、接入华为云（昇腾优先，已接线）

生产默认云端：**华为云 ECS（昇腾 910B NPU，GPU 档位可映射华为 GPU 规格）**。
`WS_PROVIDER=huawei` 后，`services/workspaces.py` 用 AK/SK 签名直接调用华为云
ECS REST API，按量创建/关机/开机/删除实例，不自购服务器。

### 异步生命周期（重要）

云上建实例要 1~3 分钟。适配器因此是**异步**的：

1. `provision()` 下发创建请求，解析出 `server_id`，工作区保持 **`starting`**（学员看到「启动中」）；
2. 调度器每 `WS_TICK_SECONDS`（默认 60s）调 `poll()` 轮询实例状态；
3. 实例 `ACTIVE` 且拿到弹性公网 IP → 回写 `access_url`，工作区转 **`running`**，**此刻才开始计费**；
4. 创建超时（默认 30 分钟）或云 API 报错 → **`error`**，计入启动成功率，后台可一键重置恢复。

> 排队（`queued`）与启动中（`starting`）都占容量名额；关机（`paused/stopped`）释放名额，
> 排队学员自动补位。

### 环境变量

| 变量 | 必填 | 说明 |
|---|---|---|
| `WS_PROVIDER` | 是 | 设为 `huawei`；缺 AK/SK 会**明确报错**，不会静默退回模拟驱动 |
| `HUAWEI_ACCESS_KEY` / `HUAWEI_SECRET_KEY` | 是 | 华为云 AK/SK |
| `HUAWEI_PROJECT_ID` | 是 | IAM 项目 ID（创建/查询 ECS 需要） |
| `HUAWEI_VPC_ID` / `HUAWEI_SUBNET_ID` | 是 | 实例所属网络 |
| `HUAWEI_REGION` | 是 | 如 `cn-north-4`（昇腾资源一般在此区） |
| `HUAWEI_SECURITY_GROUP` | 否 | 默认 `default`，需放行 `HUAWEI_CODE_PORT` |
| `HUAWEI_CODE_PORT` | 否 | 预烘焙镜像内 code-server 端口，默认 `8080` |
| `HUAWEI_EIP_BANDWIDTH` | 否 | 弹性 IP 带宽（Mbps），默认 `10`，流量计费控成本 |
| `HUAWEI_FLAVOR_<档位>` | GPU/NPU 必填 | 档位 → 账号内实际 ECS flavor，如 `HUAWEI_FLAVOR_B1_ASCEND_16G` |
| `HUAWEI_IMAGE_<镜像TAG>` | 是 | 课程镜像 tag → 账号内镜像 UUID，如 `HUAWEI_IMAGE_ACADEMY_INFER_ASCEND_910B` |
| `HUAWEI_ASCEND_IMAGE_DIGEST` | 昇腾必填 | 昇腾镜像 digest（参照 `p1-trustworthy/profiles/ascend-a2.json`） |
| `HUAWEI_SWR_ENDPOINT` | 校验时必填 | 如 `https://swr.cn-north-4.myhuaweicloud.com` |
| `HUAWEI_ASCEND_SKIP_DIGEST` | 否 | 首次联调设 `1` 临时跳过 digest 校验 |
| `HUAWEI_POLL_MAX_MINUTES` | 否 | 建实例超时，默认 `30` |
| `HUAWEI_DELETE_VOLUME` | 否 | reset/回收是否连数据卷删，默认 `1` |

> 档位环境变量名规则：`b1.ascend-16g → HUAWEI_FLAVOR_B1_ASCEND_16G`；
> 镜像 tag 规则：`academy/infer:ascend-910b → HUAWEI_IMAGE_ACADEMY_INFER_ASCEND_910B`。
> CPU 沙箱默认映射 `c6.large.2 / c6.xlarge.2`（可用同名环境变量覆盖）。

### 首次联调（拿到账号后按顺序做）

```bash
# 1) 只读验证签名 + 账号权限（不会创建任何资源）
python deploy/workspace/huawei_smoke.py

# 2) 控制台确认可用规格，填入 HUAWEI_FLAVOR_*；镜像导入后填入 HUAWEI_IMAGE_*
# 3) 昇腾镜像确认 digest 后填 HUAWEI_ASCEND_IMAGE_DIGEST（首次可 SKIP）
# 4) 起服务，后台「算力环境」→ 开班管理 → 一键开班，观察 starting -> running
```

### 失败处理

云 API 4xx/5xx、实例进入 ERROR、建实例超时，都会映射为工作区 **`error`** + 失败原因，
并计入「启动成功率」指标；后台环境列表可一键「重置」重新创建。镜像 digest 不匹配会**拒绝创建**，
避免用到未经 runbook 校验的昇腾镜像。

## 十、API 清单

### 学员端（`/workspaces`）
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /workspaces/plans | 全部课程环境方案（公开） |
| GET | /workspaces/plans/{course_slug} | 单课方案 |
| GET | /workspaces/my | 我的环境列表 |
| POST | /workspaces/start | 启动（幂等；满则排队） |
| POST | /workspaces/{id}/pause \| resume \| stop \| reset | 挂起/恢复/停止/重置 |
| POST | /workspaces/{id}/heartbeat | 心跳（防误挂起） |

### 后台（`/admin/workspaces`，Admin JWT）
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /overview | 概览：总量/状态/成功率/成本/资源池 |
| GET | /list?status=&vendor=&course_slug=&q= | 环境列表 |
| POST | /{id}/suspend \| resume \| stop \| reset | 强制管控 |
| POST | /recycle-now?course_slug=&mode= | 不传=全局空闲回收+补位；传课程=下课（`mode=stop` 停止并保留数据 / `pause` 挂起） |
| POST | /batch-start | 导师一键开班：`{course_slug, user_ids?}`，留空=全部已购学员；容量不足自动排队，已有环境复用 |
| GET/POST | /quotas, /quotas/adjust | 额度基线 / 加购扣减 |
| GET | /costs?days= | 成本看板（日/课程/厂商/Top 学员） |
| GET/POST | /alerts, /alerts/{id}/toggle, /alerts/events/{id}/ack | 告警规则与事件 |
| POST | /scale | 资源池扩容（`{vendor, delta}`，立即补位） |

## 十一、成本看板与告警

- **看板**：概览卡片（今日/7天/30天、成功率、额度使用）→ 每日曲线 → 按课程/厂商 → Top 学员。
- **告警**：三条默认规则（学员单日 ¥20、单工作区 ¥10、平台单日 ¥100）——新库的初始阈值可用
  `WS_ALERT_USER_DAY_CENTS / WS_ALERT_WORKSPACE_CENTS / WS_ALERT_TOTAL_DAY_CENTS`（单位分）预设；
  存量库直接在后台改阈值、启停、事件标记已处理；可接 webhook。

## 十二、运维 Runbook（高频动作）

| 场景 | 动作 |
|---|---|
| 学员说环境打不开 | 后台→算力环境→列表过滤该学员→查看状态/error→「恢复」或「重置」 |
| 某学员跑飞（挂机烧钱） | 列表点「停止」；告警事件里直接定位；可再「挂起」冻结 |
| **导师开班（课前 5 分钟）** | 算力环境→**开班管理**→选课程→「一键开班」→「就绪检查」确认没人掉队；有排队去「资源池」扩容即自动补位 |
| **下课后统一回收** | 开班管理→「下课回收」（停止该课全部环境、保留数据、停止计费） |
| 开班当日人多 | 资源池→nvidia `+5` / ascend `+2` 扩容，排队自动补位（20 人班默认容量 20/6，通常无需扩） |
| 过夜占用 | 每日 07:00 自动强制回收；也可点「一键空闲回收+补位」 |
| 学员额度用完 | 额度管理→该学员该课程「+60m/+480m」，原因记账 |
| 启动大面积失败 | 概览看成功率下降→资源池看容量→云厂商侧查欠费/配额→重置失败环境 |
| 换云厂商/接昇腾 | `WS_PROVIDER=huawei` + AK/SK/项目/网络变量；先跑 `deploy/workspace/huawei_smoke.py` 验证签名；档位/镜像/digest 见「九·补」 |

## 十二·补、两种运营模式

| 模式 | 学员怎么用 | 平台侧重点 | 已支持动作 |
|---|---|---|---|
| **阶段 1：线上买课自学** | 随时在课程页/环境中心开环境，按讲义自己跑 | 成本封顶、体验顺滑 | 额度封顶 + 闲置 15 分钟挂起 + 每日回收 + 买课成功自动开环境 + `/workspaces/guide` 使用指南 |
| **阶段 2：导师授课开班** | 上课前全班环境已就绪，讲师带练 | 课前就绪、掉队可见 | 开班管理：一键开班 / 就绪检查 / 下课回收；容量不足排队、扩容自动补位 |

## 十三、合规声明（对外口径）

- 对外文案：**「随课附赠 X 小时教学 GPU 额度（教学沙箱）」**，不写「无限畅玩」；不承诺就业/薪资/性能。
- 口径已与 `purchase-guide`、`checkout`、`academy.ts` FAQ 统一（图文课含教学沙箱额度，非生产环境承诺）。
- 环境为**教学沙箱**，不承诺「可部署生产」；镜像与页面标注教学合成口径。
- 价格/额度/课时与 `CURRICULUM.md`、`academy.json` 一致；「实测」一律标注教学环境。

## 十四、验收清单（本版本已达成）

- [x] 学员端 `/workspaces` 页、课程页启动区、我的环境中心（启停/挂起/恢复/重置/排队/额度/花费）
- [x] 后台「算力环境」：概览 / 列表管控 / 额度加购 / 成本看板 / 阈值告警 / 资源池扩容
- [x] 按分钟计费流水 + 闲置挂起 + 每日回收 + 额度用尽自动暂停
- [x] NVIDIA / 昇腾分池与适配层、云厂商可插拔（先买云、不自购）
- [x] 启动成功率指标 + 排队补位（扩容下学员环境成功率体验）
- [x] 端到端冒烟：16 项基础 + 7 项排队扩容链路全部通过
- [x] 买课成功 → 环境中心自动开环境；`/workspaces/guide` 新人使用指南
- [x] 导师开班：一键开班（按已购学员）/ 就绪检查 / 下课回收（批量 7 项测试通过）
- [x] GPU 额度对外口径全站统一（purchase-guide / checkout / FAQ / 课程页 / 环境中心）
- [x] 华为云（昇腾优先）适配器接线：AK/SK 签名、ECS 创建/关机/开机/删除、异步轮询（starting→running）、
      公网地址回写、昇腾镜像 digest 门禁、失败计入启动成功率（离线测试 31 项通过）
- [x] `deploy/workspace/huawei_smoke.py` 只读联调脚本（真实账号到手后先验证签名）
- [x] 生产部署样例：`deploy/prod/`（Caddy 自动 HTTPS + 全栈 compose + 备份脚本 + Runbook）
- [x] 华为云接入指南 `docs/huawei-onboarding.md` + 只读资源盘点 `deploy/huawei/list_resources.py`
- [x] sitemap/robots 改为构建时 `SITE_URL` 生成，去掉硬编码占位域名
- [x] 预算告警阈值可配置（`WS_ALERT_*_CENTS`），`.env.example` 补齐环境/华为云/站点变量
