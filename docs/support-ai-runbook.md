# 数字客服（Support AI）维护手册

> 面向后续会话复用：知识库扩容、答非所问排查、向量召回与护栏调参的完整流程。
> 本机实测路径：`D:\agentwork\CodexWork\local-test\academy-delivery`（迁移后），Python 用 `server\.venv\Scripts\python.exe`。

## 0. 架构总览（L1 + L2 + L4）

| 层 | 职责 | 关键实现 |
| --- | --- | --- |
| L1 知识库 | 站内事实的唯一来源，答案必须带出处 | `web/content/support/faq-source.json`（62 条）→ 构建生成 3 个产物 |
| L2 向量召回 | 口语化问法也能召回正确条目 | bge-m3（Ollama /api/embed，1024 维）+ bigram 词项分，RRF 融合取 top10 |
| L4 护栏 | 无候选能答时直接转人工，杜绝 4B 模型"硬选" | 确定性正则（越界类）+ 分数门（余弦/词项双信号）+ 模型空选转人工 |
| 模型选择 | 从候选里挑 1~2 条最贴切的答案 | qwen3:4b，JSON 约束 ids∈enum，temperature=0 |

请求处理顺序（`server/app/services/support_ai.py` 的 `answer()`）：

1. 联系方式/敏感信息正则（邮箱、6 位以上数字、验证码、订单号…）→ handoff
2. `OUT_OF_SCOPE_STANDALONE`（生活/闲聊/硬性无关，如股市、美食、失恋、老师电话、什么GPU、英文版…）→ handoff
3. `OUT_OF_SCOPE_INTENT` × `OUT_OF_SCOPE_TOPIC` 同时命中（帮我写周报/做 PPT/订机票…）→ handoff
4. `_candidates()` 召回：embed 不可用回退纯 bigram；`_weak_match()` 命中 → 空候选 → handoff
5. `_select()` 调模型；模型返回空列表 → handoff；模型返回非法 id → unavailable
6. 并发/频率护栏：同一时刻只跑一个请求、60s 窗口最多 12 次，超出返回 unavailable

知识库构建产物（由 `web/scripts/build-support-knowledge.mjs` 生成，勿手改）：

- `web/content/support/knowledge.generated.json`（前端搜索页）
- `web/content/support/FAQ.md`（人工复核文档）
- `server/content/support-knowledge.generated.json`（服务端召回目录）

## 1. 维护 FAQ 条目

1. 改 `web/content/support/faq-source.json`：
   - `question` 用最标准的问法；`aliases` 收集口语化同义问法（别名会同时提升向量与词项召回分）。
   - `sources` 必须指向站内真实文件（构建时校验文件存在）；`links` 必须是以 `/` 开头的站内入口。
   - 别名在 62 条之间必须唯一（跨条目重复会构建失败）。
2. 重新生成并校验：

   ```powershell
   cd web
   node scripts/build-support-knowledge.mjs        # 重新生成 3 个产物
   node scripts/build-support-knowledge.mjs --check # CI 用：不一致即报错
   ```

3. 跑测试：`cd server; .\.venv\Scripts\python.exe -m pytest tests -q -p no:cacheprovider --basetemp=<可写目录>`（全量 104 项）。
4. 部署注意：**必须 `--force-recreate`**。`docker compose up -d --build` 只重建镜像不重建容器，旧进程的 `lru_cache` 会一直用旧 catalog/旧 embed 缓存，看起来像"没生效"。

## 2. 答非所问排查清单

用户报告"答非所问"时按顺序查：

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 明显越界问题（天气/股市/代写/情感）返回了课程答案 | 正则没覆盖到这类请求 | 在 `OUT_OF_SCOPE_*` 加对应主题词，加完补 `test_expanded_out_of_scope_classes_hand_off_without_calling_model` 参数 |
| 冷门越界问题仍被模型硬选 | 分数门放行了（余弦/词项与合法问题重叠） | 这类只能靠正则兜底或接受转人工；参见"校准方法" |
| 合法问题却转人工 | 别名缺失导致召回分低于门线 | 给对应条目补 `aliases`（把用户原话写进别名），重测分数 |
| 召回对但模型选了错条目 | 候选里混入相近条目 | 检查该条目的 `question/aliases` 是否与别的条目撞义；必要时收紧 `SUPPORT_AI_RULES` |
| 返回 unavailable | ollama 未起 / 4B 模型被卸载 / 并发或 60s 内超 12 次 | `ollama ps` 看模型；单测并发把 qwen3:4b 换成更强的模型（L3 API）是根治手段 |
| HTTP 测试中文乱码 | PowerShell 默认 GBK 编码发 body | 必须用 UTF-8 字节 body：`[Text.Encoding]::UTF8.GetBytes((@{question=$q}|ConvertTo-Json -Compress))` |

