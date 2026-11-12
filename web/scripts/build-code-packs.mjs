#!/usr/bin/env node
/**
 * build-code-packs.mjs
 * 为每门课生成「代码汇总下载包」：
 *  - 从 courses/<slug>.md 提取 ``` 代码块 → web/public/code/<slug>/scripts/
 *  - 可选复制 materials/common → labs/、materials/rag → rag/
 *  - 生成 README.md、run_all.py（一键运行 CPU 安全脚本）、run.ps1 / run.sh
 *  - 打包 zip → web/public/code/<slug>.zip
 *  - 写清单 web/content/code-packs.json（课程代码页读取）
 *
 * 运行：node web/scripts/build-code-packs.mjs   （在仓库根目录）
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, cpSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(SCRIPT_DIR, "..", "..");
const COURSES = join(ROOT, "courses");
const PUBLIC = join(ROOT, "web", "public", "code");
const MANIFEST = join(ROOT, "web", "content", "code-packs.json");
const COMMON = join(ROOT, "server", "content", "materials", "common");
const RAG = join(ROOT, "server", "content", "materials", "rag");

const GENERATED_AT = new Date().toISOString().slice(0, 10);

/* ---------------------------------- 配置 ---------------------------------- */

/** 通用起步实验（labs: true 的课程复制整个目录；运行命令一致） */
const LABS_RUN = [
  { cmd: "python rag_eval.py", note: "RAG 检索质量评测（Hit@k / MRR / 拒答混淆矩阵）", run: true },
  { cmd: "python memory_budget.py", note: "推理显存预算与并发上限", run: true },
  { cmd: "python cost_report.py", note: "每百万 token 成本核算", run: true },
  { cmd: "python rl_pipeline.py", note: "RL 数据流版本 / 队列 / 背压模拟", run: true },
  { cmd: "python -m unittest test_labs -v", note: "全量单测（验证示例数字）", run: true },
  { cmd: "python qa_service.py --port 8000", note: "带引用检索问答服务（长驻进程，按 Ctrl+C 退出）", run: false },
];

