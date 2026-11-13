# 完整讲义与学习安排 · AI 工程底座：从代码到上线

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "source-u2-handbook"}
```

## 完整课程讲义汇编：AI 工程底座：从代码到上线

本页将当前主线各章的完整正文、专属图示和实训说明集中，方便独立查阅。它是明确标注的汇编，不将重复内容计作新增原创课程。历史专题另有独立章节；P1保留已经批准的八节样板。

### 使用方式

先读目标地图，再按主线顺序完成；每章都有独立课包和三组案例。读完回到项目与复盘，提交原始证据、失败、迁移与决定。图片数字若为教学设定，应以对应实验的实际输入和字段定义为准。

### 本手册独立实验

下载本页课包运行 `python run_chapter.py`。它组合本课主线基线并检查字段门禁；故障改变阶段输入，迁移移除必要阶段。结果仅为方法验证，不能替代学员或真实环境验收。

---

## 课程单元 01 · 步骤① 建可复现：为什么「能跑」不等于「可复现」（墙 1）

## 步骤① 建可复现：为什么「能跑」不等于「可复现」（墙 1）


```chapter-delivery
{"uid": "revised-u2-step-01"}
```



```course-standard
{"sku":"u2","task":"versions"}
```

> 本节目标：修改一个配置，比较内容摘要，写明哪个产物应变化、哪个应保留。

```mermaid
flowchart LR
 N0["输入与依赖"]
 N1["冻结配置"]
 N2["版本摘要"]
 N3["复现运行"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：运行成功与可复现不同；固定版本和输入后才有条件解释差异。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.1 步骤① 建可复现：为什么「能跑」不等于「可复现」（墙 1）｜技术点 (1)

**小王的麻烦**：周一早上，小王在笔记本上把客服机器人跑通了——能问答、能引用、能拒答。他高高兴兴把整个项目文件夹拷到公司服务器，结果服务器上直接报错：一会儿 `ModuleNotFoundError`，一会儿文件路径找不到，一会儿 Python 版本不对。代码一个字没改，为什么换台机器就不行？

**图解：能跑 vs 可复现（四件事对照）**

```text
                「能跑」（只在小王笔记本成立）
依赖      pip install 完就忘 → 服务器装的是「今天的最新版」
入口      两个启动命令，谁都能跑 → 没人知道哪个是生产版
路径      C:\Users\wanghongxin\... → 只在这台机器上存在
日志      裸 print，错了看不见 → 崩了不知道为什么
换机器    看运气

                「可复现」（任何机器都成立）
依赖      pyproject.toml + uv.lock 锁死版本
入口      README 只给一个启动命令，参数走环境变量/配置文件
路径      Path(__file__).resolve().parent 或环境变量
日志      logging + 级别 + 时间戳，错误带「什么失败 + 建议动作」
换机器    按 README 三步跑通，结果一致
```

**图解：同一段代码，两台机器的命运**

```text
笔记本： python qa_service.py --port 8000 → 依赖在 → 路径对 → /healthz 200
服务器： python qa_service.py --port 8000 → ModuleNotFoundError: fastapi   ← 依赖没锁
         装依赖                           → FileNotFoundError: C:\Users\...  ← 路径硬编码
         改好路径                          → 两个入口，不知道哪个是生产版    ← 入口不单一
```

**三步推导**：

1. **为什么依赖必须锁版本**：`pip install` 之后如果不写进项目文件，换台机器装的是「那一天的」最新版——版本悄悄漂移，代码行为跟着变；
2. **为什么入口必须单一、路径不能硬编码**：两个启动方式 = 两种真相，运维和生产都不知道跑的是哪一套；`C:\Users\...` 这类绝对路径只在写它的那台机器上存在；
3. **代入小王算例**：`fastapi` 从 0.115 漂到 0.116，参数校验行为可能就变了——同一段代码两个结果；锁进 `pyproject.toml` + `uv.lock`，装出来永远同一套，结果才可复现。

**代码解读：`qa_service.py` + `memory_budget.py` + `snippet_07.sh`（参数外置是可复现的起点）**

```python
## ① 参数设计：入口单一 + 参数外置
p.add_argument("--port", type=int, default=8000)   # labs/qa_service.py：唯一入口，端口是参数不是写死
## 反例 scripts/memory_budget.py：LAYERS=28, KV_HEADS=4, CONTEXT=4096 全写死成常量
##   换个模型就要改代码，别人拿到也不知道这些数从哪来
## 正例 labs/memory_budget.py：kv_bytes() 纯函数 + --layers/--kv-heads 参数化
##   test_labs.py 还能自动验证 → 参数外置、逻辑函数化，别人才跑得出同样的数

## ② 核心逻辑：可复现四要素落到仓库文件
##   依赖锁定 → pyproject.toml + uv.lock
##   入口单一 → README 只给一个启动命令
##   路径不硬编码 → Path(__file__).resolve().parent / 环境变量
##   日志与异常 → logging + 级别 + 时间戳，错误写「什么失败 + 建议动作」
## labs/README.md 就是复现契约：python qa_service.py --port 8000 一个命令起服务

## ③ 输出判断：跑一遍自检（scripts/snippet_07.sh），三条全过才算「环境可复现」
```

```bash
## scripts/snippet_07.sh —— 三行自检，对应「版本 / 环境 / 应用」三层
python --version && docker version --format "{{.Server.Version}}"   # ① 版本对齐
kubectl cluster-info                                                 # ② 目标环境可达
curl -s http://127.0.0.1:8000/healthz | head -1                    # ③ 服务活着
```

**真实样例输出**（逐行标注口径：真实实测 / 示意）：

```bash
$ python --version && uv --version        # 真实实测（Python 3.12.16 / uv 0.13.7）
Python 3.12.16
uv 0.13.7 (316c827e0 2026-11-03 x86_64-pc-windows-msvc)

$ python qa_service.py --help              # 真实实测：唯一入口，参数只有 --port
usage: qa_service.py [-h] [--port PORT]
options:
  -h, --help   show this help message and exit
  --port PORT

$ docker version --format "{{.Server.Version}}"   # 示意：本机未起 Docker daemon，需在实验环境跑
27.3.1
```

**调优注意事项（实战踩坑）**：

- ⚠️ **把 `pip freeze` 当依赖锁定**：它只记录「这台机器装了什么」，不记录解析规则，Windows 和 Linux 会装出两套；用 `pyproject.toml` + lockfile；
- ⚠️ **把 `.venv` 整个目录拷过去**：venv 里全是绝对路径，换机器必崩——依赖锁在文件里，不锁在目录里；
- ⚠️ **日志用裸 `print`**：崩的时候没有时间戳、没有级别、没有上下文，等于没有日志；
- ✅ **README 只给一个启动命令**，其余参数走配置文件或环境变量；换机前先在干净环境按 README 重跑一遍，留下记录。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task versions
```

修改一个配置，比较内容摘要，写明哪个产物应变化、哪个应保留。

应留证据：Python版本、配置、输入与文件哈希。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
tag和文件名可重复，内容摘要用于一致性核对，但不证明内容真实。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

更换镜像后重跑接口契约，不只看构建成功。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/u2-foundation-camp?unit=standard-u2-project)；[查看实训与环境要求](/courses/u2-foundation-camp/practice)。


## 本章实战：把“另一台机器跑不起来”拆成可复查的差异

你接手一份 RAG 服务。开发机能回答，测试机却返回另一种格式。两边的仓库提交相同，负责人因此判断“代码没变，是机器有问题”。你要证明的是实验条件是否一致，而不是先选一个人承担责任。本章完成后应交出配置差异、内容摘要、一次受控改动和重新验证清单。

先修是能在终端进入目录、运行 Python、阅读 JSON。本章包只需 Python 3.11+ 标准库；不安装模型、不购买算力。CPU 文件与配置比较真实执行，远端 CANN、驱动及模型兼容性需要另采现场证据。

### 看图：代码提交只是输入之一

沿主链读“代码与依赖 → 配置解析 → 输入身份 → 执行 → 原始结果”。旁边的环境与模型版本通过虚线约束执行，不应被画成每次请求必经的网络跳点。读图时指出三个容易混淆的对象：仓库 commit、可变 tag、内容 digest。它们分别回答“改了哪些源码”“从哪里取东西”“拿到的字节是什么”，不可互相替代。

| 条件 | 应记录什么 | 本章怎样检查 |
| --- | --- | --- |
| 解释器 | Python 主次版本、实际解释器路径 | 环境产物记录当前执行进程，而不是终端提示符 |
| 配置 | 原始配置、默认值与实际生效值 | 按键比较 before/after，不只看文件名 |
| 依赖与镜像 | 锁文件、镜像 digest、框架配套组 | 本机不具备的版本保持待核对 |
| 输入和模型 | 数据哈希、权重/tokenizer revision、模板 | 同名模型并不保证字节与分词一致 |
| 结果 | 全部状态、命令、日志和产物哈希 | 不修改原始记录来“修正”结论 |

### 推演：为什么一次同时改三处不能说明哪个参数有效

基线配置声明 `batch=8`、`model_revision=r1`、`template=t1`。候选只把 batch 改成 16，差异集合为 `{batch}`；这是可以继续核对的单变量候选。若同时改成 r2 与 t2，差异集合有三项。即使输出变好，也只能说“这个组合方案在这些条件下更好”，不能归因于 batch。

哈希能回答文件是否相同，不能证明你填的驱动版本正确。两份只改变 JSON 键顺序的对象，在本章规范序列化后应该得到同一摘要；若拿未经规范化的原文件做哈希，则换行和键顺序也可能造成差异。报告要注明你核对的是原始字节还是规范对象。

### 独立运行与结果判读

下载本章独立包，解压后在包含 chapter.json 的目录运行：

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

先不运行，预测三组的 `changed` 与 `single_variable`。再打开对应 JSON，找到 `actual` 内的差异集合、两个摘要和 `versions_complete`。输出目录必须是新的；不存在“上一轮文件还在，所以本轮也算成功”。manifest 的检查通过只表示程序观察与该教学用例相符，学员判断仍为空。

基线只改一个业务参数；故障组混入版本变更；迁移组用另一份配置验证“缺少版本字段”和“改动数量”是不同检查。遇到 `Unknown case` 时先检查目录与 chapter.json，不要靠复制别的课包解决；遇到目录已存在则另建路径，保留旧证据。

### 减少提示后的任务

复制一份配置作为你自己的输入，将服务地址、模型 revision 和一个调度参数列为独立字段。设计两轮比较：一轮真正只改一个字段，一轮故意污染两个字段。写明两轮分别能支持什么结论，再运行验证。真实密码不得写入配置或提交包。

```answer
基线的差异集合只有 batch，single_variable 为真，但还不能宣布性能收益成立；故障组同时改了版本与业务参数，不能做单参数归因。版本完整和单变量是两个维度：字段都填满不代表只改一项；只改一项也不代表其他必要字段已经记录。一个合格的反证是：进一步核对发现输入数据或实际镜像不同，即使 JSON 仅一项不同，也需要退回实验契约重新建立基线。
```

### 本章验收与迁移

提交三组原始结果、规范化口径、自己设计的污染比较以及一页差异说明。验收者应能从命令重新生成差异集合，并找到你主动拒绝归因的那一组。缺少实际模型或硬件证据时，交付名称写“配置与复现方法验证”，不要写“昇腾环境已验收”。

换到真实昇腾容器时，更新独立环境档案：卡型、驱动、固件、CANN、torch/torch_npu、引擎、模型与 tokenizer revision、镜像 digest。先按官方配套组核对依赖，再用本章同一差异方法检查。方法不依赖某一版软件，但不同版本的兼容关系需要重新确认。

原始依据：[Python 虚拟环境](https://docs.python.org/3/library/venv.html)、[pip 可重复安装](https://pip.pypa.io/en/stable/topics/repeatable-installs/)、[vLLM Ascend 版本策略](https://docs.vllm.ai/projects/ascend/en/latest/community/versioning_policy.html)。

---

## 课程单元 02 · 步骤② 会排障：Linux 排障最小链（墙 2：排障靠猜）

## 步骤② 会排障：Linux 排障最小链（墙 2：排障靠猜）


```chapter-delivery
{"uid": "revised-u2-step-02"}
```



```course-standard
{"sku":"u2","task":"linux"}
```

> 本节目标：启动课包服务，访问正确与错误路径，保留状态和异常；另列Linux检查命令。

```mermaid
flowchart LR
 N0["故障现象"]
 N1["进程与连接"]
 N2["日志"]
 N3["最小复现"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：CPU练习在当前系统运行HTTP；Linux进程/端口排障应在实际Linux环境执行。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.2 步骤② 会排障：Linux 排障最小链（墙 2：排障靠猜）｜技术点 (2)

**小王的麻烦**：周二，服务突然没响应。小王第一反应是「重启一下试试」，不行又怀疑代码有 bug，改了两行再重启，还是不行；问同事、换端口、删缓存……折腾了 3 小时，最后发现是云主机的安全组没放行 8000 端口。全程靠猜。

**图解：四层检查链（每一步只回答一个「是 / 否」）**

```text
现象：服务没响应
  ① 进程在吗      ps aux | grep qa_service        → 不在：崩溃 / 没启动
  ② 端口在听吗    ss -tlnp | grep :8000           → 不在：没 bind / 绑错地址
  ③ 日志正常吗    journalctl -u qa-svc -f         → 异常：应用错误，看堆栈
  ④ 本机通吗      curl 127.0.0.1:8000/healthz     → 不通：应用/配置问题
        ↓ 通
  ⑤ 外部通吗      防火墙 / 安全组 / 云网关是否放行   → 不通：网络层问题
```

**图解：瞎猜 vs 最小链**

```text
【瞎猜】重启 → 不行 → 改代码 → 重启 → 不行 → 问同事 → 改配置 → …… 3 小时
【最小链】进程 ✓ → 端口 ✓ → 日志 ✓ → 本机 curl ✓ → 防火墙 ✗
          → 10 分钟定位：安全组没放行 8000
```

**三步推导**：

1. **为什么先查进程**：进程不在，后面全免谈——这是「存在性」，一个命令就能排除一半可能；
2. **为什么查端口再查日志**：进程在但端口没听 = 没 bind 或绑错地址（监听性）；端口在但请求 5xx = 应用行为（看日志）；
3. **为什么最后查网络**：本机 `curl` 通而外部不通 = 防火墙 / 安全组 / 云网关（网络层），跟代码无关。算例：每层花 10 秒证伪，4 层不超过 1 分钟就能定位；瞎试平均 3 小时。

**代码解读：`snippet_07.sh` + `qa_service.py` 的 `/healthz`（把「最小链」固化成可复现检查）**

```bash
## scripts/snippet_07.sh —— 环境自检，就是最小链的可复现版本
python --version && docker version --format "{{.Server.Version}}"   # ① 版本：先对齐契约
kubectl cluster-info                                                 # ② 网络：目标集群可达
curl -s http://127.0.0.1:8000/healthz | head -1                    # ③ 应用：本机服务活着
## 排障时把这三行换成：ps → ss → journalctl → curl → 防火墙/安全组
```

```python
## labs/qa_service.py —— /healthz 是「应用层证据」的落点
if path.path == "/healthz":
    payload = {"ok": True, "version": "cpu-lab-v1", "mode": "deterministic-retrieval"}
    status = 200
## ① 参数设计：健康检查端点不接业务参数，只回答「我活着吗、我是什么版本」
## ② 核心逻辑：返回 ok/version/mode → 本机 curl、K8s 探针、监控系统共用同一个端点
## ③ 输出判断：200 且 ok=true 才算应用层通；通了再到外面查防火墙/安全组
```

**真实样例输出**（真实实测 + 示意，逐段标注）：

```bash
## 真实实测：本机 Python 3.12 起 qa_service.py 后访问健康检查
$ curl -s http://127.0.0.1:8000/healthz
{"ok": true, "version": "cpu-lab-v1", "mode": "deterministic-retrieval"}

## 示意：Linux 主机上的四步链（命令固定，输出随环境变化）
$ ps aux | grep qa_service      # ① 进程在
learner 1234 0.1 2.0 ... python qa_service.py --port 8000
$ ss -tlnp | grep :8000          # ② 端口在听
LISTEN 0 128 0.0.0.0:8000 ...
$ journalctl -u qa-svc -f        # ③ 日志无异常
... Started AI Engineering Lab QA service
$ curl -s http://127.0.0.1:8000/healthz   # ④ 本机通 → 接着查防火墙/安全组
{"ok": true, ...}
```

**调优注意事项（实战踩坑）**：

- ⚠️ **一上来就重启**：现场证据（日志、连接数、指标）全没了，下一次还会复现；
- ⚠️ **只看端口不看进程**：端口在听可能是别的进程、或退出前留下的僵尸监听；
- ⚠️ **把网络问题当代码问题**：本机 `curl` 通而外部不通，先查防火墙/安全组/云网关，别改代码；
- ✅ **先本机后网络、先证据后操作**：每层留一行命令输出，排障记录才可复查。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task linux
```

启动课包服务，访问正确与错误路径，保留状态和异常；另列Linux检查命令。

应留证据：请求URL、状态码、异常类型、时间。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
先界定DNS、连接、HTTP还是业务失败，避免一上来重装依赖。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

换到容器中核对命名空间与监听地址。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/u2-foundation-camp?unit=standard-u2-project)；[查看实训与环境要求](/courses/u2-foundation-camp/practice)。


## 本章实战：把“接口不通”缩小到具体一层

服务发布后，一位同事说“网页打不开，重启一下吧”。你只有十分钟，需要先判断是域名、TCP 连接、HTTP 路径、应用就绪还是下游依赖失败。重启可能暂时隐藏现场，也可能完全无关。本章要交付一份按层缩小范围的故障记录，而不是一张 CPU 利用率截图。

开始前应能区别进程、监听端口、URL 路径和 HTTP 状态码。本章的 HTTP 请求实际发送到本机临时端口，可以在 Windows 或 Linux 执行；Linux 的进程/命名空间命令需要在目标 Linux 主机运行，不能由 Windows 的成功响应代替。

### 沿请求链检查，先确定哪一层已经成功

| 观察 | 已经证明什么 | 仍然不能证明什么 |
| --- | --- | --- |
| 域名解析出地址 | 当前客户端得到一个解析结果 | 解析结果就是预期环境，或远端端口可达 |
| TCP 连接被拒绝 | 请求到达了拒绝连接的端点 | 必然是应用进程不存在，也可能端口或转发不对 |
| TCP 超时 | 在超时范围内未完成连接 | 必然是网络丢包，也可能路由、策略或资源拥塞 |
| HTTP 404 | 已与某个 HTTP 服务完成交互 | 访问的是正确应用、路径或版本 |
| HTTP 503 /readyz | 当前就绪契约未满足 | 进程已经死掉，或一定需要重启 |
| HTTP 200 | 该路径返回成功状态 | 业务答案正确、下游依赖健康或所有租户可用 |

图中把“连接失败”“路径错误”“未就绪”画成不同的分支。日志、端口清单和环境档案是解释这些分支的证据。不要把每个异常都汇合成“重装环境”。

### 一个能被反驳的诊断例子

假设 /healthz 返回 200，而 /readyz 返回 503。候选解释 A 是进程不存在，解释 B 是进程活着但暂未满足接流量条件。A 与 200 响应冲突，应先降低它的可信度；B 仍需检查具体依赖和应用状态。如果访问的是另一副本，200 又不能证明目标副本活着，所以必须保留地址、端口、实例身份和请求 ID。

本章包让你实际观察 200、404 和 503。状态是为教学主动设置的，网络交互和计时真实执行；它不是来自客户生产故障。对照响应中的 path、version 和 request_id，再检查 logs 是否能追到同一请求。

### 实验与最小证据链

```bash
python run_chapter.py --case baseline --out baseline
python run_chapter.py --case fault --out fault
python run_chapter.py --case transfer --out transfer
```

运行前预测 `statuses`。运行后不要只看 checks_passed：逐条解释为什么这次 404 证明“有 HTTP 响应”，为什么它不能证明“服务正确”；为什么就绪失败应该单独记录，而不是删除失败请求后只汇总 200。

在真实 Linux 现场，按问题选择命令，以下只是检查路径，并非要求全部执行：

```bash
ps -ef
ss -lntp
curl -v --connect-timeout 3 http://127.0.0.1:8080/healthz
curl -v --connect-timeout 3 http://127.0.0.1:8080/readyz
```

在容器里，127.0.0.1 指当前网络命名空间；在用户电脑上，它指用户电脑。宿主机能访问不等于 Pod 内能访问，Pod IP 能访问不等于 Service 路由正确。先画出运行命令的位置，再解释结果。共享记录前移除鉴权、个人信息与不必要的业务内容。

### 故障处理与恢复条件

如果脚本连自身的临时服务都失败，检查本机端口策略、代理配置和安全软件记录；保留异常类型，不直接把它算成 HTTP 500。若真实服务 readiness 503，先读取就绪失败原因与变更记录，再决定恢复依赖、回退配置或重启。恢复后重新走同一条用户路径，不能因为进程重新出现就结束验收。

```answer
“不通”必须被拆成可观察的阶段。404 是路径层失败，503 是服务器主动表达当前不可服务，连接错误则还没得到 HTTP 响应。这三类失败的下一项检查不同。一个有价值的反证是：带实例身份的日志说明请求落到了另一环境，原本关于当前发布的判断就需要撤回。状态码、请求 ID 和地址共同限定结论。
```

### 独立迁移与验收

只给同伴一个症状，不告诉他注入了哪种错误。让他提交“观察—两种假设—区分检查—恢复验证”四列表；限制最多五项检查，防止把所有命令截图当分析。验收要求保留至少一个失败响应和一次恢复后的同路径验证，并明确尚未检查的层次。

原始依据：[Python http.server](https://docs.python.org/3/library/http.server.html)、[curl 使用手册](https://curl.se/docs/manpage.html)、[Kubernetes Pod 生命周期](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)。

---

## 课程单元 03 · 步骤③ 打镜像：镜像分层与多阶段构建（墙 1：换机器就崩）

## 步骤③ 打镜像：镜像分层与多阶段构建（墙 1：换机器就崩）


```chapter-delivery
{"uid": "revised-u2-step-03"}
```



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
## scripts/Dockerfile —— 多阶段构建
FROM python:3.12-slim AS builder      # ① 参数设计：基础镜像固定版本，不用 latest
WORKDIR /app
COPY requirements.txt .               # 依赖层在最前：变更频率最低，缓存最容易命中
RUN pip install --no-cache-dir -r requirements.txt -t /app/deps
##                                     ↑ ② 核心逻辑：装到 /app/deps，不污染系统 Python

FROM python:3.12-slim AS runner       # runner 只带运行产物
WORKDIR /app
ENV PYTHONUNBUFFERED=1                # 日志不缓冲，容器里才能实时看到
COPY --from=builder /app/deps ./deps  # 只拷产物，不拷编译工具 / pip 缓存
COPY app/ ./app/
EXPOSE 8000
CMD ["python", "app/main.py"]         # ③ 输出判断：CMD 固定唯一入口，容器起来就跑这个

## labs/Dockerfile 补充两条生产习惯：
##   RUN useradd --create-home learner && USER learner   ← 非 root 运行
##   HEALTHCHECK CMD python -c "...urlopen('/healthz')"  ← 容器级健康检查
## .dockerignore 必须排除：.git / .venv / node_modules / 数据集 / *.key
```

**真实样例输出**（示意，逐行标注口径）：

```bash
## 示意：需要 Docker daemon；本机未启动，按课程验收记录标注
$ docker images academy-qa:lab
REPOSITORY   TAG   IMAGE ID      CREATED     SIZE
academy-qa   lab   a1b2c3d4e5f6  2 min ago   462MB      ← 多阶段结果（验收线 <500MB）
## 反例：单阶段 2.3GB（示意），push 到云镜像仓库约 20 分钟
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

---

## 课程单元 04 · 步骤④ 上 K8s：调度与探针，为什么 readiness 比 liveness 更常用（墙 3）

## 步骤④ 上 K8s：调度与探针，为什么 readiness 比 liveness 更常用（墙 3）


```chapter-delivery
{"uid": "revised-u2-step-04"}
```



```course-standard
{"sku":"u2","task":"probes"}
```

> 本节目标：运行实际HTTP探针练习，观察就绪503时存活200，写出路由行为。

```mermaid
flowchart LR
 N0["进程存活"]
 N1["就绪状态"]
 N2["路由资格"]
 N3["恢复"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：readiness允许摘除流量，liveness关注需要重启的状态，两者不可机械共用。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.4 步骤④ 上 K8s：调度与探针，为什么 readiness 比 liveness 更常用（墙 3）｜技术点 (4)

**小王的麻烦**：周四，小王把镜像推到 K8s。`kubectl get pods` 显示 `Running`，但浏览器访问经常 502——因为流量打到了还没准备好的新副本。后来他给容器配了 `livenessProbe`，结果上午高峰容器被反复「杀掉重启」，越重启越慢。

**图解：请求到达路径 + 三个探针各管什么**

```text
用户 → Ingress → Service（端点列表） → Pod A（ready）  ← readiness 通过才进列表
                                     → Pod B（not ready，不接流量）

startupProbe   冷启动慢时先用它挡住后两个；过了才启用 readiness/liveness
readinessProbe 就绪才接流量（管「流量给不给它」）—— 部署 / 滚动更新最该配
livenessProbe  死了才重启容器（管「要不要杀掉它」）—— 配不当会在高峰误杀
```

**图解：忘配 readiness 的滚动更新事故**

```text
发布新版本（未配 readiness）：
旧 Pod  [healthy] [healthy]
新 Pod  [starting...]                ← 还没就绪
Service 端点：旧 + 新 全在           ← 流量也打进新 Pod → 502

配了 readiness：
新 Pod  [starting...] 就绪前不进端点  ← 流量只走旧 Pod
就绪后 → 进端点 → 旧 Pod 才逐步下线   ← 更新不中断
```

**三步推导**：

1. **为什么 readiness 管流量**：Service 的端点列表只放「就绪」的 Pod；不配 readiness，K8s 只能假设「Running 就能接客」，流量就会打空；
2. **为什么 liveness 管重启**：它只回答「进程是不是死了」；高峰时探针本身可能超时（GC、排队），被误判成死 → 杀掉 → 重启 → 更慢，形成雪崩；
3. **代入小王算例**：readiness 每 10 秒探一次、默认连续失败 3 次 → 最多约 30~35 秒才把坏 Pod 摘出端点；liveness 误杀一轮 = 正在处理的请求全部失败重试。

**代码解读：`scripts/deployment.yaml` + `labs/deployment.yaml`（探针 + 资源限制）**

```yaml
## scripts/deployment.yaml —— 就绪才接流量，资源有上限
apiVersion: apps/v1
kind: Deployment
metadata: {name: qa-svc}
spec:
  replicas: 2                                    # ① 参数设计：2 副本起步，滚动更新不中断
  template:
    spec:
      containers:
        - name: app
          image: registry.example/qa-svc:<COMMIT_SHA>   # 用 commit sha，不用 latest（衔接 3.5）
          ports: [{containerPort: 8000}]
          resources:
            requests: {cpu: "250m", memory: "256Mi"}   # 调度器按 requests 决定放哪台节点
            limits:   {cpu: "500m", memory: "512Mi"}   # 运行时上限，防止打满整台机器
          readinessProbe:
            httpGet: {path: /healthz, port: 8000}      # ② 核心：就绪才进 Service 端点
            initialDelaySeconds: 5                     # 容器起来 5 秒后才开始探
            periodSeconds: 10                          # 每 10 秒探一次

## labs/deployment.yaml 把三探针补全（更接近生产）：
##   startupProbe：failureThreshold 12 × periodSeconds 5 → 最多等 60 秒冷启动
##   readinessProbe：periodSeconds 5
##   livenessProbe：periodSeconds 10
##   Service：selector 必须和 Pod 的 label 对上，port 80 → targetPort 8000
## ③ 输出判断：探针路径必须与真实健康检查一致（/healthz 返回 200 才算就绪）
```

**真实样例输出**（示意，逐行标注口径）：

```bash
## 示意：本机无 K8s 集群，按课程 Lab3 验收场景标注
$ kubectl get pods
NAME                     READY   STATUS    RESTARTS
qa-svc-7b9f6c8d4f-xk2a   1/1     Running   0        ← READY 1/1，进 Service 端点
qa-svc-7b9f6c8d4f-9v3b   0/1     Running   0        ← READY 0/1，探针没过，不接流量

$ kubectl describe pod qa-svc-7b9f6c8d4f-9v3b
##   Warning  Unhealthy  ... Readiness probe failed: HTTP probe failed with statuscode: 503
## 示意：探针失败时 events 里会留下证据，配合 3.6 的指标一起看
```

**调优注意事项（实战踩坑）**：

- ⚠️ **忘配 `readinessProbe`**：Pod 显示 Running 就接流量，滚动更新时可能把流量送到尚未就绪的实例，需用请求与事件验证；
- ⚠️ **liveness 与 readiness 共用同一个脆弱检查**：高峰一抖动，liveness 先杀容器，越杀越崩；
- ⚠️ **不填 `requests/limits`**：调度器任意分配，谁都不保证够资源，还可能被驱逐；`limits` 太低又会 OOMKilled；
- ⚠️ **探针路径写错**（比如探 `/health`，实际是 `/healthz`）：Pod 永远不就绪，部署看起来「卡住」；
- ✅ **readiness 管流量、liveness 管重启、startup 管冷启动**，三个职责分开；探针路径与真实健康检查保持一致。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task probes
```

运行实际HTTP探针练习，观察就绪503时存活200，写出路由行为。

应留证据：两类探针响应与状态转移。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
外部依赖暂不可用不应总触发重启风暴；探针与超时要匹配应用状态。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

部署Kubernetes后核对Endpoint和重启次数。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/u2-foundation-camp?unit=standard-u2-project)；[查看实训与环境要求](/courses/u2-foundation-camp/practice)。


## 本章实战：进程还活着，为什么不应该继续接流量？

模型服务加载配置后启动了 HTTP 进程，但模型尚未准备好。负载均衡把请求送过去，用户看到大量失败。团队把所有探针都接到同一个“进程存在就返回 200”的接口。本章要建立的是“可连接”“进程活着”“可以处理业务”和“业务质量合格”之间的边界。

你需要先理解 HTTP 状态和容器入口。本章真实运行本机 HTTP 交互；Kubernetes 行为通过目标集群上的 Pod、EndpointSlice 和事件复核。没有 Kubernetes 时，可以完成协议与状态实验，但不能报告集群路由已经验证。

### 三种探针的责任

| 探针 | 核心问题 | 失败后的典型影响 |
| --- | --- | --- |
| startup | 应用是否完成启动阶段 | 启动探针成功前，存活/就绪探针不应过早干预 |
| liveness | 当前状态是否需要通过重启恢复 | 达到失败条件后重启对应容器 |
| readiness | 现在是否适合接新流量 | 未就绪端点通常不作为常规 Service 流量目标 |

具体流量行为还受 Service、端点传播、连接复用和应用处理在途请求的方式影响。图里的“摘流量”是控制链，不代表所有已建立连接在同一瞬间消失。readiness 失败也不应被画成必然删除 Pod。

### 时间轴算例：探针不是瞬时开关

假定探针每 5 秒检查一次，连续 3 次失败才触发相关动作。若故障恰好发生在一次检查之后，后续检查可能在第 5、10、15 秒才依次观察失败；实际动作还会受到请求超时和控制面传播影响。这里不能直接承诺“15 秒内所有流量完全摘除”。用事件时间和真实请求状态核对，而不是从配置算出一个精确恢复保证。

慢启动模型如果需要几分钟，过于激进的 liveness 可能反复打断加载。临时下游不可用如果被绑定到 liveness，也可能把一个外部故障变成重启风暴。设计探针时先问：重启能解决它吗？它只是暂时不该接新请求吗？

### 实际执行三组状态

```bash
python run_chapter.py --case baseline --out probes-baseline
python run_chapter.py --case fault --out probes-fault
python run_chapter.py --case transfer --out probes-transfer
```

基线按顺序观察 /healthz=200、/readyz=503、恢复后的 /readyz=200。故障组持续未就绪，程序仍应保留三条 503，不能只汇总成功项。迁移组换一个应用版本，核对两个响应的版本身份与请求 ID。

`statuses` 是实际 HTTP 状态；`client_seconds` 是本机客户端测得的壁钟时长，不能解释为模型计算耗时。包内没有假造 Kubernetes 重启事件或 NPU 加载日志。

### 在实际集群上怎样核对

把包内 CPU 部署模板的镜像替换成自己构建并确认的镜像，再在已授权的测试环境部署。记录 Pod 条件、容器重启次数、相关 EndpointSlice 与用户请求结果。修改 readiness 依赖时先明确影响范围，保留回退配置。对真实模型服务，必须核对引擎所选版本的健康接口语义：/health 不一定表示模型已经可用，不能仅靠路径名称推断。

```answer
基线说明进程存活与就绪不同；它没有证明 Kubernetes 已摘流量。故障组应该留下持续失败，而不是伪造一次自动恢复。若观察到 readiness 503 但容器没有重启，这与探针职责并不冲突。若请求仍失败，需要核对端点传播、连接复用、在途请求及业务接口契约。反证可能来自实例身份：探针检查的是一个副本，而失败请求到达另一个副本。
```

### 独立任务与验收

设计一个“慢启动—可接流量—依赖暂失—恢复”的四状态表，为每个状态指定探针响应、用户请求行为与期望事件。只给同伴状态说明，让他选择探针并解释为什么不把临时下游故障直接绑定到重启。提交状态表、三组原始结果和实际集群证据或明确的未执行记录。

原始依据：[Kubernetes 探针配置](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)、[EndpointSlice](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)。

---

## 课程单元 05 · 步骤⑤ 走流水线：CI/CD 与回滚，镜像 tag 就是发布凭证（墙 3）

## 步骤⑤ 走流水线：CI/CD 与回滚，镜像 tag 就是发布凭证（墙 3）


```chapter-delivery
{"uid": "revised-u2-step-05"}
```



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
## scripts/ci.yml —— 提交即构建镜像；镜像 tag = commit sha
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
## deployment.yaml：image: registry.example/qa-svc:<COMMIT_SHA>
## 回滚 = 一条命令：kubectl rollout undo deployment/qa-svc
```

**真实样例输出**（示意，逐行标注口径）：

```bash
## 示意：GitHub Actions 日志（结构固定，sha 随每次提交变化）
$ docker build -t registry.example/qa-svc:abc1234 .
#17 [builder 2/3] COPY requirements.txt .
#18 [builder 3/3] RUN pip install --no-cache-dir ...
#22 exporting to image
#23 naming to registry.example/qa-svc:abc1234
Successfully pushed registry.example/qa-svc:abc1234
## tag=abc1234 → 提交、镜像、部署三者可追溯；回滚一条命令可演练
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

---

## 课程单元 06 · 步骤⑥ 看得见：可观测三件套（墙 4：坏了不知道）

## 步骤⑥ 看得见：可观测三件套（墙 4：坏了不知道）


```chapter-delivery
{"uid": "revised-u2-step-06"}
```



```course-standard
{"sku":"u2","task":"observe"}
```

> 本节目标：选一条失败请求，把响应、日志和配置关联到同一ID，解释缺失证据。

```mermaid
flowchart LR
 N0["请求ID"]
 N1["日志与指标"]
 N2["异常定位"]
 N3["证据关联"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：指标看分布，日志看事件，追踪看链路；不把一个平均值当成故障根因。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.6 步骤⑥ 看得见：可观测三件套（墙 4：坏了不知道）｜技术点 (6)

**小王的麻烦**：第二周，用户说「机器人变慢了」。小王被问住：慢多少？从什么时候开始？慢在哪一段？——一个都答不上来。他只能「重启试试」。**没有指标的优化都是猜**。

**图解：三件套各回答一个问题**

```text
问题：机器人变慢了
指标（QPS / P95 / 错误率 / 饱和度）→ 现在是不是慢了？P95 从 200ms 涨到 2s？
日志（结构化 JSON + trace_id）     → 到底发生了什么？哪条请求、哪个环节 5xx？
追踪（跨服务链路）                → 慢在哪一段？检索 300ms / 生成 1.7s
```

**图解：从「不知道」到「有证据」**

```text
先定义 SLI：2s 内返回且非 5xx 的请求占比
再设 SLO：  占比 ≥ 99.5%
每天允许违反 ≈ 24h × 60min × 0.5% ≈ 7.2 分钟
告警：超过预算 → 通知 → 查日志 / 追踪 → 定位到一段 → 回滚或修复
```

**三步推导**：

1. **为什么先定 SLI 再告警**：不定义「可用」是可测的指标，阈值就是拍脑袋，告警天天误报或从不触发；
2. **为什么三个信号要分开**：指标告诉你「变了」，日志告诉你「发生了什么」，追踪告诉你「慢在哪一段」——只有指标会绕圈；
3. **代入小王算例**：SLO 定成「2s 内返回且非 5xx 的请求 ≥ 99.5%」，每天允许违反约 7.2 分钟；P95 一超阈值，先看日志里哪条请求超时，再顺着 trace_id 找是哪一段拖的。

**代码解读：`labs/qa_service.py`（教学版「指标 + 日志」）**

```python
## labs/qa_service.py —— 真实脚本：一个计数器就是指标的最小模型
METRICS = Counter()                        # ① 参数设计：内存计数器，每请求先记账

if path.path == "/healthz":
    payload = {"ok": True, "version": "cpu-lab-v1", "mode": "deterministic-retrieval"}; status = 200
elif path.path == "/ask":
    ...
elif path.path == "/metrics":              # 指标端点：把计数器吐出来
    payload = dict(METRICS); status = 200

METRICS["requests_total"] += 1            # ② 核心逻辑：先记「请求量」（QPS 的分母）
METRICS[f"status_{status}"] += 1          #    再按状态码记 → 错误率 = status_5xx / requests_total
print(json.dumps({"path": path.path, "status": status,
                  "elapsed_ms": round((time.perf_counter() - started) * 1000, 3)}))
##   ↑ 结构化日志：一行 JSON，带路径 / 状态 / 耗时，可 grep、可接采集器
## ③ 输出判断：requests_total 涨但 status_500 也涨 → 错误率上升 → 看日志定位哪条请求；
##   教学版计数器不是 Prometheus 协议，生产要 /metrics 暴露文本格式给 Prometheus 抓
```

**真实样例输出**（真实实测，标注口径）：

```bash
## 真实实测：本机 Python 3.12 起 qa_service.py，访问 /healthz、/ask、/metrics 之后
$ curl -s http://127.0.0.1:8000/metrics
{"requests_total": 4, "status_200": 4}

## 真实实测：服务端结构化日志（逐行 JSON）
{"path": "/ask", "status": 200, "elapsed_ms": 2.664}
{"path": "/metrics", "status": 200, "elapsed_ms": 0.615}

## 示意：Grafana 4 面板（QPS / P95 延迟 / 错误率 / 饱和度）+ 1 条告警，课程 Lab5 验收标准
## 示意：告警示例 —— P95 延迟 > 2s 持续 5 分钟 → 触发通知
```

**调优注意事项（实战踩坑）**：

- ⚠️ **只配 CPU / 内存面板**：服务卡成什么样、哪个业务端点在坏，面板上一个都看不出来；
- ⚠️ **日志裸 `print`、无结构、无 trace_id**：出事时没法把一次请求的多个日志串起来；
- ⚠️ **告警阈值拍脑袋**：先用历史数据算 P95 分布，再定 SLI 与阈值；阈值定错 = 狼来了或真的来了没人知道；
- ✅ **先定 SLI 再定告警**；指标、日志、追踪三件套一起上；业务指标（请求量 / 延迟 / 错误率）优先于机器指标。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task observe
```

选一条失败请求，把响应、日志和配置关联到同一ID，解释缺失证据。

应留证据：request_id、窗口、状态与配置版本。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
不同窗口或不同租户的信号不能随意拼成因果链。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

换监控实现，保持字段语义并重验标签。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/u2-foundation-camp?unit=standard-u2-project)；[查看实训与环境要求](/courses/u2-foundation-camp/practice)。


## 本章实战：三个监控面板，为什么还找不到失败请求？

用户 r2 说答案一直转圈。网关面板有成功量，检索服务利用率正常，模型服务也有 token 输出，但没人能指出 r2 经过了哪些阶段。本章的目标是把聚合指标、请求日志和链路轨迹重新关联到一个具体问题，并承认缺失的证据。

先修是 HTTP 请求 ID、服务边界与 JSON。实验读取明确标为教学构造的请求/阶段记录，真实执行关联与缺失检查；它没有伪装成生产 tracing 系统。目标环境中应再验证采集配置、采样、跨服务传播和时钟条件。

### 三种观测材料回答不同问题

| 材料 | 适合回答 | 常见误用 |
| --- | --- | --- |
| 指标 | 哪类问题在什么窗口变多 | 用聚合成功率证明某个请求成功 |
| 日志 | 某个阶段记录了什么事件 | 无请求 ID 的散乱文本被当成完整链路 |
| Trace / Span | 一次请求的阶段、父子关系和时间 | 把采样缺失的阶段解释为没有执行 |

流图的主链是 gateway → retrieval → generation。旁边日志汇聚和指标采集是支撑链，业务请求不应先同步穿过三个观测数据库才能被处理。图中的虚线缺失，意味着你可能无法解释结果，不必然意味着业务阶段没发生。

### 两条请求的完整性算例

教学输入有 r1、r2 两条请求，每条应出现三个阶段，共六条阶段记录。若 r2 的 generation 记录缺失，程序应报告 r2 缺 generation、incomplete=1；它不能自动决定是模型没运行、日志丢失还是采样策略过滤。若再多出 r3 的日志，但请求清单里没有 r3，应单独报告 orphan_ids，而不是把它拼到 r2。

请求 ID 相同只建立关联线索，不证明因果。不同租户、重试尝试与父子任务还要有合适的身份字段；把所有重试都写成同一个 span 会隐藏尝试次数。时间戳来自不同主机时，也不能不校时就直接相减计算单阶段时长。

### 运行与检查

```bash
python run_chapter.py --case baseline --out trace-baseline
python run_chapter.py --case fault --out trace-fault
python run_chapter.py --case transfer --out trace-transfer
```

先预测每组的 incomplete 与 orphan_ids。运行后，逐条检查 requests 内的 stages 和 missing。故障组不能因为“剩下五条日志都正常”就判为整体正常；迁移组也不能因为有孤立记录就把两条原请求误判为失败。

### 从观察到下一项检查

面对缺失阶段，至少列出两种解释：阶段未执行；阶段已执行但观测丢失。区分它们可以检查上游发出的调用记录、下游接收计数、采样/导出错误和同一时间窗口的服务日志。先确认记录来源和采集范围，再讨论模型或网络瓶颈。

为真实 RAG 服务设计最小字段集：request_id、tenant、attempt、stage、status、开始/结束或持续时间、检索来源 ID、所用模型版本。不要记录真实密钥；用户原文和检索内容需要按实际隐私要求脱敏或摘要化。大量打印全文既可能泄漏资料，也可能制造新的性能负担。

```answer
缺一条 span 说明证据不完整，不能直接断言模型没有运行。孤立 ID 说明请求清单与日志范围不一致，也可能是采集窗口不同。正确报告保留这些不确定性，并给出能区分假设的下一项检查。只有把来源、窗口、身份和采样边界对齐，才能把“各面板都正常”升级为对这条请求的解释。
```

### 独立验收

设计一个包含两次重试的请求，分别记录业务请求 ID 与 attempt ID；故意删除一个阶段并加入一条过期窗口的日志。让同伴在不看答案的情况下指出两个缺口，并说明哪些结论暂时不能下。提交原输入、关联结果、字段定义与下一项检查，不以监控截图数量评分。

原始依据：[OpenTelemetry 信号](https://opentelemetry.io/docs/concepts/signals/)、[Trace 上下文传播](https://opentelemetry.io/docs/concepts/context-propagation/)、[Google SRE 黄金信号](https://sre.google/sre-book/monitoring-distributed-systems/)。

---

## 课程单元 07 · 步骤⑦ 验质量 + 稳服务：RAG 评测口径与服务可靠性（墙 4）

## 步骤⑦ 验质量 + 稳服务：RAG 评测口径与服务可靠性（墙 4）


```chapter-delivery
{"uid": "revised-u2-step-07"}
```



```course-standard
{"sku":"u2","task":"reliability"}
```

> 本节目标：比较有上限与无上限的教学重试轨迹，计算一次业务请求的总尝试数。

```mermaid
flowchart LR
 N0["请求预算"]
 N1["超时"]
 N2["有限重试"]
 N3["失败保留"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：重试会放大负载；幂等、总时限和失败分类应先于重试次数。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.7 步骤⑦ 验质量 + 稳服务：RAG 评测口径与服务可靠性（墙 4）｜技术点 (7)(8)

#### 3.7.1 技术点 (7) RAG 评测口径：把「感觉不错」变成证据

**小王的麻烦**：老板问「机器人答得怎么样？」小王说「感觉还不错，大部分都能答」。老板不信。小王决定用 hit@k 评测，跑完发现是 **0%**——他第一反应是脚本坏了，准备改代码。

**图解：拒答混淆矩阵四格（哪一格最危险）**

```text
                应该答              不该答
拒了        该答却拒了 ✗          不该答且拒了 ✓（正确拒答）
答了        该答且答对 ✓          不该答却答了 ✗✗ 最危险（把幻觉当答案）
```

**图解：hit@k 与 MRR 各惩罚什么**

```text
检索结果 [x, a, z]，正确答案 a：
  hit@1 = 0   hit@2 = 1   hit@3 = 1     ← 前 k 条里有没有正确答案
  MRR：a 排在第 2 位 → 1/2 = 0.5         ← 第一个正确结果的排位倒数，惩罚「排得太靠后」
```

**三步推导**：

1. **为什么 hit@k 的分母只算「该答」**：不该答的查询本来就没有正确答案，放进分母会稀释检索质量分，还掩盖拒答能力；
2. **为什么还要 MRR**：hit@k 只看「有没有」，MRR 看「排第几」——正确文档排到第 5 位和第 1 位，体验差很多；
3. **代入实测算例**（labs 样本）：q1 检索 `[x,a,z]`，a 在第 2 位 → hit=1、RR=0.5；q2 检索 `[c,x]`，c 在第 1 位 → hit=1、RR=1.0；所以 hit@3=(1+1)/2=**1.0**、MRR=(0.5+1)/2=**0.75**；不该答的 q3 单独进混淆矩阵，不占检索分母。

**代码解读：`labs/rag_eval.py`（完整口径）+ `scripts/rag_eval.py`（口径反例）**

```python
## labs/rag_eval.py —— 完整口径，真实脚本，离线可跑，不调模型 API
SAMPLE = [
    {"id": "q1", "relevant": ["a", "b"], "retrieved": ["x", "a", "z"], "answerable": True,  "refused": False},
    {"id": "q2", "relevant": ["c"],      "retrieved": ["c", "x"],      "answerable": True,  "refused": True},
    {"id": "q3", "relevant": [],         "retrieved": ["x"],           "answerable": False, "refused": True},
]
## ① 参数设计：每条样本五件事——id / 正确答案(relevant) / 检索结果(retrieved) / 该不该答(answerable) / 拒没拒(refused)
##   用文档 id 对齐，不用「文档标题字符串」硬比

confusion = {"answerable_answered": 0, "answerable_refused": 0,
             "unanswerable_answered": 0, "unanswerable_refused": 0}
## ② 核心逻辑：
##   每行先归入混淆矩阵一格（该答/不该答 × 答了/拒了）
##   relevant 非空才计算 hit / recall / MRR；不该答的查询不进检索分母
top = retrieved[:k]
found = len(relevant.intersection(top))
hit = int(found > 0)                                  # hit@k：前 k 里有 = 1
rank = next((i for i, doc in enumerate(top, 1) if doc in relevant), None)
rr = 1 / rank if rank else 0                          # MRR：第一个正确结果的排位倒数
## ③ 输出判断：retrieval_denominator 才是 hit@k / MRR 的分母；
##   refusal_confusion 四格单独看，「不该答却答了」最危险

## 反例 scripts/rag_eval.py：用文档「标题字符串」做精确匹配
##   expected = {"年假 5 天起"}，top[0] = "政策：年假 5 天起" → 不相等 → 命中 0
##   这不是 bug，是口径问题：命中判定必须先用文档 id 对齐标签
```

**真实样例输出**（真实实测，标注口径）：

```bash
## 真实实测（Python 3.12 运行 labs/rag_eval.py）
$ python rag_eval.py
{
  "k": 3,
  "queries": 3,
  "retrieval_denominator": 2,        # ← 分母：只有 2 条「该答」
  "hit_at_k": 1.0,
  "recall_at_k": 0.75,
  "mrr_at_k": 0.75,
  "refusal_confusion": {
    "answerable_answered": 1,        # 该答且答对 ✓
    "answerable_refused": 1,         # 该答却拒了 ✗（样本故意留的失败例）
    "unanswerable_answered": 0,      # 不该答却答了 ✗✗（最危险，这里为 0）
    "unanswerable_refused": 1        # 不该答且拒了 ✓
  }
}

## 真实实测（Python 3.12 运行 scripts/rag_eval.py 简化版）——口径不对，如实报 0%
$ python rag_eval.py
Hit@1 = 0%   MRR = 0.00   正确拒答 = 0/3
## 原因：它用「文档标题字符串」精确匹配，标签「年假 5 天起」≠ 文档「政策：年假 5 天起」
## 这正是评测第一个要统一的东西：命中判定的口径
```

**调优注意事项（实战踩坑）**：

- ⚠️ **把「不该答」的查询塞进 hit@k 分母**：数字被稀释，且掩盖拒答能力——分母只算「该答」；
- ⚠️ **标签用字符串硬比**：上面真实复现的 0% 就是结果，改用文档 id 对齐；
- ⚠️ **只看检索分数不看拒答**：「不该答却答了」是客服场景最危险的错误，必须单独统计；
- ⚠️ **引用不回指原文**：答案里的引用必须能指回检索结果中的段落，否则是装饰品；
- ✅ **≥20 条冻结 qrel + hit@k / MRR / 拒答混淆矩阵三件套 + 引用可回指**，这是课程 Lab7 与验收表的统一口径。

---

#### 3.7.2 技术点 (8) 服务可靠性：超时、重试、限流与幂等

**小王的麻烦**：机器人偶尔卡 30 秒才回。小王把模型调用超时设成 60 秒，用户反而等得更久；限流按「请求数」算，一个超长问题就把服务打满；用户连点两次「提交」，结果重复生成、重复扣费。

**图解：时间预算要逐层递减**

```text
用户 ← 客户端（2s）← 网关（2s）← 服务（3s）← 模型调用（3s）
每一层超时只留自己那一段，加起来 ≤ 端到端预算
最坏：模型 3s 超时 + 退避 1s + 再试 3s = 7s（压进 10s 预算内）
```

**图解：按请求数限流 vs 按 token 预算限流 + 幂等**

```text
按请求数限流：1 个 8000-token 长请求 = 1 次配额 → 服务被它一个人打穿
按 token 预算：每租户 100k token / 分钟 → 长请求也吃配额，公平

幂等：请求带 id=req-123 → 下游按 id 去重
      用户连点两次同一个请求，只生成一次、只扣一次费
```

**三步推导**：

1. **为什么超时要递减**：每层重试的时间会叠加进端到端；每层都要留自己的预算，又不能超过总预算；
2. **为什么重试要退避 + 抖动、只对幂等操作**：所有客户端同时重试 = 雪崩；非幂等操作重试 = 重复下单、重复写库；
3. **代入小王算例**：模型调用超时 3s、重试 1 次退避 1s → 最坏 3+1+3=7s；按 token 限流时，一个 8000-token 长请求约等于 1000 条 8-token 短请求的预算。

**代码解读：`labs/rl_pipeline.py`（有界队列 = 限流与背压）+ `cost.py`（重试不是免费的）**

```python
## labs/rl_pipeline.py —— 有界队列的确定性模拟，真实脚本
def simulate(ticks=20, capacity=4, produce_every=1, learn_every=3, max_staleness=1):
    queue = deque(); version = 0; ...
    for tick in range(ticks):
        if tick % produce_every == 0:
            if len(queue) < capacity: queue.append(...)   # ① 参数设计：capacity = 队列上限 = 限流水位
            else: backpressured += 1                      #    满员 → 背压 +1 → 上游必须减速
        if tick % learn_every == 0 and queue:
            sample = queue.popleft()
            staleness = version - sample["policy_version"]
            if staleness > max_staleness: dropped += 1    # ② 核心逻辑：太旧的请求直接丢弃
            else: accepted += 1; version += 1             #    （过期重试的幂等语义：旧版本不再生效）
    # ③ 输出判断：backpressured > 0 → 生产端限流减速；
    #   stale_dropped > 0 → 消费端跟不上，要么扩容，要么调整丢弃策略

## 超时 / 重试预算（设计口径）：
##   下游超时 3s + 重试 1 次退避 1s → 最坏 7s，算进端到端 SLO
## cost.py 的口径提醒：成本报告必须含「闲置与失败重试」——重试不是免费的
```

**真实样例输出**（真实实测，标注口径）：

```bash
## 真实实测（Python 3.12 运行 labs/rl_pipeline.py --ticks 20 --capacity 4 --learn-every 3）
$ python rl_pipeline.py --ticks 20 --capacity 4 --learn-every 3
{
  "accepted": 5,
  "stale_dropped": 2,          # 2 条样本因为太旧被丢弃
  "producer_backpressure": 9,  # 20 个 tick 里 9 次被背压 → 生产端必须限流
  "pending": 4                 # 队列满
}

## 真实实测（scripts/cost.py）：失败重试会进成本
$ python cost.py
每千次问答成本 ≈ 20.0 元
按平均 5 QPS 24h 跑，月成本 ≈ 259,200 元
口径：单价要写清来源；成本报告必须含闲置与失败重试，才算完整
```

**调优注意事项（实战踩坑）**：

- ⚠️ **超时设成「永远等」**：一个卡住的下游能把全部请求拖死；每一段都要有超时；
- ⚠️ **重试无退避、无抖动**：请求集体重试 = 雪崩；只对幂等操作重试，且退避 + 抖动；
- ⚠️ **按请求数限流**：长请求和短请求耗能差很多，按 token 预算才公平；
- ⚠️ **没有幂等键**：重复提交会重复生成、重复扣费；请求带 id，下游按 id 去重；
- ✅ **时间预算逐层递减 + 重试退避抖动 + 按 token 限流 + 幂等 id**，四件套一起落地。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task reliability
```

比较有上限与无上限的教学重试轨迹，计算一次业务请求的总尝试数。

应留证据：总预算、每次尝试、最终状态。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
单次超时不代表整个请求预算；保留最终失败和中间尝试。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

接真实下游前先做过载与幂等验证。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/u2-foundation-camp?unit=standard-u2-project)；[查看实训与环境要求](/courses/u2-foundation-camp/practice)。


## 本章实战：一次失败，为什么会变成更多失败？

模型服务偶发超时，调用方增加重试；网关也重试，下游 SDK 同样重试。一次用户问题可能触发多倍实际调用，把已经拥塞的服务继续压满。本章要把业务请求、物理尝试、时间预算和质量门禁分开记录，给出能执行的失败策略。

先修是 HTTP 失败分类、请求 ID 与基本 SLO。实验使用公开的教学时间预算执行有限策略模型；它不是实际网络压测。当前包可以另外运行本机 HTTP 503/429 响应，但模型中的毫秒数字是显式假设，不能被引用为设备实测。

### 重试必须同时回答四个问题

| 问题 | 需要明确的契约 |
| --- | --- |
| 什么错误可以重试 | 临时错误、超载、参数错误和鉴权错误分别处理 |
| 最多尝试多少次 | 写明是否包含第一次，逐层策略不能暗中相乘 |
| 最晚什么时候停止 | 单次超时与端到端 deadline 一起检查 |
| 重复执行是否可接受 | 对写操作考虑幂等键、去重和最终状态核对 |

退避与抖动能减少同步重试，但不能创造无限资源。熔断、限流、降级和队列上限解决的是不同问题，不应只把所有开关都打开就宣布可靠。对模型服务，降级到缓存或另一个模型还要满足业务质量和权限边界。

### 计算一份真实有边界的预算

教学条件是一次尝试耗费 40ms，第二次之前退避 10ms，最大两次且总 deadline 为 100ms。第一次失败、第二次成功时，总预算消耗 40+10+40=90ms，允许完成。若 deadline 变成 70ms，第二次需要的 50ms 已放不下，应在第一次后停止。

两层各“最多三次”可能把一次业务请求扩展为最多九次下游尝试；如果第三层也重复，放大还会继续。报告必须保留业务请求分母与实际尝试分母，不能把重试后最后一次成功当成前面没有失败。

### 三组实验

```bash
python run_chapter.py --case baseline --out retry-baseline
python run_chapter.py --case fault --out retry-fault
python run_chapter.py --case transfer --out retry-transfer
```

基线的 attempt_count 应为 2，elapsed_ms 为 90。故障组的 deadline 只允许一次尝试；迁移组第一条是 unauthorized，即使后续教学列表放了 ok，也不能盲目消耗下一次尝试。

先预测，再检查 attempts 逐项轨迹与最终 status。checks_passed 只代表边界行为符合这组教学规则；“故障组正确停止”同样可以通过规则检查，不表示业务请求成功。学生报告必须同时写规则验证结果与业务结果。

### 与 RAG 质量验收连接

HTTP 200 不是回答正确；重试获得一个无依据答案也不应算达标请求。质量验收至少包括可回答题、材料缺失题和无权限题。对检索遗漏、生成不支持引用、越权与系统失败分别分类，否则同一个“准确率”无法指出该修哪一层。

把真实服务接入时，保留每次尝试的状态、错误类型、开始/结束、模型或后端身份、缓存/降级标记与质量结果。若使用已有 P1 计量工具，继续遵守首文本、usage 和失败口径；不能把流式事件数直接当 token。

```answer
基线能在预算内完成第二次尝试；70ms 故障组应停止并保留失败；鉴权错误组应先修复权限而不是反复调用。反证之一是操作不幂等：同样的重试策略对只读问答可接受，对创建工单或扣费可能产生重复副作用。可靠策略必须放回具体业务契约检查，不能从本章模型推出所有请求都该重试两次。
```

### 独立迁移与验收

选择一个真实或自拟的只读接口与一个有副作用的工具调用，分别写可重试错误、尝试上限、deadline、幂等要求和降级边界。故意设计一次“时间仍够，但不应重试”的反例。提交三组原始结果、自己的策略表和一项会推翻采用决定的观察。

原始依据：[Google SRE 级联故障](https://sre.google/sre-book/addressing-cascading-failures/)、[Google SRE 过载处理](https://sre.google/sre-book/handling-overload/)、[AWS 重试、退避与抖动](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)。

---

## 汇编后的最终验收

重画完整系统与业务流，选择一个未见输入，再现一个故障并给出决定。对每个关键结论引用原始字段、命令与版本；哈希核对一致性，不证明真实性。没有设备时明确列出待验项。专家审查、学员试学与真实昇腾结果不预填通过。

[回到本课项目](/learn/u2-foundation-camp?unit=standard-u2-project) · [回到复盘](/learn/u2-foundation-camp?unit=revised-u2-review)
<!-- commercial-depth:end -->
