# 完整讲义与学习安排 · AI 工程底座：从代码到上线

> 本页收录刷新后的课程讲义和学习安排。图文阅读、代码运行与实际 GPU / 多卡实验分别进行；讲义中的班型、算力和人工服务安排以购买订单实际约定为准。

[打开本课配套代码与下载](/courses/u2-foundation-camp/code)

# u2 · AI Infra 就业底座营（8 周）

> 适用版本：Ubuntu 24.04 / Python 3.12 / Docker 27 / Kubernetes 1.32 / Prometheus 3.x
> 课程编号：u2 ｜ 总学时：64~80h ｜ 班型：小班 ≤50 ｜ 价格带：¥1,980~2,980
> 前置：u1 测评通过，或 g2 结业；会任意一门语言的基础语法即可，不要求 AI 基础
> 上游文档：`CURRICULUM.md` 第 3、5、6、7、8 节

---

## 1. 课程定位

**一句话**：把“会写点代码”的人，训练成“能把一个 AI 服务部署上云、能被监控、能被别人接手”的初级工程师。

这门课不是算法课，也不是 K8s 认证班。它解决的是招聘方最常抱怨的三件事：

1. 简历上写了 Docker/K8s，但没真正部署过一个有状态服务；
2. 项目只能在自己电脑上跑，换台机器就崩；
3. 服务上线后不知道它在干什么——没有日志、没有指标、没有告警。

结课时学员手里应该有一个**可复现、可监控、可讲解**的 RAG 问答服务，跑在云上，有 CI、有看板、有压测数据。

**在整棵树里的位置**：L0 + L1 的主体，D 方向的入口。它是 u3 的强制前置，也是 p 线“非科班转岗”的补基础通道。

---

## 2. 适合与不适合

### 适合

- 大二~大四、研一，准备找第一份 AI 应用 / Infra / 平台实习；
- 已工作 0~2 年，做 CRUD 或数据分析，想转到 AI 工程方向；
- 会 Python 基础语法，但没系统用过 Linux、Docker、K8s；
- 能保证每周 8~10 小时（4h 直播 + 4~6h 实验）。

### 不适合

- 完全没写过代码、也没打算投入时间补 L0 的人 → 先上 g2；
- 已经能独立在 K8s 上部署有状态服务、配过 Prometheus 的人 → 直接上 u3 或 p1；
- 想学模型训练 / CUDA / 微调的人 → 本课不教，去看 p4；
- 想靠 8 周“包就业”的人 → 本课不承诺就业，只交付作品与能力。

---

## 3. 前置与开营测评

**硬性前置**：无编程语言门槛，但必须完成 u1 测评。

**开营测评（30 分钟，在线）**

| 模块 | 题量 | 考察点 | 低于阈值怎么办 |
|---|---|---|---|
| 命令行 | 8 | cd/ls/grep/管道/权限/进程 | 进入免费预科周（录播 + 助教） |
| Python | 8 | 变量/循环/函数/文件/异常 | 预科周补 Python 基础 |
| 网络 | 5 | IP/端口/DNS/HTTP | 预科周补网络常识 |
| Git | 4 | clone/commit/branch | 预科周补 Git |

- 总分 ≥ 60：正常入班；45~59：入班 + 预科周必做；< 45：建议先上 g2，或延期一期。
- 预科周不额外收费，但占用开课前一周，需学员确认时间。

**环境要求**：一台能上网的电脑（Windows/macOS 均可），浏览器；不需要本地 GPU，不需要装 CUDA。

---

## 4. 可验证目标

结课时，学员必须能独立完成以下动作（对应 L0/L1 验收标准）：

1. 在 Linux 云主机上从零配好 Python 环境，用 `uv` 管理依赖，写出可被别人运行的脚本；
2. 写一个多阶段 `Dockerfile`，把 FastAPI 服务镜像压到合理体积，并用 compose 起服务；
3. 在 K8s 上部署该服务，配置 ConfigMap/Secret、探针、资源限制与滚动更新；
4. 用 GitHub Actions 实现“提交即构建镜像并触发部署”的最小 CI/CD；
5. 用 Prometheus + Grafana 做出至少 4 个面板（QPS、P95 延迟、错误率、GPU/内存），并配置一条告警；
6. 用 FastAPI 暴露一个 RAG 问答接口，包含引用、拒答与基础评测脚本；
7. 写出一份包含基线、优化、成本换算与局限的结业报告，并能讲 10 分钟。

**不包含**：模型训练、CUDA 编程、多卡推理、K8s 源码级原理。

---

## 5. 模块大纲