/** 每门课的代码包配置 */
const PACKS = {
  "p1-inference-specialty": {
    title: "vLLM / SGLang 推理优化",
    summary:
      "KV 显存估算、逐 token 计时、并发矩阵压测、量化冒烟与成本核算脚本。" +
      "CPU 可直接跑 kv_memory.py / cost.py；其余需要已运行的推理服务或 GPU。",
    md: "p1-inference-specialty.md",
    labs: false,
    cpu: [
      { cmd: "python scripts/kv_memory.py --layers 28 --kv_heads 4 --head_dim 128 --context 4096 --concurrency 64 --weights_gib 14 --gpu_gib 24", note: "KV 显存估算（无需 GPU）" },
      { cmd: "python scripts/cost.py --tok_per_h 2400000 --gpu_cost_h 12 --gpus 1 --util 0.7", note: "每百万 token 成本核算（无需 GPU）" },
    ],
    links: [
      ["vLLM 官方文档", "https://docs.vllm.ai/en/latest/"],
      ["vLLM 性能调优", "https://docs.vllm.ai/en/latest/configuration/optimization/"],
      ["SGLang 官方文档", "https://docs.sglang.ai/"],
      ["vLLM 仓库", "https://github.com/vllm-project/vllm"],
      ["SGLang 仓库", "https://github.com/sgl-project/sglang"],
      ["PagedAttention 论文", "https://arxiv.org/abs/2309.06180"],
      ["RadixAttention 论文", "https://arxiv.org/abs/2312.07104"],
      ["Speculative Decoding 论文", "https://arxiv.org/abs/2211.17192"],
      ["GPTQ 论文", "https://arxiv.org/abs/2210.17323"],
      ["AWQ 论文", "https://arxiv.org/abs/2306.00978"],
    ],
  },
  "p2-inference-system": {
    title: "生产级推理系统设计",
    summary:
      "月度账单估算、Deployment/PDB 清单、网关限流与压测相关脚本。" +
      "CPU 可直接跑 cost_model.py；K8s 与多卡部分按 README 在对应环境验证。",
    md: "p2-inference-system.md",
    labs: true,
    cpu: [
      { cmd: "python scripts/cost_model.py --gpus 3 --gpu_cost_h 12 --target_util 0.6", note: "推理服务月度账单估算（无需 GPU）" },
    ],
    links: [
      ["vLLM 官方文档", "https://docs.vllm.ai/en/latest/"],
      ["vLLM 性能调优", "https://docs.vllm.ai/en/latest/configuration/optimization/"],
      ["SGLang 官方文档", "https://docs.sglang.ai/"],
      ["NVIDIA Orca 论文", "https://www.usenix.org/conference/osdi22/presentation/yu"],
      ["TensorRT-LLM 仓库", "https://github.com/NVIDIA/TensorRT-LLM"],
      ["TGI 文档", "https://huggingface.co/docs/text-generation-inference"],
    ],
  },
  "p3-platform-system": {
    title: "GPU 算力平台与调度",
    summary:
      "billing.py / tco.py 成本工具、dcgm-exporter / 告警 / 多租户 K8s 清单。" +
      "billing.py 配内置样例 pods.json 可立即运行；其余按 README 在平台环境验证。",
    md: "p3-platform-system.md",
    labs: true,
    cpu: [
      { cmd: "python scripts/billing.py --file scripts/pods.json --price 12", note: "按 namespace 估算卡小时与金额（样例数据）" },
      { cmd: "python scripts/tco.py --gpus 32 --gpu_price 120000", note: "自建 vs 云租 3 年 TCO（无需 GPU）" },
    ],
    links: [
      ["DCGM 官方文档", "https://docs.nvidia.com/datacenter/dcgm/latest/user-guide/index.html"],
      ["NVIDIA GPU Operator", "https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/"],
      ["Kubernetes 官方文档", "https://kubernetes.io/zh-cn/docs/"],
      ["Kubernetes 资源配额", "https://kubernetes.io/zh-cn/docs/concepts/policy/resource-quotas/"],
      ["NCCL User Guide", "https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/"],
    ],
  },
  "p4-training-rl-infra": {
    title: "分布式训练与 RL Infra",
    summary:
      "训练显存账、DDP/FSDP 骨架、NCCL 带宽自测、checkpoint 模板、MFU 与 RL 预算计算。" +
      "train_mem.py / mfu.py / rl_budget.py 在 CPU 上即可跑；多卡脚本需 torchrun + GPU。",
    md: "p4-training-rl-infra.md",
    labs: true,
    cpu: [
      { cmd: "python scripts/train_mem.py --params 7 --seq 2048 --batch 4 --hidden 4096 --layers 32", note: "7B 训练显存粗算（无需 GPU）" },
      { cmd: "python scripts/mfu.py --tokens_per_s 12000 --params 1.5 --peak_tflops 312", note: "MFU 估算（无需 GPU）" },
      { cmd: "python scripts/rl_budget.py --prompts 256 --gen_tokens 512 --gen_tps 2000 --train_step_s 8", note: "RL rollout 资源占比（无需 GPU）" },
    ],
    links: [
      ["PyTorch FSDP 文档", "https://pytorch.org/docs/stable/fsdp.html"],
      ["PyTorch DDP 文档", "https://pytorch.org/docs/stable/notes/ddp.html"],
      ["DeepSpeed ZeRO 文档", "https://www.deepspeed.ai/docs/config_init/"],
      ["Megatron-LM 仓库", "https://github.com/NVIDIA/Megatron-LM"],
      ["NCCL Troubleshooting", "https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/troubleshooting.html"],
      ["ZeRO 论文", "https://arxiv.org/abs/1910.02054"],
      ["Megatron-LM 论文", "https://arxiv.org/abs/1909.08053"],
      ["GRPO / DeepSeekMath 论文", "https://arxiv.org/abs/2402.03300"],
      ["Verl 仓库", "https://github.com/volcengine/verl"],
      ["FlashAttention 论文", "https://arxiv.org/abs/2205.14135"],
    ],
  },
  "rag-production": {
    title: "RAG 从入门到生产",
    summary:
      "RAG 五件套：最小检索原型、Embedding 检索、混合检索+重排、LangChain 编排与评测。" +
      "先 pip install -r requirements-basic.txt 再跑 01 / 05 离线基线；02~04 需要 Embedding 模型或第三方 API。",
    md: null,
    labs: true,
    rag: true,
    cpu: [
      { cmd: "python 01_minimal_rag.py \"年假有几天\"", cwd: "rag", note: "最小 TF-IDF 检索（不调 LLM）" },
      { cmd: "python 05_eval_rag.py", cwd: "rag", note: "TF-IDF / BM25 基线评测" },
    ],
    links: [
      ["RAG 配套代码与说明", "/courses/rag-production/code#files"],
      ["LangChain 文档", "https://python.langchain.com/"],
      ["Chroma 文档", "https://docs.trychroma.com/"],
      ["sentence-transformers", "https://www.sbert.net/"],
    ],
  },
  "u2-foundation-camp": {
    title: "AI 工程底座：从代码到上线",
    summary:
      "把脚本整理成可复现项目的六个起步实验：RAG 评测、显存预算、成本核算、RL 数据流模拟、" +
      "检索问答服务与全量单测，全部仅用 Python 标准库，在 CPU 上即可一键跑通。",
    md: "u2-foundation-camp.md",
    labs: true,
    cpu: [],
    links: [
      ["Docker 最佳实践", "https://docs.docker.com/build/building/best-practices/"],
      ["Kubernetes 官方文档", "https://kubernetes.io/zh-cn/docs/"],
      ["Python 官方文档", "https://docs.python.org/3/"],
      ["十二要素应用", "https://12factor.net/zh_cn/"],
    ],
  },
  "u3-employment-camp": {
    title: "AI Infra 作品集实战营",
    summary:
      "作品集起步套件：可复现项目骨架 + 检索评测 + 成本模型 + 部署模板 + 全量单测，" +
      "配 summarize.py 用样例数据演示压测结果汇总，qa_service 可本地演示「带引用的问答服务」。",
    md: "u3-employment-camp.md",
    labs: true,
    cpu: [
      { cmd: "python scripts/summarize.py scripts/results.csv", note: "压测结果汇总（样例 CSV，无需 GPU）" },
    ],
    links: [
      ["vLLM 官方文档", "https://docs.vllm.ai/en/latest/"],
      ["Docker 最佳实践", "https://docs.docker.com/build/building/best-practices/"],
      ["Kubernetes 官方文档", "https://kubernetes.io/zh-cn/docs/"],
      ["Python 官方文档", "https://docs.python.org/3/"],
      ["PagedAttention 论文", "https://arxiv.org/abs/2309.06180"],
      ["AWQ 论文", "https://arxiv.org/abs/2306.00978"],
    ],
  },
  "u4-advanced-track": {
    title: "高阶方向：工程研究项目",
    summary:
      "研究式工程起步工具：check_n.py 用样例数据演示「重复次数是否足以区分两组吞吐」，" +
      "可信压测设计、显存/成本模型、RL 数据流模拟与评测基线，帮助你用可复现实验检验假设。",
    md: "u4-advanced-track.md",
    labs: true,
    cpu: [
      { cmd: "python scripts/check_n.py scripts/a1.csv scripts/a2.csv", note: "样本量检查：两组吞吐差异是否可信（样例 CSV）" },
    ],
    links: [
      ["PagedAttention 论文", "https://arxiv.org/abs/2309.06180"],
      ["RadixAttention 论文", "https://arxiv.org/abs/2312.07104"],
      ["ZeRO 论文", "https://arxiv.org/abs/1910.02054"],
      ["Megatron-LM 论文", "https://arxiv.org/abs/1909.08053"],
      ["GRPO / DeepSeekMath 论文", "https://arxiv.org/abs/2402.03300"],
      ["PyTorch Profiler", "https://pytorch.org/docs/stable/profiler.html"],
    ],
  },
  "g2-prep-camp": {
    title: "大学先修：第一个 AI 工程作品",
    summary:
      "零基础也能跑通的小实验：检索评测（Hit@k / MRR）、显存预算、成本核算、RL 数据流模拟与全量单测，" +
      "全程标准库 + CPU，先建立「能复现、能解释」的工程习惯。",
    md: "g2-prep-camp.md",
    labs: true,
    cpu: [],
    links: [
      ["Python 官方教程", "https://docs.python.org/3/tutorial/"],
      ["Python 官方文档", "https://docs.python.org/3/"],
      ["十二要素应用", "https://12factor.net/zh_cn/"],
    ],
  },
  "g1-major-map": {
    title: "AI Infra 专业与方向地图",
    summary:
      "方向认知课的配套起步实验：先用检索评测与成本模型体会「AI 工程要交付什么」，" +
      "再决定往推理、平台还是训练方向深入。",
    md: "g1-major-map.md",
    labs: true,
    cpu: [],
    links: [
      ["Python 官方教程", "https://docs.python.org/3/tutorial/"],
      ["vLLM 官方文档", "https://docs.vllm.ai/en/latest/"],
      ["Kubernetes 官方文档", "https://kubernetes.io/zh-cn/docs/"],
    ],
  },
  "u1-job-map": {
    title: "岗位地图与学习诊断",
    summary:
      "免费自测配套包：用检索评测与显存预算两个小实验，直观感受「模型服务工程师」与「平台工程师」" +
      "分别要交付什么，再回测评页对缺口。",
    md: "u1-job-map.md",
    labs: true,
    cpu: [],
    links: [
      ["Python 官方教程", "https://docs.python.org/3/tutorial/"],
      ["vLLM 官方文档", "https://docs.vllm.ai/en/latest/"],
      ["Kubernetes 官方文档", "https://kubernetes.io/zh-cn/docs/"],
    ],
  },
  "b1-enterprise": {
    title: "企业内训与工程方案评审",
    summary:
      "企业试点常用工具：带引用的问答服务原型、成本核算、RL 数据流模拟与全量单测，" +
      "便于在真实现场前先对齐「可复现实验」的验收口径。",
    md: "b1-enterprise.md",
    labs: true,
    cpu: [],
    links: [
      ["Docker 最佳实践", "https://docs.docker.com/build/building/best-practices/"],
      ["Kubernetes 官方文档", "https://kubernetes.io/zh-cn/docs/"],
      ["十二要素应用", "https://12factor.net/zh_cn/"],
    ],
  },
  "ai-infra-fieldguide": {
    title: "AI Infra 图解手册资料包",
    summary:
      "图解手册以 277 页 PDF 为主（购买后在账户内下载）；本代码包附上课程公共起步实验，" +
      "让你在读图的同时能用 CPU 实验对照「显存 / 成本 / 检索评测」的真实数字。",
    md: null,
    labs: true,
    cpu: [],
    links: [
      ["vLLM 官方文档", "https://docs.vllm.ai/en/latest/"],
      ["PyTorch 官方文档", "https://pytorch.org/docs/stable/"],
      ["NCCL User Guide", "https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/"],
    ],
  },
};

