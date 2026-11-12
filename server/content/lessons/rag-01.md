# RAG 环境准备：先跑离线基线，再扩展模型与 API

> 目标：在独立环境中复现最小检索链路，记录依赖和原始输出。安装和模型下载时间因环境而异。

## 1. 下载完整配套资料

购买后进入本课程学习页，点击“下载完整课程资料”。ZIP 中 `rag/` 目录含 5 份脚本、4 份教学知识文本与依赖清单，`lessons/` 含完整课程正文。公开项目页的 common 起始包则提供无额外依赖的 CPU 实验。

不要单独复制一份 Python 文件就期望完整运行。脚本通过 `__file__` 定位同目录下的 `data/knowledge/`，保留目录结构才能读取示例文档。

## 2. 隔离环境，先验证最小路径

本次离线基线使用 Python 3.11。其他 Python 和依赖组合应根据相应软件官方支持矩阵核对，不根据“最新”推断兼容。进入解压后的 `rag` 目录执行：

```sh
python -m venv .venv
```

Windows PowerShell 激活：

```powershell
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-basic.txt
python 01_minimal_rag.py "年假有几天"
python 05_eval_rag.py
```

macOS / Linux 激活用 `source .venv/bin/activate`。如果本机禁止激活脚本，可直接用 `.venv` 中的 Python 绝对路径执行，不必修改全局执行策略。

01 使用 TF-IDF 拼装检索与 Prompt，不调用生成模型。05 在未安装 sentence-transformers 时运行 TF-IDF / BM25 基线，适合首先检查数据和指标口径。其文件前缀 qrel 属于文件级匹配，不能当作精确 chunk 召回率。

## 3. 再增加语义检索与模型调用

02/03 需要 sentence-transformers 和对应模型，首次下载通常需要网络和磁盘空间。模型许可、镜像、驱动和包版本需要单独确认。04 需要 LangChain、Chroma 与兼容聊天接口；这是学习原型，还需要访问控制、引用校验、租户隔离与运行治理，才能讨论生产部署。

```powershell
$env:OPENAI_API_KEY="填写你自己的密钥"
$env:OPENAI_BASE_URL="填写服务商官方说明中的兼容地址"
$env:RAG_MODEL="填写该账户有权调用的模型标识"
```

密钥仅放在服务端环境，不放入截图、代码仓库或浏览器。课程不代开账户；模型、网络与 API 费用由实际使用量和服务商计费决定，不承诺固定花费。原稿 `requirements.txt` 是功能依赖清单，不代表全部组合已锁定验证。

## 4. 常见故障与定位顺序

| 现象 | 先检查什么 |
|---|---|
| 没有文档或零个 chunk | 是否保留 data/knowledge，文件编码是否 UTF-8 |
| 缺少 jieba / numpy | 当前解释器和安装依赖的解释器是否一致 |
| 模型下载失败 | 网络、磁盘、官方仓库与许可，不反复改检索参数 |
| API 鉴权失败 | 环境变量、模型访问权与服务商状态，不打印密钥 |
| 有命中但答错 | 分别核对检索块、上下文、生成与引用，不直接归咎模型 |

## 5. 自检与提交

写一份环境记录，包含 Python 版本、依赖版本、脚本命令、文档数、chunk 数与一次原始输出。解释“TF-IDF 检索成功”和“完整 RAG 生成正确”有什么区别。参考分析：前者只检查候选文本是否被召回，后者还涉及上下文组装、模型回答、事实与引用验证，不能由一次检索命中直接推出。