| 周 | 模块 | 关键内容 | 实验 | 产出 |
|---|---|---|---|---|
| W0 | 开营 + 预科 | 课程地图、环境检查、学习方法；命令行/Python/Git 补强 | 环境自检脚本 | 环境就绪截图 |
| W1 | Linux 与工程化 | 文件系统、权限、进程、日志、Shell 管道；venv/uv、项目结构、异常与日志 | Lab1：把一段“能跑”的脚本改成可维护项目 | 可运行项目仓库 |
| W2 | 网络与容器 | IP/端口/DNS/HTTP/SSH 隧道；镜像分层、多阶段构建、compose、数据卷 | Lab2：容器化 FastAPI + Redis | 镜像 + compose 文件 |
| W3 | Kubernetes 基础 | Pod/Deployment/Service/Ingress、ConfigMap/Secret、探针、资源 requests/limits | Lab3：把服务部署到共享 K8s 集群 | 可访问的部署 |
| W4 | 交付流水线 | Git 分支模型、GitHub Actions、镜像仓库、滚动更新与回滚、12-Factor | Lab4：提交即构建 + 一键回滚 | CI 流水线 |
| W5 | 监控与可观测 | 指标/日志/追踪三件套；Prometheus 抓取、Grafana 面板、告警规则、SLI/SLO 入门 | Lab5：4 面板 + 1 条告警 | 监控看板 |
| W6 | 服务化与压测 | FastAPI 工程结构、鉴权、限流、超时与重试；wrk/locust 压测、P95/P99 | Lab6：给 RAG 服务加限流并压测 | 压测报告初稿 |
| W7 | RAG 应用实战 | 分块、Embedding、混合检索、重排、引用、拒答、hit@k 评测（复用 RAG 课程资产） | Lab7：做出带引用的问答服务 | 可演示的 RAG 服务 |
| W8 | 结业项目 | 需求澄清、架构图、部署、监控、压测、报告写作、答辩 | Capstone | 作品仓库 + 报告 + 答辩 |

**每周节奏**：1 次直播（2h，讲机制 + 演示）+ 1 次答疑（1h）+ 实验（4~6h）。实验必须当周提交，逾期 3 天内补交按 80% 计分。

### 5.1 系统架构：一个 AI 服务的工程分层视图

从“本机能跑的脚本”到“云上能被接手的服务”，一共六层。每一层解决一类问题，也对应一类故障。

| 层 | 解决什么 | 关键产物 | 最常见的坑 |
|---|---|---|---|
| L1 代码与依赖 | 换台机器还能跑 | `uv` + `pyproject.toml` + 固定版本 + 入口脚本 | 硬编码路径、`pip freeze` 不可复现 |
| L2 运行环境 | 环境与代码一起交付 | 多阶段 `Dockerfile` + `.dockerignore` | 把密钥打进镜像、用 `latest` 标签 |
| L3 调度 | 流量只到健康副本 | Deployment / Service / Ingress / 探针 / 资源限制 | 忘配 readinessProbe，流量打空 |
| L4 交付 | 每次发布可追踪、可回退 | GitHub Actions + 镜像 tag=commit sha + 滚动更新 | 回滚靠“上次的命令”，没脚本 |
| L5 可观测 | 上线后知道它在干什么 | Prometheus + Grafana + 日志 + 告警 | 只配 CPU，不配业务指标 |
| L6 业务质量 | 回答对不对、值不值 | RAG 评测（hit@k / MRR / 拒答）+ 成本核算 | 用“感觉回答得不错”验收 |

**一句话**：前四层保证“能跑且能交出去”，后两层保证“跑得好且有证据”。多数初学者的差距不在写代码，而在 L2~L5 任何一层断了，服务就“只能在自己电脑上跑”。

### 5.2 关键技术微观拆解

#### (1) 可复现项目：为什么“能跑”不等于“可复现”

可复现 = 别人拿到你的仓库，按 README 三步内能跑起来，且结果一致。四个硬条件：

- 依赖锁定：`pyproject.toml` 写明 Python 版本与依赖版本，而不是 `pip install xxx` 后不记录；
- 入口单一：`README` 只给一个启动命令，其余参数走配置文件或环境变量；
- 路径不硬编码：用 `Path(__file__).resolve().parent` 或环境变量，禁止 `C:\Users\...` 这类绝对路径；
- 日志与异常：模块化日志（`logging` + 级别 + 时间戳），错误信息包含“什么失败 + 建议动作”。

#### (2) Linux 排障最小链：进程 → 端口 → 日志 → 网络

排查顺序是固定套路，不靠猜：

```
服务没响应？→ 进程在吗（ps / systemctl status）
  ↓ 在
端口在听吗（ss -tlnp | grep :8000）
  ↓ 在
看日志（journalctl -u svc -f 或 tail -f app.log）
  ↓ 正常
本机 curl 127.0.0.1:8000/healthz
  ↓ 通
防火墙/安全组/云网关是否放行
```

#### (3) 镜像分层与多阶段构建