/* ------------------------------ 讲义代码抽取 ------------------------------ */

function extractBlocks(md) {
  const lines = md.split(/\r?\n/);
  const blocks = [];
  let cur = null;
  let heading = null;
  for (const line of lines) {
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) heading = h[2];
    const fence = line.match(/^```(.*)$/);
    if (fence) {
      if (!cur) cur = { info: fence[1].trim(), lines: [], heading };
      else { blocks.push(cur); cur = null; }
      continue;
    }
    if (cur) cur.lines.push(line);
  }
  return blocks;
}

function detectLang(block) {
  const info = block.info.toLowerCase();
  if (["python", "py", "bash", "sh", "shell", "yaml", "yml", "json", "nginx", "promql", "text", "txt"].includes(info)) {
    return info;
  }
  const t = block.lines.join("\n").trimStart();
  if (/^#!.*python/.test(t)) return "python";
  if (/^#\s*[A-Za-z0-9_.-]+\.py\b/.test(t)) return "python";
  if (/^(import |from |def |class )/.test(t)) return "python";
  if (/^#\s*[A-Za-z0-9_.-]+\.(sh|bash)\b/.test(t)) return "bash";
  if (/^(kubectl |docker |nvidia-smi|torchrun |pip |python |curl |apt |export )/m.test(t)) return "bash";
  if (/^apiVersion:|^kind:/.test(t)) return "yaml";
  if (/^[│┌└┐┘├┤─|+].*[│└┐┘├┤]/.test(t)) return "text";
  return info || "text";
}

const EXT = { python: "py", py: "py", bash: "sh", sh: "sh", shell: "sh", yaml: "yml", yml: "yml", json: "json", nginx: "conf", promql: "promql", text: "txt", txt: "txt" };

function fileNameFrom(block, idx, lang) {
  for (const l of block.lines.slice(0, 4)) {
    const m = l.trim().match(/^#+\s*([A-Za-z0-9_.-]+\.(py|sh|yml|yaml|json|conf|promql|txt))\b/);
    if (m) return m[1];
    if (/^#+\s*Dockerfile\b/.test(l.trim())) return "Dockerfile";
  }
  return `snippet_${String(idx).padStart(2, "0")}.${EXT[lang] || "txt"}`;
}

function descFrom(block) {
  const used = new Set();
  if (block.heading) return block.heading.trim();
  for (const l of block.lines) {
    const m = l.trim().match(/^#+\s*(?:[A-Za-z0-9_.-]+\.\w+)\s*[-—–·]\s*(.*)$/);
    if (m) { const d = m[1].trim(); if (d && !used.has(d)) return d; }
  }
  for (const l of block.lines) {
    const m = l.trim().match(/^#+\s*(.+)$/);
    if (m) { const d = m[1].trim(); if (d && d.length < 80 && !used.has(d)) return d; }
  }
  return "";
}

/** 抽取可打包的代码块（跳过 text / 空块 / 纯配置说明） */
function extractScripts(mdPath) {
  const md = readFileSync(mdPath, "utf8");
  const blocks = extractBlocks(md);
  const out = [];
  const seen = new Set();
  blocks.forEach((b, i) => {
    const lang = detectLang(b);
    if (lang === "text" || lang === "txt") return;
    const code = b.lines.join("\n").trim();
    if (!code) return;
    let name = fileNameFrom(b, i, lang);
    if (seen.has(name)) name = name.replace(/(\.[^.]+)$/, `_${i}$1`);
    seen.add(name);
    out.push({ name, lang, code, desc: descFrom(b) });
  });
  return out;
}

/* ---------------------------------- 生成 ---------------------------------- */

function copyDir(src, dst, skipPatterns = []) {
  if (!existsSync(src)) return 0;
  let n = 0;
  const walk = (from, to) => {
    for (const entry of readdirSync(from)) {
      const s = join(from, entry);
      const rel = relative(src, s).replaceAll("\\", "/");
      if (skipPatterns.some((p) => new RegExp(p).test(rel))) continue;
      if (statSync(s).isDirectory()) walk(s, join(to, entry));
      else { mkdirSync(dirname(join(to, entry)), { recursive: true }); cpSync(s, join(to, entry)); n++; }
    }
  };
  mkdirSync(dst, { recursive: true });
  walk(src, dst);
  return n;
}

function readFileUtf8(p) {
  return existsSync(p) ? readFileSync(p, "utf8") : "";
}

function writeReadme(pack, scriptMeta) {
  const cpu = [...pack.cpu.map((c) => ({ cmd: c.cmd, note: c.note, cwd: c.cwd || ".", run: true })), ...(pack.labs ? LABS_RUN.filter((x) => x.run).map((x) => ({ cmd: `python ${x.cmd.replace(/^python /, "")}`, cwd: "labs", note: x.note, run: true })) : [])];
  const envScripts = scriptMeta.filter((s) => s.lang === "python").filter((s) => !cpu.some((c) => c.cmd.includes(s.name)) && s.lang === "python");
  const lines = [];
  lines.push(`# ${pack.title} · 代码包`, "");
  lines.push(pack.summary, "");
  lines.push("## 一键运行", "");
  lines.push("需要 Python 3.11+（标准库为主）。在本目录执行：", "");
  lines.push("```bash");
  lines.push("python run_all.py");
  lines.push("```");
  lines.push("", "Windows 可在 PowerShell 执行 `./run.ps1`，macOS/Linux 可执行 `sh run.sh`（等价调用 run_all.py）。", "");
  if (pack.cpu.length) {
    lines.push("## 本次会自动运行（CPU 可跑）", "");
    for (const c of pack.cpu) lines.push(`- \`${c.cmd}\` — ${c.note}`);
    lines.push("");
  }
  if (envScripts.length) {
    lines.push("## 需要环境（按提示自行启动）", "");
    for (const s of envScripts) lines.push(`- \`python scripts/${s.name}\` — ${s.desc || "见讲义对应章节"}`);
    lines.push("");
  }
  if (pack.labs) {
    lines.push("## 通用起步实验 labs/", "");
    lines.push("六个 CPU 实验覆盖检索评测、显存预算、成本核算、RL 数据流模拟、检索问答服务与全量单测。", "");
    lines.push("`qa_service.py` 是长驻进程（`python labs/qa_service.py --port 8000`），另开终端访问 `http://localhost:8000/healthz` 与 `/ask?q=GPU&tenant=a`。", "");
    lines.push("");
  }
  if (pack.rag) {
    lines.push("## RAG 配套代码 rag/", "");
    lines.push("```bash");
    lines.push("cd rag");
    lines.push("python -m pip install -r requirements-basic.txt");
    lines.push("python 01_minimal_rag.py \"年假有几天\"");
    lines.push("python 05_eval_rag.py");
    lines.push("```");
    lines.push("02/03/04 需要本地 Embedding 模型、可选重排或第三方 API，按各自 README 安装。", "");
    lines.push("");
  }
  lines.push("## 参考资料（可在课程代码页点击）", "");
  for (const [label, url] of pack.links) lines.push(`- [${label}](${url})`);
  lines.push("", "## 合规说明", "");
  lines.push("脚本用于教学复现与工程练习，不构成性能保证；GPU 实验结果需在锁定的驱动、框架、模型与硬件环境中验证。不要提交真实账号、密钥或客户敏感数据。");
  return lines.join("\n") + "\n";
}

function buildRunAll(pack, scriptMeta) {
  const entries = [];
  const push = (cmd, note, cwd, run) => entries.push({ cmd, note, cwd: cwd || ".", run: !!run });
  for (const c of pack.cpu) push(c.cmd, c.note, c.cwd || ".", true);
  if (pack.labs) for (const l of LABS_RUN) push(`python ${l.cmd.replace(/^python /, "")}`, l.note, "labs", l.run);
  for (const script of scriptMeta.filter(s => s.lang === "python")) {
    if (!pack.cpu.some(c => c.cmd.includes(script.name))) push(`python scripts/${script.name}`, `${script.desc || script.name}（参数与环境见讲义）`, ".", false);
  }

  const plan = JSON.stringify(entries, null, 2);
  return `#!/usr/bin/env python3
"""${pack.title} · 一键运行
CPU 可跑脚本依次执行并打印结果；需要 GPU / 服务 / 依赖的只打印启动命令。
用法：python run_all.py
"""
import os, subprocess, sys, json, shlex, importlib.util

BASE = os.path.dirname(os.path.abspath(__file__))
PLAN = json.loads(r'''${plan}''')

def main():
    ok = fail = 0
    for e in PLAN:
        print()
        print("=== " + e["note"] + " ===")
        print("$ " + e["cmd"])
        if not e["run"]:
            print("  （跳过：需要环境，命令见上；按 README 自测）")
            continue
        if e["cwd"] == "rag":
            missing = [name for name in ("jieba", "numpy", "rank_bm25") if importlib.util.find_spec(name) is None]
            if missing:
                print("  [需依赖] 先执行 python -m pip install -r rag/requirements-basic.txt；缺少：" + ", ".join(missing))
                continue
        try:
            args = shlex.split(e["cmd"])
            if args and args[0] in ("python", "python3", "python.exe"):
                args[0] = sys.executable
            subprocess.run(args, cwd=os.path.join(BASE, e["cwd"]), check=True)
            ok += 1
        except subprocess.CalledProcessError:
            print("  [失败] 退出码非 0 —— 检查依赖与参数后重试（常见：pip install -r requirements-basic.txt）")
            fail += 1
    print()
    print(f"完成：{ok} 个通过，{fail} 个失败；GPU/服务类脚本请按 README 在对应环境运行。")
    return 1 if fail else 0

if __name__ == "__main__":
    sys.exit(main())
`;
}

function buildShell(pack) {
  const sh = `#!/usr/bin/env bash
# ${pack.title} · 一键运行（等价 python run_all.py）
set -e
cd "$(dirname "$0")"
python run_all.py
`;
  const ps1 = `# ${pack.title} · 一键运行（等价 python run_all.py）
Set-Location (Split-Path -Parent $MyInvocation.MyCommand.Path)
python run_all.py
`;
  return { sh, ps1 };
}

function zipPack(packDir, zipPath) {
  // 使用 PowerShell Compress-Archive，保持顶层文件夹名
  const cmd = `Compress-Archive -Path '${packDir}' -DestinationPath '${zipPath}' -Force`;
  execFileSync("powershell.exe", ["-NoProfile", "-Command", cmd], { stdio: "ignore" });
}

/* ---------------------------------- 主流程 ---------------------------------- */

function main() {
  if (resolve(PUBLIC) !== resolve(ROOT, "web", "public", "code")) throw new Error("Unexpected generated-code directory");
  rmSync(PUBLIC, { recursive: true, force: true });
  mkdirSync(PUBLIC, { recursive: true });
  const manifest = { generatedAt: GENERATED_AT, packs: {} };

  for (const [slug, pack] of Object.entries(PACKS)) {
    const dir = join(PUBLIC, slug);
    const scriptsDir = join(dir, "scripts");
    const labsDir = join(dir, "labs");
    const ragDir = join(dir, "rag");
    mkdirSync(scriptsDir, { recursive: true });

    const scriptMeta = [];
    if (pack.md) {
      const mdPath = join(COURSES, pack.md);
      if (!existsSync(mdPath)) throw new Error(`讲义不存在: ${mdPath}`);
      for (const s of extractScripts(mdPath)) {
        writeFileSync(join(scriptsDir, s.name), s.code + "\n", "utf8");
        scriptMeta.push(s);
      }
    }
    let labMeta = [];
    if (pack.labs) copyDir(COMMON, labsDir, [String.raw`__pycache__`, String.raw`\.pyc$`]);
    if (pack.labs) labMeta = readdirSync(labsDir).filter((f) => f.endsWith(".py") || f.endsWith(".yaml") || f.endsWith(".json") || f.endsWith(".md") || f === "Dockerfile" || f.endsWith(".yml"));
    let ragMeta = [];
    if (pack.rag) copyDir(RAG, ragDir, [String.raw`__pycache__`, String.raw`\.pyc$`]);
    if (pack.rag) ragMeta = readdirSync(ragDir).filter((f) => f.endsWith(".py") || f.endsWith(".txt"));

    writeFileSync(join(dir, "README.md"), writeReadme(pack, scriptMeta), "utf8");
    writeFileSync(join(dir, "run_all.py"), buildRunAll(pack, scriptMeta), "utf8");
    const { sh, ps1 } = buildShell(pack);
    writeFileSync(join(dir, "run.sh"), sh, "utf8");
    writeFileSync(join(dir, "run.ps1"), ps1, "utf8");

    const zipPath = join(PUBLIC, slug + ".zip");

    // 给 billing.py 配样例数据
    if (slug === "p3-platform-system") {
      const sample = {
        items: [
          { metadata: { name: "svc-a-0", namespace: "team-ai", creationTimestamp: new Date().toISOString() }, spec: { containers: [{ name: "main", resources: { limits: { "nvidia.com/gpu": 1 } } }] } },
          { metadata: { name: "svc-a-1", namespace: "team-ai", creationTimestamp: new Date().toISOString() }, spec: { containers: [{ name: "main", resources: { limits: { "nvidia.com/gpu": 1 } } }] } },
          { metadata: { name: "train-b-0", namespace: "research", creationTimestamp: new Date().toISOString() }, spec: { containers: [{ name: "train", resources: { limits: { "nvidia.com/gpu": 8 } } }] } },
          { metadata: { name: "cpu-worker", namespace: "team-ai", creationTimestamp: new Date().toISOString() }, spec: { containers: [{ name: "cpu", resources: {} }] } },
        ],
      };
      writeFileSync(join(scriptsDir, "pods.json"), JSON.stringify(sample, null, 2) + "\n", "utf8");
    }
    // 给 u3 summarize.py / u4 check_n.py 配样例 CSV，保证一键可运行
    if (slug === "u3-employment-camp") {
      const rows = [];
      const csv = ["concurrency,ttft_ms,tpot_ms,ok"];
      for (const [c, ttft, tpot] of [[1, 220, 45], [1, 235, 40], [1, 218, 48], [8, 260, 52], [8, 275, 48], [8, 240, 55], [32, 420, 78], [32, 460, 85], [32, 380, 70], [64, 1100, 220], [64, 1300, 260], [64, 980, 200]]) {
        csv.push(`${c},${ttft},${tpot},1`);
      }
      writeFileSync(join(scriptsDir, "results.csv"), csv.join("\n") + "\n", "utf8");
    }
    if (slug === "u4-advanced-track") {
      const a1 = Array.from({ length: 6 }, (_, i) => ({ throughput: 60 + ((7 * (i + 3)) % 40) }));
      const a2 = a1.map((r) => ({ throughput: r.throughput + 25 }));  // 优化后明显更快，演示 |z|≥2
      writeFileSync(join(scriptsDir, "a1.csv"), "throughput\n" + a1.map((r) => r.throughput).join("\n") + "\n", "utf8");
      writeFileSync(join(scriptsDir, "a2.csv"), "throughput\n" + a2.map((r) => r.throughput).join("\n") + "\n", "utf8");
    }

    const manifestScripts = scriptMeta.map((s) => ({
      name: `scripts/${s.name}`, lang: s.lang, desc: s.desc,
      runnable: s.lang === "python" && !pack.cpu.some((c) => c.cmd.includes(s.name)),
    }));
    const cpuNames = pack.cpu.map((c) => c.cmd);
    const cpuShown = [
      ...pack.cpu.map((c) => ({ cmd: c.cmd, note: c.note, cwd: c.cwd || "." })),
      ...(pack.labs
        ? LABS_RUN.filter(l => l.run).map((l) => ({ cmd: `python ${l.cmd.replace(/^python /, "")}`, note: l.note, cwd: "labs" }))
        : []),
    ];
    manifest.packs[slug] = {
      title: pack.title,
      summary: pack.summary,
      zip: `/code/${slug}.zip`,
      dir: `/code/${slug}/`,
      cpu: cpuShown,
      scripts: scriptMeta.map((s) => ({
        name: `scripts/${s.name}`, lang: s.lang, desc: s.desc,
        cpu: cpuNames.some((c) => c.includes(s.name)),
      })),
      labs: labMeta.length ? labMeta : null,
      rag: ragMeta.length ? ragMeta : null,
      links: pack.links.map(([label, url]) => ({ label, url })),
    };
    const files = [];
    const inventory = (folder) => {for (const entry of readdirSync(folder)) {
      const file = join(folder, entry);
      if (statSync(file).isDirectory()) inventory(file);
      else files.push({name: relative(dir, file).replaceAll("\\", "/"), bytes: statSync(file).size});
    }};
    inventory(dir);
    manifest.packs[slug].files = files.sort((a,b) => a.name.localeCompare(b.name));
    const n = files.length;
    manifest.packs[slug].totalFiles = n;
    // Include fixtures and metadata before producing the downloadable archive.
    zipPack(dir, zipPath);
    console.log(`[ok] ${slug}: scripts=${scriptMeta.length} labs=${labMeta.length} rag=${ragMeta.length} total=${n}`);
  }

  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`\n清单已写入 ${MANIFEST}`);
  console.log(`代码包输出到 ${PUBLIC}`);
}

main();
