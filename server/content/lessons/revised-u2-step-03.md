# 步骤③ 打镜像：镜像分层与多阶段构建（墙 1：换机器就崩）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-u2-step-03"}
```

<!-- commercial-depth:end -->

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

<!-- commercial-depth:start -->
## 本章实战：把“打成镜像”与“可以交付”分开验收

一个服务在开发者电脑上运行正常，但交付的镜像启动后找不到文件。团队此前只检查构建命令的退出码。你要补的是从构建上下文、工作目录、依赖和启动入口，到容器内实际用户与健康状态的一条可检查链。

本章不要求先租 GPU。先用标准库审查构建定义，再在你已有的 Docker 环境实际构建 CPU 探针服务。尚未构建时不能把静态审查结果写成镜像验证通过。后续换到昇腾推理镜像，还需要驱动挂载、设备权限、CANN 和框架兼容检查，CPU 镜像不是那部分的替代品。

### 图上的三个边界

第一条边界是构建机：COPY 的源相对于构建上下文，不是相对于你想象的任意磁盘位置。第二条是镜像：构建阶段看到的文件不一定存在于最终阶段。第三条是运行容器：工作目录、环境变量、挂载与用户权限会改变程序看到的路径。

依赖层先于经常变化的业务代码，有机会减少重复安装；但使用缓存不能证明依赖安全或可复现。多阶段构建能减少最终镜像中的构建工具，不能自动保证动态链接库、证书或模型文件齐全。

| 具体检查 | 失败表现 | 应保留的证据 |
| --- | --- | --- |
| COPY 与构建上下文 | 构建时找不到文件，或复制了错误目录 | 构建目录、命令、.dockerignore |
| WORKDIR 与启动入口 | 镜像构建成功，启动才报文件不存在 | 容器日志、入口命令、实际工作目录 |
| 非 root 用户 | 本机能写，容器内 Permission denied | UID/GID、挂载权限、写入目标 |
| 配置与密钥 | 环境串用，或敏感内容进入镜像层 | 配置来源；不提交真实密钥 |
| tag 与 digest | 同名标签在另一次拉取后变了内容 | 构建日志、镜像身份与检索日期 |

### 静态实验：找问题，不伪造构建成功

```bash
python run_chapter.py --case baseline --out definition-baseline
python run_chapter.py --case fault --out definition-fault
python run_chapter.py --case transfer --out definition-transfer
```

基线已经包含工作目录、非 root 用户和启动命令，但基础镜像使用可变标签，仍应留下 `mutable-base-image`。故障组再去掉工作目录和启动命令，并以 root 运行；迁移组换工作目录与 ENTRYPOINT，检查器不应因为没有 CMD 就误判它没有入口。

输出中的 `image_built=false` 不是故障，而是对工具能力的准确描述。检查器只是有限的教学静态分析器，不解释整个 Dockerfile 语言，不能发现所有多阶段、挂载或 ABI 问题。不要把消除它的提示当成安全认证。

### 在已有 Docker 环境完成真实构建

包内提供 demo_service.py 与 Dockerfile。在解压目录执行：

```bash
docker build -t academy-chapter-probe:local .
docker image inspect academy-chapter-probe:local
docker run --rm -p 127.0.0.1:8080:8080 academy-chapter-probe:local
```

另开终端访问 /healthz 和 /readyz，记录构建、启动、实际 UID 和响应。基础镜像 digest 从你实际使用的镜像仓库查询并核对，不照抄教学占位值。若本机没有 Docker，可先完成静态实验并注明“构建未执行”，本章交付档位不能标为真实容器通过。

故意把启动文件名改错，观察构建与运行的失败阶段；然后恢复入口，再重走同一路径。不要用后台进程残留的 200 响应冒充新容器成功，核对映射端口、容器身份与版本字段。

```answer
构建成功证明构建流程按当前条件结束，不证明最终镜像含有运行依赖，也不证明进程可以用目标用户启动。静态基线保留可变基础镜像提示是正确结果。迁移组的 ENTRYPOINT 是合法入口形式，检查不应仅寻找 CMD。真实构建验收至少包含镜像身份、启动日志和容器内用户路径验证；缺其中一项就无法把定义审查升级成实际交付结论。
```

### 独立交付

提交一份修正后的定义、一份故障定义、对应检查结果和实际构建记录；没有 Docker 时明确留空构建证据。迁移到 NPU 镜像时，另做“主机—容器—运行时—业务请求”核对表，保留设备检查与模型启动证据。不能因为容器里可以 import Python 包就宣称 NPU 已可用。

原始依据：[Docker 构建实践](https://docs.docker.com/build/building/best-practices/)、[多阶段构建](https://docs.docker.com/build/building/multi-stage/)、[Dockerfile 参考](https://docs.docker.com/reference/dockerfile/)。
<!-- commercial-depth:end -->