镜像 = 一系列只读层 + 可写容器层。**分层决定了缓存与体积**：

- 变更频率越低的依赖（`requirements` / 系统包）越靠前，构建时才能命中缓存；
- 多阶段构建：builder 阶段装编译工具，runner 阶段只带运行所需产物，镜像能瘦一个数量级；
- `.dockerignore` 排除 `.git`、`node_modules`、`.venv`、数据集，避免把敏感或冗余文件带进上下文。

#### (4) K8s 调度与探针：为什么 readiness 比 liveness 更常用

- 调度：Scheduler 看 `resources.requests`（可调度性）与 `limits`（运行时上限）做节点分配；两者不填等于“任意节点可跑，但谁都不保证它够资源”。
- 探针三兄弟：
  - `startupProbe`：冷启动慢时用，过了才启用下面两个；
  - `readinessProbe`：就绪才接流量——**部署/滚动更新最该配它**；
  - `livenessProbe`：死了重启容器——配置不当会在流量高峰误杀。
- 一句话：readiness 管“要不要把流量给它”，liveness 管“要不要把它杀掉重启”，两者职责不同，不能混。

#### (5) CI/CD 与回滚：镜像 tag 就是发布凭证

- 每次 push 都构建并打上 `<commit-sha>` 的镜像 tag，部署文件引用该 tag——**提交、镜像、部署三者可追溯**；
- 滚动更新参数：`maxSurge`（最多多出几个新副本）、`maxUnavailable`（允许几个旧副本先下线）；
- 回滚必须是一条命令或一个脚本：`kubectl rollout undo deployment/xxx`，而不是翻聊天记录找上次的命令。

#### (6) 可观测三件套：指标、日志、追踪

- 指标（Prometheus）：QPS、P95 延迟、错误率、饱和度——回答“现在是不是变慢了”；
- 日志：结构化（JSON）、有 trace_id——回答“到底发生了什么”；
- 追踪：跨服务链路——回答“慢在哪一段”。
- SLI / SLO：先把“可用性”定义成可测的指标（如“2s 内返回且非 5xx 的请求占比”），再设目标（如 99.5%），告警才有意义。**没有指标的优化都是猜。**

#### (7) RAG 评测口径：hit@k、MRR 与拒答混淆矩阵

- `hit@k`：前 k 条结果里是否命中正确文档——分子是“命中的查询数”，分母是“查询总数”；
- `MRR`：第一个正确结果的排位倒数，取平均——惩罚“排得太靠后”；
- 拒答混淆矩阵：四格 = 该答答对 / 该答答错 / 不该答拒了 / 不该答却答了；**“不该答却答了”最危险**。
- 引用验证：答案里的每个引用，必须能回指到检索结果中的原文段落，否则引用是装饰品。

#### (8) 服务可靠性：超时、重试、限流与幂等

- 时间预算：给“调用模型/下游”设超时，并预留排队与网络余量；超时算进端到端 SLO；
- 重试要退避 + 抖动，只对幂等操作重试；
- 限流：按 token 预算而不是请求数（长请求和短请求耗能差很多）；
- 幂等：重复提交不产生重复副作用（给请求一个 id，下游按 id 去重）。

### 5.3 代码样例（可运行，中文注释）

> 以下脚本与 `labs/` 起步包一一对应，全部仅用 Python 标准库，CPU 可直接跑。

#### 样例 1：RAG 检索评测（Hit@k / MRR / 拒答混淆矩阵）

```python
# rag_eval.py —— 用 3 条小样本把评测口径算一遍
# 用法：python rag_eval.py
SAMPLE = [
    {"q": "年假有几天", "docs": ["政策：年假 5 天起", "制度：考勤"], "expected": ["年假 5 天起"]},
    {"q": "报销上限",   "docs": ["制度：考勤", "政策：报销上限 8000"], "expected": ["报销上限 8000"]},
    {"q": "怎么用打印机", "docs": ["政策：年假", "制度：考勤"], "expected": []},   # 不该答
]

def evaluate(items):
    hits = mrr = refusals = bad_answer = 0
    for it in items:
        expected = set(it["expected"])
        top = it["docs"][:1]
        if not expected and not top:            # 不该答且拒了 ✓
            refusals += 1
        elif expected and top and top[0] in expected:   # 该答且命中 ✓
            hits += 1; mrr += 1.0
        else:                                   # 该答没答对 / 不该答却答了 ✗
            bad_answer += 1
    n = len(items)
    print(f"Hit@1 = {hits/n:.0%}   MRR = {mrr/n:.2f}   正确拒答 = {refusals}/{n}")
    print("结论：分母是查询总数；‘不该答却答了’按坏样本单独记，不看检索分数")

if __name__ == "__main__":
    evaluate(SAMPLE)
```

