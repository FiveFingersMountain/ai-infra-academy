# 步骤① 建可复现：为什么「能跑」不等于「可复现」（墙 1）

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
# ① 参数设计：入口单一 + 参数外置
p.add_argument("--port", type=int, default=8000)   # labs/qa_service.py：唯一入口，端口是参数不是写死
# 反例 scripts/memory_budget.py：LAYERS=28, KV_HEADS=4, CONTEXT=4096 全写死成常量
#   换个模型就要改代码，别人拿到也不知道这些数从哪来
# 正例 labs/memory_budget.py：kv_bytes() 纯函数 + --layers/--kv-heads 参数化
#   test_labs.py 还能自动验证 → 参数外置、逻辑函数化，别人才跑得出同样的数

# ② 核心逻辑：可复现四要素落到仓库文件
#   依赖锁定 → pyproject.toml + uv.lock
#   入口单一 → README 只给一个启动命令
#   路径不硬编码 → Path(__file__).resolve().parent / 环境变量
#   日志与异常 → logging + 级别 + 时间戳，错误写「什么失败 + 建议动作」
# labs/README.md 就是复现契约：python qa_service.py --port 8000 一个命令起服务

# ③ 输出判断：跑一遍自检（scripts/snippet_07.sh），三条全过才算「环境可复现」
```

```bash
# scripts/snippet_07.sh —— 三行自检，对应「版本 / 环境 / 应用」三层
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
