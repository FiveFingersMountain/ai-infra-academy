# 步骤③ 打镜像：镜像分层与多阶段构建（墙 1：换机器就崩）

```course-standard
{"sku":"u2","task":"image"}
```

> 本节目标：检查课包Dockerfile的工作目录、依赖层和启动入口，写出实际构建后的验证步骤。

```mermaid
flowchart LR
 N0["代码与依赖"]
 N1["镜像构建定义"]
 N2["内容身份"]
 N3["启动检查"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：Dockerfile静态检查不等于镜像已构建；镜像能启动不等于业务健康。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.3 步骤③ 打镜像：镜像分层与多阶段构建（墙 1：换机器就崩）｜技术点 (3)

**小王的麻烦**：周三，小王终于把项目复现出来了，准备做成镜像交付。第一个镜像 **2.3GB**，push 到镜像仓库花了 20 分钟；更糟的是，同事在镜像里翻到了他测试用的 API 密钥——因为 `COPY . .` 把整个文件夹都打了进去。

**图解：镜像 = 只读层栈 + 可写容器层**

```text
┌─ 容器层（可写）：运行时产生的文件 ─────────────┐
├─ 层 4：业务代码 app/               变更最频繁  │
├─ 层 3：Python 依赖 /app/deps       变更中等    │ ← 代码变了这层不动 → 缓存命中
├─ 层 2：系统包 / 基础环境            很少变      │
└─ 层 1：python:3.12-slim            基础镜像    │
   变更频率低 → 放前面，构建时才能命中缓存
```

**图解：单阶段 vs 多阶段（体积差在哪）**

```text
【单阶段】pip install 把编译工具、pip 缓存、测试数据全留在镜像里
  → 2.3GB（示意），push 20 分钟，密钥/源码一起被打包

【多阶段】
  builder 阶段：python:3.12-slim → pip install -t /app/deps（编译工具只在这一阶段）
  runner  阶段：python:3.12-slim → COPY --from=builder /app/deps
  → 只带运行产物 <500MB（示意 / 验收标准 <500MB）
```

**三步推导**：

1. **为什么分层决定缓存**：Docker 构建按层做缓存，变更频率越低的层越靠前，改代码时才只重建最后一层；
2. **为什么多阶段能瘦身**：编译器、头文件、`pip` 缓存只在构建期需要，运行期根本用不到，不该进最终镜像；
3. **代入小王算例**：单阶段 2.3GB（含 pip 缓存 + 源码 + 测试数据，示意）→ 多阶段 runner 只带 `deps` 与 `app`，约 <500MB（示意，课程验收线 <500MB），push 时间随之下降。

**代码解读：`scripts/Dockerfile` + `labs/Dockerfile`（多阶段 + 非 root + 健康检查）**

```dockerfile
# scripts/Dockerfile —— 多阶段构建
FROM python:3.12-slim AS builder      # ① 参数设计：基础镜像固定版本，不用 latest
WORKDIR /app
COPY requirements.txt .               # 依赖层在最前：变更频率最低，缓存最容易命中
RUN pip install --no-cache-dir -r requirements.txt -t /app/deps
#                                     ↑ ② 核心逻辑：装到 /app/deps，不污染系统 Python

FROM python:3.12-slim AS runner       # runner 只带运行产物
WORKDIR /app
ENV PYTHONUNBUFFERED=1                # 日志不缓冲，容器里才能实时看到
COPY --from=builder /app/deps ./deps  # 只拷产物，不拷编译工具 / pip 缓存
COPY app/ ./app/
EXPOSE 8000
CMD ["python", "app/main.py"]         # ③ 输出判断：CMD 固定唯一入口，容器起来就跑这个

# labs/Dockerfile 补充两条生产习惯：
#   RUN useradd --create-home learner && USER learner   ← 非 root 运行
#   HEALTHCHECK CMD python -c "...urlopen('/healthz')"  ← 容器级健康检查
# .dockerignore 必须排除：.git / .venv / node_modules / 数据集 / *.key
```

**真实样例输出**（示意，逐行标注口径）：

```bash
# 示意：需要 Docker daemon；本机未启动，按课程验收记录标注
$ docker images academy-qa:lab
REPOSITORY   TAG   IMAGE ID      CREATED     SIZE
academy-qa   lab   a1b2c3d4e5f6  2 min ago   462MB      ← 多阶段结果（验收线 <500MB）
# 反例：单阶段 2.3GB（示意），push 到云镜像仓库约 20 分钟
```

**调优注意事项（实战踩坑）**：

- ⚠️ **密钥写进镜像**：`COPY . .` 或 `ENV API_KEY=...` 都会把密钥烧进层里，镜像一分发就泄露；用 Secret / 环境变量在运行时注入；
- ⚠️ **用 `latest` 标签**：不可追溯，回滚时不知道上一个版本是哪个（详见 3.5）；
- ⚠️ **依赖层放在代码层后面**：每次改一行代码都要全量重装依赖，构建慢十倍；
- ⚠️ **忘记 `.dockerignore`**：把 `.git`、`.venv`、数据集、密钥文件带进构建上下文，镜像又大又危险；
- ✅ **多阶段 + 依赖层在前 + `.dockerignore` + 非 root 运行**，四件事一起做。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task image
```

检查课包Dockerfile的工作目录、依赖层和启动入口，写出实际构建后的验证步骤。

应留证据：Dockerfile、构建命令、待实测项。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
保留构建日志与digest再谈镜像交付；只给latest不能冻结内容。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

换基础镜像后验证ABI、权限与启动探针。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/u2-foundation-camp?unit=standard-u2-project)；[查看实训与环境要求](/courses/u2-foundation-camp/practice)。