#### 样例 2：显存预算（推理版）

```python
# memory_budget.py —— 单卡 KV 显存账，预判并发上限
# 用法：python memory_budget.py
LAYERS, KV_HEADS, HEAD_DIM, CONTEXT = 28, 4, 128, 4096
BYTES = 2                                            # FP16
per_token = 2 * LAYERS * KV_HEADS * HEAD_DIM * BYTES # K/V 各一份
concurrency = 32
kv_gib = per_token * concurrency * CONTEXT / (1024**3)
print(f"每 token KV = {per_token/1024:.1f} KiB")
print(f"并发 {concurrency} × 上下文 {CONTEXT} → KV 合计 {kv_gib:.2f} GiB")
print("教训：显存是算出来的。‘感觉够用’在并发上来时就会 OOM")
```

#### 样例 3：成本核算（每千次问答）

```python
# cost.py —— 每千次问答成本（CPU 场景）
# 用法：python cost.py
per_request = 0.02          # 每次问答折合的算力/调用成本（元，按云价填）
qps = 5                     # 平均并发
cost_per_1k = per_request * 1000
monthly = per_request * qps * 3600 * 24 * 30
print(f"每千次问答成本 ≈ {cost_per_1k:.1f} 元")
print(f"按平均 {qps} QPS 24h 跑，月成本 ≈ {monthly:,.0f} 元")
print("口径：单价要写清来源；成本报告必须含闲置与失败重试，才算完整")
```

#### 样例 4：多阶段 Dockerfile（镜像 < 500MB）

```dockerfile
# Dockerfile —— 多阶段构建：builder 编译/装依赖，runner 只带产物
FROM python:3.12-slim AS builder
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt -t /app/deps

FROM python:3.12-slim AS runner
WORKDIR /app
ENV PYTHONUNBUFFERED=1
COPY --from=builder /app/deps ./deps
COPY app/ ./app/
EXPOSE 8000
CMD ["python", "app/main.py"]
```

#### 样例 5：Deployment + 探针 + 资源限制

```yaml
# deployment.yaml —— 就绪才接流量，资源有上限
apiVersion: apps/v1
kind: Deployment
metadata:
  name: qa-svc
spec:
  replicas: 2
  selector: {matchLabels: {app: qa-svc}}
  template:
    metadata: {labels: {app: qa-svc}}
    spec:
      containers:
        - name: app
          image: registry.example/qa-svc:<COMMIT_SHA>   # 用 commit sha，不用 latest
          ports: [{containerPort: 8000}]
          resources:
            requests: {cpu: "250m", memory: "256Mi"}
            limits:   {cpu: "500m", memory: "512Mi"}
          readinessProbe:
            httpGet: {path: /healthz, port: 8000}
            initialDelaySeconds: 5
            periodSeconds: 10
```

#### 样例 6：GitHub Actions 最小 CI

```yaml
# ci.yml —— 提交即构建镜像；镜像 tag = commit sha
name: build
on: {push: {branches: [main]}}
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: docker build & push
        env:
          IMAGE: registry.example/qa-svc
          SHA: ${{ github.sha }}
          TOKEN: ${{ secrets.REGISTRY_TOKEN }}
        run: |
          docker build -t $IMAGE:$SHA .
          echo "$TOKEN" | docker login --username ci --password-stdin
          docker push $IMAGE:$SHA
```

### 5.4 业界实践（真实可查，注明口径）

