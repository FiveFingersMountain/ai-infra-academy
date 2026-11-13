# 步骤⑤ 走流水线：CI/CD 与回滚，镜像 tag 就是发布凭证（墙 3）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-u2-step-05"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"u2","task":"rollback"}
```

> 本节目标：让候选配置未通过检查，执行演示回退，比较前后响应和配置哈希。

```mermaid
flowchart LR
 N0["当前版本"]
 N1["候选发布"]
 N2["验收门禁"]
 N3["回退"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：回退依赖可用旧版本与数据兼容，不能只把tag改回去就宣布恢复。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.5 步骤⑤ 走流水线：CI/CD 与回滚，镜像 tag 就是发布凭证（墙 3）｜技术点 (5)

**小王的麻烦**：周五，小王手动发布新版本，用户反馈出问题了，他想回退——结果发现镜像 tag 是 `latest`，服务器上跑的到底是哪次提交的代码，根本查不到。回滚只能翻聊天记录，翻到 40 分钟前的一条命令，还不敢确定。

**图解：tag = commit sha，三方可追溯**

```text
commit abc1234 ──CI 构建──▶ registry.example/qa-svc:abc1234 ──部署──▶ Deployment 引用 :abc1234
    ▲ 提交可查                  镜像唯一、可复现                    ▲ 部署可回滚

回滚：kubectl rollout undo deployment/qa-svc  →  回到上一个 sha 的镜像
latest 的问题：永远指向「最新」，旧版本被覆盖，回滚没有对象
```

**图解：滚动更新的两个旋钮**

```text
maxSurge=1          最多比预期多 1 个新副本
maxUnavailable=0    至少保留全部旧副本可用 → 旧的都在，新的逐步上

时间轴： [旧 旧 旧] → [旧 旧 旧 新] → [旧 旧 新 新] → [新 新 新]
         全程有可用副本，探针不过的新副本不接流量
```

**三步推导**：

1. **为什么 `latest` 不可回滚**：它总是指向最新，历史版本被覆盖，出了问题没有「上一个」可以退；
2. **为什么 tag 用 commit sha**：每次构建的产物唯一、可复现、能精确对应到一次提交——提交、镜像、部署三者绑在一起；
3. **代入小王算例**：`push abc1234` → 构建出 `qa-svc:abc1234` → `deployment.yaml` 引用同一个 sha → 出问题 `rollout undo` 回到上一个 sha。短 sha（7 位）也够唯一，回滚对象明确。

**代码解读：`scripts/ci.yml` + `deployment.yaml`（提交即构建，tag 即凭证）**

```yaml
# scripts/ci.yml —— 提交即构建镜像；镜像 tag = commit sha
name: build
on: {push: {branches: [main]}}        # ① 参数设计：只监听 main 分支的 push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4      # 拿到本次提交的代码
      - name: docker build & push
        env:
          IMAGE: registry.example/qa-svc
          SHA: ${{ github.sha }}       # ② 核心逻辑：本次提交的唯一 sha 就是镜像 tag
          TOKEN: ${{ secrets.REGISTRY_TOKEN }}   # 密钥走 secrets 注入，不写进 workflow
        run: |
          docker build -t $IMAGE:$SHA .
          echo "$TOKEN" | docker login --username ci --password-stdin
          docker push $IMAGE:$SHA      # ③ 输出判断：push 成功后，部署文件引用同一个 sha
# deployment.yaml：image: registry.example/qa-svc:<COMMIT_SHA>
# 回滚 = 一条命令：kubectl rollout undo deployment/qa-svc
```

**真实样例输出**（示意，逐行标注口径）：

```bash
# 示意：GitHub Actions 日志（结构固定，sha 随每次提交变化）
$ docker build -t registry.example/qa-svc:abc1234 .
#17 [builder 2/3] COPY requirements.txt .
#18 [builder 3/3] RUN pip install --no-cache-dir ...
#22 exporting to image
#23 naming to registry.example/qa-svc:abc1234
Successfully pushed registry.example/qa-svc:abc1234
# tag=abc1234 → 提交、镜像、部署三者可追溯；回滚一条命令可演练
```

**调优注意事项（实战踩坑）**：

- ⚠️ **镜像 tag 用 `latest`**：旧版本被覆盖，回滚没有对象——这是回滚失败的第一根因；
- ⚠️ **把 token / 密钥写进 workflow 或仓库**：CI 日志和仓库都会被分发，一写就泄露；用 `secrets.*` 注入；
- ⚠️ **回滚靠「上次的命令」/ 聊天记录**：必须是一条命令 + 演练过，发布前先确认有回退路径；
- ✅ **每次 push 唯一 tag**；回滚一条命令且在本环境演练过；**没有回退路径的发布不做**。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task rollback
```

让候选配置未通过检查，执行演示回退，比较前后响应和配置哈希。

应留证据：基线、候选、失败原因、回退后检查。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
先确认用户路径恢复，再复盘；数据库/模型接口变化可能使旧版本不兼容。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

加入一次数据schema变化，说明回退边界。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/u2-foundation-camp?unit=standard-u2-project)；[查看实训与环境要求](/courses/u2-foundation-camp/practice)。

<!-- commercial-depth:start -->
## 本章实战：回退了标签，为什么用户仍然失败？

候选版本 v2 发布后 readiness 失败，值班工程师把镜像切回 v1，就在群里宣布恢复。但 v2 已改变配置或数据格式，v1 的进程能启动，业务接口仍报错。本章要求你交付一条真正闭合的发布与回退证据链：当前状态、候选、门禁、回退目标、用户路径复核。

先修包括镜像身份、HTTP 状态和探针职责。实验真实执行本机版本状态切换与 HTTP 请求；它不声称运行了容器编排或真实数据库迁移。把协议方法验证与目标环境发布验证分别标注，是可交付报告的一部分。

### 一次发布至少有四种身份

源码 commit、构建出的镜像内容、运行时配置和数据/模型接口版本共同决定实际行为。只记录 `latest` 会失去前两者之间的确定联系；只回退镜像也可能保留新配置或不可逆的数据变更。

| 变化 | 为什么可能回不去 | 发布前应准备什么 |
| --- | --- | --- |
| 镜像与依赖 | 原镜像不可取，或标签已被覆盖 | 可检索的不可变身份与构建记录 |
| 配置 | 旧版本无法识别新字段/地址 | 与版本配套的配置快照 |
| 数据结构 | 旧代码不兼容新 schema | 向后兼容窗口、迁移和恢复方案 |
| 模型与模板 | 输出接口或分词条件变化 | revision、契约测试与真实质量集 |

图中发布门禁在“候选接受流量”前，持续观察与回退分支在接受流量后。回退不是重新执行一次成功发布截图；它必须能从当前失败状态恢复到已知可用状态。

### 推演：成功恢复需要两种证据

若版本字段回到 v1，只能证明当前接口声明了 v1。若同一用户路径从 503 恢复到 200，并核对质量规则，才能继续判断业务是否恢复。即使 200，也可能返回错误答案，所以本章的 HTTP 实验只验收到“接口与版本恢复”，真实 RAG 服务还需复查问题集、引用和权限。

### 跑通正常发布、失败回退和回退不充分

```bash
python run_chapter.py --case baseline --out release-baseline
python run_chapter.py --case fault --out release-fault
python run_chapter.py --case transfer --out release-transfer
```

基线中 v1 与 v2 都就绪。故障组是 v1=200 → v2=503 → v1=200，检查最后响应的版本和状态，不能只取第一条成功记录。迁移组模拟“版本仍为 v1，但业务路径出现 500”，要求你说明为什么版本字段不构成恢复证明。

每个响应保留请求 ID、版本和客户端时间。客户端时间是此次本机请求的观察，不代表发布传播时间，也不能推导真实模型吞吐。对实际部署还应保留变更发起、就绪、流量切换和恢复验证的时间边界。

### 发布门禁怎样写成可操作条件

把“看起来没问题”改成明确规则，例如：目标副本完成启动；核心路径成功；权限拒绝题保持拒绝；固定质量集不退化；所有失败保留；回退配置可用。涉及性能的阈值应在实验前定义并说明负载和统计窗口，不能在看到 v2 失败后临时放宽。

为本章补一条手工门禁：“缺少回退目标的镜像身份时不发布”。程序不能替你证明仓库仍保留了那个镜像；在真实环境中，尝试检索并核对内容身份才是证据。

```answer
故障组展示协议层回退路径，但还没有验证数据库或模型质量；迁移组指出一个常见误判：版本名正确不等于业务正确。若 v1 对新数据格式不兼容，直接回退镜像可能继续失败。因此发布前要把接口与数据兼容性写入回退计划；恢复后重走同一条用户路径，再扩大验证范围。
```

### 本章交付

提交三组原始响应、一份版本/配置/数据身份表、一条自动门禁和一条需要人工核实的门禁。再写一个“无法原地回退时怎样止损”的方案：停止扩大流量、保留现场、切换降级路径、明确负责人和下一项验证。方案是预案，未执行时不得填成演练完成。

原始依据：[Kubernetes Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)、[Google SRE 可靠发布](https://sre.google/sre-book/release-engineering/)。
<!-- commercial-depth:end -->
