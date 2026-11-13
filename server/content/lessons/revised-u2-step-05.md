# 步骤⑤ 走流水线：CI/CD 与回滚，镜像 tag 就是发布凭证（墙 3）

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