- **十二要素（12-Factor）**：云原生应用配置、日志、进程模型的经典清单；课程 L1~L4 的验收标准大多源自它（[12factor.net/zh_cn](https://12factor.net/zh_cn/)）。
- **Docker 官方最佳实践**：分层顺序、`.dockerignore`、非 root 运行、单一职责（[docs.docker.com/build/building/best-practices](https://docs.docker.com/build/building/best-practices/)）。
- **Kubernetes 生产指南**：探针、资源管理、滚动更新的官方建议（[kubernetes.io/docs](https://kubernetes.io/docs/)）。
- **SRE 手册（Google）**：SLI/SLO、告警与故障响应的行业参考（[sre.google/sre-book](https://sre.google/sre-book/table-of-contents/)）。
- **RAG 评测口径**：Hit@k / MRR 的定义与局限在信息检索教材与 Lucene/Elasticsearch 文档中一致；引用验证与拒答边界见本课程 RAG 章节。

**使用原则**：官方文档是必要资料；课程提供的是有顺序的路径、对照实验与验收标准。报告里写自己测到的数，不写“别人说的数”。

### 5.5 测试与验收（命令 + 检查清单）

**环境自检（每节课前 5 分钟）**

```bash
python --version && docker version --format "{{.Server.Version}}"   # 版本对齐
kubectl cluster-info                                                 # 集群可达
curl -s http://127.0.0.1:8000/healthz | head -1                    # 本机服务活着
```

**验收检查清单（Lab 与 Capstone 通用）**

| # | 检查项 | 通过标准 | 证据形式 |
|---|---|---|---|
| 1 | 可复现 | 按 README 三步跑通；依赖文件完整 | 干净环境重跑记录 |
| 2 | 镜像体积 | 多阶段后 < 500MB；无敏感信息 | `docker images` + `.dockerignore` |
| 3 | 探针与资源 | 有 readiness/startup；requests/limits 齐全 | manifest 文件 |
| 4 | 可追溯发布 | 镜像 tag = commit sha；回滚一条命令 | CI 日志 + 回滚记录 |
| 5 | 业务监控 | ≥4 面板 + 1 条真实触发过的告警 | 看板截图 + 告警记录 |
| 6 | 评测证据 | ≥20 条 qrel，hit@3 / MRR / 拒答齐全 | 评测脚本 + 原始输出 |

**验收不过的处理**：先定位“口径错 / 变量混 / 证据缺失”，再重做；讲师只打回不代跑。

### 5.6 常见坑与排障清单（照着查，不用猜）

| 现象 | 最可能原因 | 排查命令/动作 | 处理 |
|---|---|---|---|
| 换机器跑不起来 | 依赖没锁定、路径硬编码 | `pyproject.toml`、`grep` 绝对路径 | 锁版本 + 用环境变量 |
| 镜像巨大（几个 GB） | 没多阶段、把构建产物全带进 | `docker history` 看每层 | 分阶段 + `.dockerignore` |
| 部署后 502/无响应 | 没配 readinessProbe、探针路径错 | `kubectl describe pod` 看 events | 加探针；验证 `/healthz` 路径 |
| 回滚失败 | 镜像 tag 不可追溯 | 查部署引用的镜像 sha | 统一 commit sha 打 tag |
| 告警不触发 | SLI 定义错、阈值拍脑袋 | 用历史数据算 P95 分布 | 先定 SLI 再定阈值 |
| 压测 QPS 低 | 客户端并发不足 / 服务端限流 | `top` 看客户端、看排队 | 扩容压测机 / 调限流 |
| RAG 答得不对 | 检索没截断、prompt 无约束 | 看 top-k 原文与 prompt | 截断 + 拒答规则 + 评测 |
| 重启容器丢数据 | 没挂数据卷 | `docker inspect` 看 mounts | 加 volume / PVC |

**排障顺序（三步）**：先确认“哪个层断了”（代码 / 环境 / 调度 / 交付 / 监控 / 业务）→ 再在该层找最小证据链 → 最后才改配置。**先分层，再动手，别乱重启。**

### 5.7 扩展阅读与工具链

- **文档**：Python 官方教程（[docs.python.org/3/tutorial](https://docs.python.org/3/tutorial/)）、Docker 最佳实践（[docs.docker.com](https://docs.docker.com/)）、Kubernetes 官方文档（[kubernetes.io/zh-cn/docs](https://kubernetes.io/zh-cn/docs/)）、Prometheus 文档（[prometheus.io/docs](https://prometheus.io/docs/)）。
- **工具**：`uv`（依赖管理）、`docker` / `docker compose`、`kubectl` / `k9s`、GitHub Actions、`promtool check rules`、`wrk` / `locust`、`jq`。
- **建议的下一步**：做完 W7 后，把 `labs/qa_service.py` 跑起来（`python labs/qa_service.py --port 8000`），配合 `/metrics` 与一条真实告警，就是面试时最能讲的 10 分钟。

---

## 6. 实验与结业项目

### 6.1 七个实验（必做）

| 实验 | 任务 | 验收标准 | 常见坑 |
|---|---|---|---|
| Lab1 | 脚本工程化 | 有 README、依赖文件、日志、异常处理；别人能按 README 跑通 | 硬编码路径、裸 `print` 当日志 |
| Lab2 | 容器化 | 镜像 < 500MB（多阶段）、compose 一键起、数据持久化 | 用 `latest` 标签、把密钥写进镜像 |
| Lab3 | K8s 部署 | 有探针、资源限制、ConfigMap/Secret；滚动更新不中断 | 忘配 readinessProbe 导致流量打空 |
| Lab4 | CI/CD | push 触发构建；镜像带 commit sha；回滚一条命令 | 把 token 写进 workflow |
| Lab5 | 监控 | 4 面板 + 1 告警；告警能真实触发一次 | 只配 CPU，不配业务指标 |
| Lab6 | 压测 | 有并发梯度、P95/P99、瓶颈结论 | 只测单请求，不看并发 |
| Lab7 | RAG 服务 | 引用可点、无答案会拒答、有 hit@k 脚本 | 检索结果不截断、Prompt 无约束 |

### 6.2 结业项目（Capstone）

**题目**：把一个内部知识库（课程提供 3 份样例文档，也可用自己公司的脱敏文档）做成可上线的问答服务。

**必须包含**

1. 架构图（请求链路 + 数据流 + 部署拓扑）；
2. 部署产物：Dockerfile、K8s manifests 或 compose、CI 配置；
3. 监控：至少 4 个指标面板 + 1 条告警规则；
4. 评测：≥20 条 qrel，报告 hit@3 / MRR / 拒答准确率；
5. 压测：并发 1/8/32 三档，报告 QPS、P95、错误率；
6. 成本：按云 GPU/CPU 单价换算“每千次问答成本”；
7. 复盘：三个做得好的点、两个没解决的坑、下一步计划。

**提交形式**：Git 仓库 + README + 8 页以内报告 + 10 分钟录屏或现场答辩。

---

## 7. 考核与结业

| 项目 | 权重 | 评分要点 |
|---|---|---|
| 作业/实验（7 次） | 40% | 是否跑通、是否可复现、是否有基本工程规范 |
| 结业项目 | 40% | 按 CURRICULUM 6.3 的五项 rubric，各 8 分 |
| 报告与答辩 | 20% | 结构、数据、取舍、表达、问答 |

- 及格线：60 分；缺勤 > 1/3 直播不予结业。
- 未通过：6 个月内可免费重读一次。
- 证书：结业证书（注明非学历教育、非职业资格、不构成就业承诺）。

---

## 8. 交付物清单

**给学员**

- 8 周讲义（Markdown + PDF）
- 8 周学习地图 / 每周任务卡（`u2-weekly-map.md`，每周目标/必做/产出/验收）
- 7 个实验手册 + 起始代码 + 参考实现（结课后开放）
- 结业项目模板仓库（含 CI、manifests、监控配置）
- 报告模板（含成本换算表、压测表）
- 环境自检脚本 + 常见故障 FAQ
- 回放（12 个月）

**给讲师/助教**

- 讲师版讲义（含讲解要点、时间分配）
- 作业评分 rubric + 参考答案
- 每周直播脚本与演示 checkpoint
- 学员常见问题库（每期更新）

---

## 9. 首课 90 分钟逐段脚本

> 目标：让学员在第一天就看到“一个服务从本机到云上”的完整链路，并明确 8 周后的样子。

| 时间 | 环节 | 内容 | 讲师动作 |
|---|---|---|---|
| 0~5 | 开场 | 自我介绍（真实履历）、课程规则、群与答疑时间 | 不吹背景，只讲做过什么 |
| 5~12 | 痛点 | 展示三个真实翻车场景：换机跑不起来、上线无监控、并发一高就 502 | 让学员在聊天区打“遇到过几个” |
| 12~25 | 地图 | 8 周路线图、每周产出、结业标准；说明“不教什么” | 明确边界，降低预期偏差 |
| 25~45 | 演示 | 现场把一个 FastAPI 服务容器化 → 推到镜像仓库 → 在 K8s 起 Pod → 浏览器访问 | 提前录好备份，防止现场网络故障 |
| 45~60 | 拆解 | 回放刚才的链路：镜像分层、Pod 调度、Service 转发、探针 | 用一张图讲清“请求怎么到达容器” |
| 60~78 | 动手 | 学员跑环境自检脚本，提交截图；助教在群里收集失败案例 | 现场解决 2~3 个典型环境问题 |
| 78~86 | 作业 | 布置 W1 实验：把一段脚本工程化；说明评分标准 | 展示一个“及格版”和一个“优秀版” |
| 86~90 | 答疑 | 收集问题，约定下周答疑时间 | 把高频问题记入 FAQ |

**首课成功标准**：≥80% 学员完成环境自检；≥60% 学员能在直播结束前访问到自己的服务（哪怕是本地容器）。

---

## 10. 讲师提示

- **不要一上来讲 K8s 架构图**。先让服务跑起来，再解释它为什么能跑。
- **每节课只留一个“必须记住”的结论**。W2 是“镜像要可复现”，W5 是“没有指标的优化都是猜”。
- **演示必须有备份**。云控制台、镜像仓库、网络都可能在直播时出问题，提前录屏。
- **作业评分要公开 rubric**。学员最怕“感觉被判低了”，给分项表能减少 80% 争议。
- **主动展示失败案例**。把“我当年把密钥提交到 GitHub”讲出来，比讲十条规范有效。
- **控制多卡/大模型冲动**。本课统一 7B + 量化，谁提出跑 70B，直接把成本表贴给他看。
- **结业答辩严一点**。让学员习惯被追问“为什么”，这是面试的真实状态。
- **合规**：任何时候都不说“学完就能找到工作”，只说“你会有这三个作品和这套表达”。

---

## 学习安排与任务卡

# u2 · AI 工程底座：从代码到上线 —— 8 周学习地图 / 每周任务卡

> 用途：打印出来贴屏幕边。每周只看「目标 / 必做 / 产出 / 验收」四行，其余细节回到讲义对应章节。
> 周主题与课程大纲（`/courses/u2-foundation-camp`）逐周一致；讲义第 5 节是同一内容的教学展开。
> 价格带 ¥1,980~2,980（课程卡为准）；本课不需要 GPU，全部实验在 CPU 云主机或本地完成。
> 代码起步包见课程代码页（`/courses/u2-foundation-camp/code`），`labs/` 六个实验全程标准库可跑。

## 八周一览

| 周 | 主题 | 必做实验 | 当周产出 | 验收一句话 |
|---|---|---|---|---|
| W1 | 工程契约与开发环境 | Lab1 脚本工程化 | 可运行项目仓库 | 换一台干净机器按 README 三步跑通 |
| W2 | Linux 与网络排障 | Lab2 排障证据链 | 三类故障记录 | 能按“进程→端口→日志→网络”定位，不靠猜 |
| W3 | 容器交付 | Lab3 容器化服务 | 镜像 + compose | 多阶段 < 500MB，无密钥、可一键起 |
| W4 | Kubernetes 基础 | Lab4 K8s 部署 | 可访问部署 | 探针 + 资源限制齐全，滚动更新不断服 |
| W5 | 发布与回退 | Lab5 CI/CD | CI 流水线 | 镜像 tag = commit sha，回滚一条命令 |
| W6 | 可观测与服务可靠性 | Lab6 监控告警 | 看板 + 告警 | ≥4 面板，1 条告警真实触发过 |
| W7 | RAG 评测与工具边界 | Lab7 评测 + 服务保护 | 评测表 + 限流压测 | hit@k / MRR / 拒答有分母，限流有梯度 |
| W8 | 毕业交付与答辩 | Capstone 终审 | 作品仓库 + 报告 + 答辩 | 被追问 10 分钟，每个数字有来源 |

---

## W1 · 工程契约与开发环境

| 项 | 内容 |
|---|---|
| 目标 | 把一个“能跑的脚本”变成别人能按 README 复现的项目，并写出工程验收单 |
| 必做 | ① 读完讲义 5.1 与 5.2(1)；② 用 `uv` 建项目、锁依赖、固定 Python 版本；③ 消除硬编码路径，模块化日志与异常；④ 写 README + 验收单 |
| 产出 | 可运行项目仓库（入口单一 + 依赖锁定 + README） |
| 验收 | 换一台干净机器按 README 三步跑通；日志有级别、错误信息含建议动作 |
| 工时 | 8~10h（讲义 3h + 实验 5~6h + 文档 1h） |
| 常见坑 | 硬编码路径；`pip freeze` 当依赖文件；日志全用 `print` |
| 记忆点 | “能跑”是起点，“可复现”才是交付标准 |
| 关联实验 | Lab1（讲义 6.1） |

## W2 · Linux 与网络排障

| 项 | 内容 |
|---|---|
| 目标 | 建立排障最小证据链：进程 → 端口 → 日志 → 网络 |
| 必做 | ① 读完讲义 5.2(2)；② 制造并定位三类故障（端口被占 / 日志报错 / 网络不通）；③ 每条故障留命令、输出与结论 |
| 产出 | 三类故障的证据链记录 |
| 验收 | 能说出“为什么先查进程而不是先看配置”；证据链可复现 |
| 工时 | 8~10h |
| 常见坑 | 直接改配置不收集证据；防火墙和安全组傻傻分不清；把应用日志当全部 |
| 记忆点 | 排障是分层排除，不是读心术 |
| 关联实验 | Lab2（讲义 6.1） |

## W3 · 容器交付

| 项 | 内容 |
|---|---|
| 目标 | 用多阶段构建把服务做成可复现、可交付的镜像 |
| 必做 | ① 读完讲义 5.2(3) 与 5.3 的 Dockerfile；② 多阶段构建 + `.dockerignore`；③ compose 一键起服务并验证数据卷；④ 检查镜像内无密钥 |
| 产出 | 镜像（< 500MB）+ compose 文件 + `.dockerignore` |
| 验收 | 干净机器 `docker compose up` 能起；`docker history` 每层能解释；镜像无敏感信息 |
| 工时 | 8~10h |
| 常见坑 | 用 `latest` 标签；把 token 写进镜像；不写 `.dockerignore` 导致上下文巨大 |
| 记忆点 | 镜像要可复现：同样的 Dockerfile，任何机器起出来一样 |
| 关联实验 | Lab3（讲义 6.1） |

## W4 · Kubernetes 基础

| 项 | 内容 |
|---|---|
| 目标 | 让流量只到达健康副本：探针、资源限制、滚动更新 |
| 必做 | ① 读完讲义 5.2(4)；② 写 Deployment + Service + 探针 + requests/limits；③ 滚动更新一版并验证不断服；④ 复现“没配 readiness 会怎样” |
| 产出 | 可访问的部署（manifest 齐全） |
| 验收 | 探针与资源限制齐全；滚动更新期间请求不中断；能解释 readiness/liveness 分工 |
| 工时 | 10~12h |
| 常见坑 | 忘配 readinessProbe 流量打空；liveness 误杀；requests/limits 不填 |
| 记忆点 | readiness 管接流量，liveness 管重启，别混着用 |
| 关联实验 | Lab4（讲义 6.1） |

## W5 · 发布与回退

| 项 | 内容 |
|---|---|
| 目标 | 提交即构建，发布可追溯，回滚一条命令 |
| 必做 | ① 读完讲义 5.2(5) 与 5.3 的 ci.yml；② 配 GitHub Actions 构建并推送 commit sha 镜像；③ 完成一次发布 + 一次回滚，留记录 |
| 产出 | CI 流水线 + 回滚脚本 |
| 验收 | 镜像 tag = commit sha；回滚是脚本不是“上次的命令”；提交、镜像、部署三者可追溯 |
| 工时 | 8~10h |
| 常见坑 | 把 token 写进 workflow；回滚靠记忆；没测过回滚路径 |
| 记忆点 | 能回退的发布才是发布，不能回退的是赌博 |
| 关联实验 | Lab5（讲义 6.1） |

## W6 · 可观测与服务可靠性

| 项 | 内容 |
|---|---|
| 目标 | 做出 4 面板 + 1 条真实告警，并给服务加时间预算与限流 |
| 必做 | ① 读完讲义 5.2(6)(8)；② 配 Prometheus 抓取 + Grafana 面板（QPS / P95 / 错误率 / 资源）；③ 写一条按 SLI 定义的告警并真实触发一次；④ 给接口加超时与限流 |
| 产出 | 监控看板 + 告警规则 + 限流配置 |
| 验收 | 告警能真实触发；SLI 定义写清；限流按 token 预算而非请求数 |
| 工时 | 10~12h |
| 常见坑 | 只配 CPU 不配业务指标；告警阈值拍脑袋；限流按请求数 |
| 记忆点 | 没有指标的优化都是猜 |
| 关联实验 | Lab6（讲义 6.1） |

## W7 · RAG 评测与工具边界

| 项 | 内容 |
|---|---|
| 目标 | 把“感觉回答得不错”变成带分母的评测表，并守住 Agent 工具边界 |
| 必做 | ① 读完讲义 5.2(7) 与 5.3 的 rag_eval.py；② 造 ≥20 条 qrel，算 hit@3 / MRR / 拒答混淆矩阵；③ 压测 1/8/32 三档并发；④ 列出工具调用的权限/确认/审计边界 |
| 产出 | 评测表 + 压测报告初稿 + 工具契约 |
| 验收 | 每个指标有分母；“不该答却答了”单独记录；限流结果有梯度 |
| 工时 | 10~12h |
| 常见坑 | 用“感觉”验收；分母不一致；检索结果不截断；工具调用无审计 |
| 记忆点 | 引用要能回指原文，拒答是安全线不是损失 |
| 关联实验 | Lab7（讲义 6.1） |

## W8 · 毕业交付与答辩

| 项 | 内容 |
|---|---|
| 目标 | 提交可复查的作品仓库 + 报告，完成 10 分钟答辩 |
| 必做 | ① 汇总七件套（架构 / 部署 / 监控 / 评测 / 压测 / 成本 / 复盘）；② 成本按云价换算“每千次问答成本”；③ 预演被追问 |
| 产出 | Git 仓库 + README + 8 页以内报告 + 10 分钟答辩 |
| 验收 | 被追问 10 分钟不崩；每个数字有来源；明确写出两个没解决的坑 |
| 工时 | 10~12h（以整理与答辩为主） |
| 常见坑 | 数字来源说不清；只讲成功不讲坑；报告没有成本与局限 |
| 记忆点 | 交付的是可复查的证据，不是“我觉得能跑” |
| 关联实验 | Capstone 终审（讲义 6.2 / 7） |

---

## 结业你会带走

1. 一个可复现、可监控、可讲解的 RAG 问答服务仓库；
2. 镜像、manifest、CI、看板、告警与压测报告全套证据；
3. 带分母的检索评测与成本换算；
4. “先分层、再找证据、后动手”的排障习惯。

## 合规说明

本课程不承诺就业、不承诺薪资、不承诺面试通过；交付物是作品仓库 + 实验数据 + 报告，能否转化看学员投入。价格、权重与服务范围以课程订单说明为准。