## 3. 分数门校准方法（重要）

门线（`server/app/config.py`）：

- `support_recall_min_cosine = 0.45`：余弦低于它视为明显无关 → handoff
- `support_recall_mid_cosine = 0.60`、`support_recall_min_bigram = 5.0`：余弦处于中低区且词项分也低 → handoff

校准必须用**生产代码路径**的分数，不能拿临时脚本自造的 embed 前缀当数（文档侧不加 BGE 指令前缀、query 侧加；前缀用法不一致会让余弦整体虚高 0.1~0.2，导致门线错标）。方法：

```powershell
cd server
$env:PYTHONPATH="<repo>\server"; $env:SUPPORT_OLLAMA_URL="http://localhost:11434"
.\.venv\Scripts\python.exe - <<见下>>
```

```python
import app.services.support_ai as s
rows = s._catalog(); emb = s._embed_all()   # 真实 embed（bge-m3，需先 ollama ps 有模型）
def stats(q):
    qe = s._embed_query(q)
    vec = [s._cosine(qe, e) for e in emb]
    big = s._bigram_scores(q, rows)
    return max(vec), max(big), s._weak_match(max(vec), max(big))
```

- 合法问题：要求 cos 明显高于 0.45、bigram ≥ 5，最好有 0.05+ 余量；不足就补别名。
- 越界问题：cos 通常 < 0.45 或 bigram < 5；若与合法问题分数重叠（如实测 GPU 规格问法与"讲师背景"几乎同分），**不要**硬抬门线——会误杀合法问题，改为正则确定性拦截。
- 别名是杠杆：把用户实际问法原样写进对应条目的 `aliases`，cos/bigram 会显著抬升。

## 4. 本地与部署环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `SUPPORT_OLLAMA_URL` | 空（=不可用） | Ollama 地址；本地 override 用 `http://host.docker.internal:11434` |
| `SUPPORT_OLLAMA_MODEL` | `qwen3:4b` | 选择模型 |
| `SUPPORT_EMBED_MODEL` | `bge-m3` | 向量模型 |
| `SUPPORT_AI_TIMEOUT` | 16 | 模型单次超时；4B CPU 推理建议 60-120 |
| `SUPPORT_EMBED_TIMEOUT` | 300 | 首次建目录 embed 缓存可能很慢 |
| `SUPPORT_AI_RULES` | 空 | 附加规则，只会收紧选择范围 |
| `SUPPORT_SELECT_CANDIDATES` | 6 | 传给 qwen 的候选数；10→6 实测约 20s→2s |
| `SUPPORT_SELECT_NUM_CTX` | 8192 | 选择阶段上下文；对延迟几乎无影响 |
| `SUPPORT_SELECT_NUM_PREDICT` | 40 | 选择阶段最大输出；40 足够输出 ids |
| `SUPPORT_SELECT_TRIM` | true | 裁剪卡片 answer 到 120 字符、aliases 到 3 条以缩短 prompt |

本地验证 compose：`deploy/prod/docker-compose.yml` + 临时 override（dev 模式、暴露 8000、原生 Ollama、企微无效 key），用 `docker compose --env-file .env -f deploy/prod/docker-compose.yml -f <override> up -d --build --force-recreate server`。Ollama 侧建议 `OLLAMA_KEEP_ALIVE=30m`、`OLLAMA_MAX_LOADED_MODELS=2`（compose 已带默认），避免 bge/qwen 逐请求换入换出（每次加载 5-10s）。

## 5. 已知边界

- 4B 模型面对 10 个候选**从不返回空**（实测 10/10 越界问题全部硬选），所以 L4 护栏是防答非所问的必需层，不能只靠提示词；候选数降到 6 后需重跑 quality probe 校验选对率（见 §3 的实测列表）。
- 延迟实测（本机 16 核 CPU，2026-12）：候选 10 → 约 18-23s/次；候选 6 + 裁剪 → 约 2s/次（首次含 qwen 加载 5-10s，靠 OLLAMA_KEEP_ALIVE 摊平）。FAQ 原文/别名命中走前端本地秒回，不走模型。
- 4B CPU 推理仍是体验瓶颈的底线；L3 接云端大模型 API 可根治（需要网关 key，未启用）。
- 分数门在 embed 不可用时会退化为纯 bigram（覆盖面弱）；正则已覆盖绝大多数明显越界类，剩余风险可接受。
- 生产部署（华为云 ECS、真实域名、企微 webhook）需要服务器入口与密钥，尚未提供。
