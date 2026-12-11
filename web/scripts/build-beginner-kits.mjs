import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = join(WEB, "content");
const KIT_ROOT = join(CONTENT, "beginner-kits");
const DOWNLOADS = join(WEB, "public", "downloads", "beginner-kits");
const VISUALS = join(WEB, "public", "images", "beginner-chapters");

const courses = [
  {
    id: "workbuddy", name: "WorkBuddy 办公入门", camp: "workbuddy-camp", material: "workbuddy-camp-materials.json",
    slugs: ["competitive-analysis", "weekly-report", "quality-verification", "meeting-notes", "proposal-outline", "data-analysis", "workflow-map", "batch-generation", "template-library", "capstone-project"],
    capstone: "WorkBuddy 工作流毕业实战", promise: "把一项真实办公任务做成可核验、可复用的工作流。",
  },
  {
    id: "content-creator", name: "AI 内容创作", camp: "content-creator-camp", material: "content-creator/camp-materials.json",
    slugs: ["topic-generation", "viral-copywriting", "quality-verification", "video-script", "multi-platform", "ai-visual", "content-matrix", "batch-production", "content-sop", "capstone-project"],
    capstone: "个人内容创业系统上线", promise: "把定位、创作、发布与复盘串成可持续的内容流程。",
  },
  {
    id: "data-decision", name: "AI 数据决策", camp: "data-decision-camp", material: "data-decision/camp-materials.json",
    slugs: ["data-mindset", "data-cleaning", "data-quality", "customer-analysis", "sales-funnel", "ops-dashboard", "data-insights", "data-visualization", "data-report", "capstone-project"],
    capstone: "数据驱动决策系统实战", promise: "从合成业务数据走到可复核的分析、建议和汇报。",
  },
  {
    id: "code-starter", name: "AI 编程入门", camp: "code-starter-camp", material: "code-starter/camp-materials.json",
    slugs: ["ai-coding-mindset", "dev-setup", "first-website", "portfolio-site", "automation-scripts", "mini-tools", "api-calling", "debugging", "dev-workflow", "capstone-project"],
    capstone: "个人 AI 工具集上线", promise: "从需求卡出发，做出能运行、能检查、能继续维护的小作品。",
  },
  {
    id: "personal-brand", name: "AI 个人品牌", camp: "personal-brand-camp", material: "personal-brand/camp-materials.json",
    slugs: ["brand-positioning", "ai-persona", "competitor-analysis", "xiaohongshu", "wechat-article", "video-script", "acquisition-funnel", "private-domain", "brand-sop", "capstone-project"],
    capstone: "个人品牌运营系统上线", promise: "把真实专业经验组织成定位、内容、互动和复盘系统。",
  },
];

const sharedPolicy = `\n\n## 使用边界与核验\n- 先用虚构、公开或已脱敏材料练习；未经单位批准，不上传客户、员工、财务、合同或内部文件。\n- AI 输出是草稿。数字、事实、来源、承诺、对外发送和系统变更都要由学员本人复核。\n- 样例仅用于教学，不代表真实客户、业务数据或效果。将模板迁移到工作场景前，替换敏感字段并走单位审批。\n`;

const promptFrame = (course, module) => `【角色】你是${course.name}课程中的协作助手。请协助完成「${module.name}」。\n\n【目标】${module.desc}\n\n【业务背景】{{背景与目标}}\n【目标对象】{{受众/协作对象}}\n【原始材料】{{粘贴已脱敏材料，或说明可用字段}}\n【限制条件】{{时限、格式、平台规则、禁止事项}}\n\n【执行方式】\n1. 先复述任务、输入和缺失信息；信息不足时先提问，不要补造事实。\n2. 给出可检查的步骤与初稿，并将推断和事实分开标记。\n3. 逐项对照目标、输入材料和约束条件自查，列出待人工确认项。\n4. 输出可编辑结果，并说明如何复用。\n\n【输出结构】任务理解｜处理步骤｜结果草稿｜依据/假设｜待核验项｜下一步。\n\n【质量要求】不虚构数据、来源、案例、经历或效果；避免确定性收益承诺；保留人工审核点。${sharedPolicy}`;

function courseModules(course) {
  const data = JSON.parse(readFileSync(join(CONTENT, course.material), "utf8"));
  return Object.entries(data.materials).flatMap(([dayKey, day]) => day.modules.map((module, i) => ({
    day: Number(dayKey.match(/\d+/)?.[0] ?? 1),
    slug: course.slugs[(Number(dayKey.match(/\d+/)?.[0] ?? 1) - 1) * 3 + i],
    name: module.name,
    desc: module.exercise ?? module.name,
    takeaway: (module.deliverables ?? []).join("、") || module.takeaway || "本章练习成果",
    refs: [...(module.template ? [module.template] : []), ...(module.templates ?? [])],
  })));
}

function createGenericSample(course) {
  if (course.id === "workbuddy") return {
    "samples/meeting-transcript.md": "# 教学样例：项目周会\n\n本样例为虚构内容。\n\n- 设计同学：周三前补充首页文案方案，负责人林同学。\n- 产品同学：确认报名流程的两个必填字段，负责人陈同学，周四中午前。\n- 开发同学：先用测试环境验证，不要修改线上数据；下次周会汇报阻塞项。\n- 风险：页面发布前需要业务负责人审批。\n",
    "samples/work-log.csv": "日期,事项,状态,投入小时,证据\n周一,整理需求,完成,2,需求纪要\n周二,制作页面草稿,进行中,3,本地预览\n周三,核对字段,待确认,1,待产品确认\n",
  };
  if (course.id === "content-creator") return {
    "samples/audience-brief.md": "# 教学样例：新手办公效率\n\n目标读者：刚开始独立承担行政与项目协作工作的新人。\n常见问题：会议后不知道如何把讨论转成负责人和期限；周报容易变流水账。\n可用证据：课程提供的虚构会议纪要与工作记录。\n内容边界：不声称保证爆款、涨粉或收入；案例与数字需有来源。\n",
    "samples/editorial-calendar.csv": "发布日期,主题,受众问题,形式,证据来源,行动引导,状态\n第1周,会议纪要转行动清单,会后如何跟进,图文,虚构会议样例,领取清单,待制作\n第1周,周报写出成果,如何避免流水账,短视频,虚构工作记录,保存模板,待制作\n",
  };
  if (course.id === "data-decision") {
    const rows = ["date,region,channel,leads,qualified,orders,revenue_cny"];
    const regions = ["East", "South", "North"];
    const channels = ["Search", "Referral", "Event"];
    for (let i = 0; i < 30; i++) {
      const leads = 18 + ((i * 17) % 55);
      const qualified = Math.max(1, Math.round(leads * (0.28 + (i % 4) * 0.05)));
      const orders = Math.max(0, Math.round(qualified * (0.12 + (i % 3) * 0.04)));
      const revenue = orders * (800 + (i % 5) * 200);
      rows.push(`2026-${String(1 + Math.floor(i / 10)).padStart(2,"0")}-${String(1 + (i % 10) * 2).padStart(2,"0")},${regions[i%3]},${channels[i%3]},${leads},${qualified},${orders},${revenue}`);
    }
    rows.push("2026-03-21,East,Search,42,17,3,3600");
    rows.push("2026/03/23,South,Referral,,11,2,2400");
    rows.push("2026-03-25,North,Event,35,999,4,4800");
    return {
      "samples/synthetic-sales-funnel.csv": `${rows.join("\n")}\n`,
      "samples/data-notes.md": "# 数据说明与答案边界\n\n这是程序生成的教学数据，不对应真实组织或客户。末尾故意加入：重复日期记录、日期格式不一致、缺失线索数、异常的 qualified 数。清洗时不得静默删除：先标记问题、说明规则、保留原始文件，并在核验表记录处理决定。金额单位为人民币元。\n",
    };
  }
  if (course.id === "code-starter") return {
    "starter-code/personal-tool/index.html": `<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>我的任务板</title><link rel="stylesheet" href="style.css"></head><body><main><p class="eyebrow">AI 编程入门 · 本地练习</p><h1>我的任务板</h1><p>先添加一项任务，再尝试修改页面样式与交互。</p><form id="task-form"><label for="task-input">新任务</label><div class="form-row"><input id="task-input" required maxlength="80" placeholder="例如：整理本周会议纪要"><button>添加</button></div></form><ul id="task-list" aria-live="polite"></ul><button id="clear-done" class="secondary" type="button">清除已完成任务</button><p class="notice">任务只保存在当前浏览器。不要输入公司机密或个人敏感信息。</p></main><script src="app.js"></script></body></html>\n`,
    "starter-code/personal-tool/style.css": `:root{font-family:system-ui,"Microsoft YaHei",sans-serif;color:#152d40;background:#f4f1e9}*{box-sizing:border-box}body{margin:0;padding:32px 16px}main{max-width:680px;margin:auto;padding:32px;background:#fff;border:1px solid #d7ddd9;border-radius:20px;box-shadow:0 16px 40px #17394a12}h1{margin:.25rem 0;font-size:2.4rem}.eyebrow{color:#0d7b78;font-weight:700}.form-row{display:flex;gap:8px;margin-top:8px}input{flex:1;min-width:0;padding:12px;border:1px solid #b9c7ca;border-radius:10px;font:inherit}button{padding:12px 16px;border:0;border-radius:10px;background:#0c7776;color:white;font:inherit;font-weight:700;cursor:pointer}.secondary{background:#e7edeb;color:#153345}li{display:flex;align-items:center;gap:10px;margin:10px 0;padding:12px;background:#f4f7f3;border-radius:10px}.notice{margin-top:24px;color:#667782;font-size:.9rem}@media(max-width:520px){main{padding:22px}.form-row{flex-direction:column}}\n`,
    "starter-code/personal-tool/app.js": `const form=document.querySelector("#task-form");const input=document.querySelector("#task-input");const list=document.querySelector("#task-list");const clear=document.querySelector("#clear-done");let tasks=JSON.parse(localStorage.getItem("tasks-v1")||"[]");function save(){localStorage.setItem("tasks-v1",JSON.stringify(tasks));render()}function render(){list.replaceChildren();for(const task of tasks){const item=document.createElement("li");const check=document.createElement("input");check.type="checkbox";check.checked=task.done;check.setAttribute("aria-label","完成："+task.text);check.addEventListener("change",()=>{task.done=check.checked;save()});const label=document.createElement("span");label.textContent=task.text;label.style.textDecoration=task.done?"line-through":"none";item.append(check,label);list.append(item)}}form.addEventListener("submit",event=>{event.preventDefault();const text=input.value.trim();if(!text)return;tasks.push({text,done:false});input.value="";save()});clear.addEventListener("click",()=>{tasks=tasks.filter(task=>!task.done);save()});render();\n`,
    "starter-code/README.md": "# 任务板起步项目\n\n无需安装依赖。直接在浏览器打开 index.html。完成标准：能添加、勾选、刷新后保留、清除已完成任务；手机宽度下可操作。代码使用 textContent 写入任务，避免把用户输入解析成 HTML。练习 API 时只使用公开测试接口，不要提交密钥。\n",
    "starter-code/safe_file_organizer.py": `"""Safe sample: copy files into extension folders; dry-run unless --apply is passed."""\nfrom pathlib import Path\nimport argparse, shutil\n\ndef organize(source: Path, target: Path, apply: bool = False) -> list[str]:\n    source, target = source.resolve(), target.resolve()\n    if not source.is_dir():\n        raise ValueError(f"Source folder does not exist: {source}")\n    if source == target or source in target.parents:\n        raise ValueError("Target must be outside the source folder")\n    actions = []\n    for item in sorted(source.iterdir()):\n        if not item.is_file():\n            continue\n        folder = item.suffix.lower().lstrip(".") or "no-extension"\n        destination = target / folder / item.name\n        actions.append(f"COPY {item} -> {destination}")\n        if apply:\n            destination.parent.mkdir(parents=True, exist_ok=True)\n            shutil.copy2(item, destination)\n    return actions\n\nif __name__ == "__main__":\n    parser = argparse.ArgumentParser()\n    parser.add_argument("source", type=Path)\n    parser.add_argument("target", type=Path)\n    parser.add_argument("--apply", action="store_true", help="Actually copy files; default is preview only")\n    args = parser.parse_args()\n    print("\\n".join(organize(args.source, args.target, args.apply)) or "No files found")\n    if not args.apply:\n        print("Preview only. Re-run with --apply after checking the paths and output.")\n`,
  };
  return {
    "samples/brand-interview-notes.md": "# 目标用户访谈练习记录（虚构样例）\n\n受访对象：刚独立负责团队内容运营的职场新人。\n原话：不知道发什么；写完没有同事帮忙审；不确定如何把内容引到咨询。\n场景：工作日晚间独立创作。\n不应推断：预算、购买意愿、行业规模。\n待验证问题：团队最常遇到的内容审批阻塞是什么？哪些内容资源能合规公开？\n",
    "samples/public-content-matrix.csv": "账号代号,公开内容主题,常用形式,证据类型,互动方式,观察日期\n样例A,入门教程,图文,演示步骤,评论提问,2026-01-01\n样例B,案例复盘,短视频,过程记录,收藏提示,2026-01-01\n样例C,工具比较,长文,公开资料链接,问卷,2026-01-01\n",
  };
}

function workbook(course, modules) {
  return modules.map((m, i) => {
    const dayModules = modules.filter(x => x.day === m.day);
    const items = (JSON.parse(readFileSync(join(CONTENT, course.material), "utf8")).materials[`day${m.day}`]?.modules ?? []);
    const original = items.find(x => x.name === m.name) ?? {};
    const prompt = promptFrame(course, m);
    return `# 第 ${i + 1} 章｜${m.name}\n\n**训练日：** Day ${m.day}　 **课程页面：** /${course.camp}/lessons/${m.slug}\n\n## 目标与成果\n\n${m.desc}\n\n**本章交付：** ${m.takeaway}\n\n## 学员练习单\n\n1. 写清楚本次要完成的真实任务和使用对象。\n2. 填写输入材料、约束、截止时间与验收条件。\n3. 使用下面的提示词先生成可编辑草稿。\n4. 抽查事实、数字、来源和格式；记录一个修改原因。\n5. 保存通过核验的版本，并写下下次可复用的步骤。\n\n## 提示词模板\n\n\`\`\`text\n${prompt}\n\`\`\`\n\n## 验收标准（每项 0–2 分）\n\n- 任务目标和受众清楚：___ / 2\n- 输入材料与边界明确：___ / 2\n- 结果满足格式和业务要求：___ / 2\n- 关键事实经过人工核验：___ / 2\n- 能说明如何复用或改进：___ / 2\n\n**合格线：** 总分至少 8/10，且事实核验项不得为 0。未达标时修改后重新提交。\n\n## 讲师复盘提问\n\n- 哪一步最影响结果质量？\n- 哪条信息是材料中没有的，如何避免模型猜测？\n- 换一个岗位或平台，哪些条件必须调整？\n\n${sharedPolicy}`;
  }).join("\n\n---\n\n");
}

function buildCourse(course) {
  const sourceData = JSON.parse(readFileSync(join(CONTENT, course.material), "utf8"));
  const modules = courseModules(course);
  const capstone = { day: 3, slug: course.slugs[9], name: course.capstone, desc: course.promise, takeaway: "毕业作品、核验记录、复用说明", refs: [] };
  const all = [...modules, capstone];
  const dir = join(KIT_ROOT, course.id);
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });

  const refs = [...new Set(modules.flatMap(m => m.refs))];
  if (course.id === "code-starter" && !refs.includes("capstone-project")) refs.push("capstone-project");
  const refFiles = refs.map((ref, i) => {
    const m = modules.find(module => module.refs.includes(ref)) ?? (ref === "capstone-project" ? all[all.length - 1] : modules[0]);
    const content = `# ${ref}\n\n對应章节：${m.name}\n\n${promptFrame(course, m)}\n`;
    return [`templates/${ref}.md`, content];
  });
  const files = new Map([
    ["README.md", `# ${course.name} · 3 天实战工具包\n\n${course.promise}\n\n## 你会完成\n\n- 9 个主题练习与 1 个毕业项目。\n- 每章一份学习单、可复制提示词和明确验收标准。\n- 讲师运行手册、成果评分表、样例材料与复盘记录。\n\n## 开始前\n\n1. 先读 facilitator-run-sheet.md，确认环境、分组和时间安排。\n2. 先从虚构或脱敏材料练习。代码课请看 starter-code/README.md；数据课请先看 samples/data-notes.md。\n3. 每个章节按页面链接打开课程，再用对应练习单记录过程和结果。\n4. 完成毕业项目后，按 assessment-rubric.md 互评并补齐核验记录。\n\n## 目录\n\n- facilitator-run-sheet.md：三天训练日程与讲师提示。\n- learner-workbook.md：10 章练习单。\n- assessment-rubric.md：过程与成果评分标准。\n- templates/：与课程资料清单对应的可复用模板。\n- samples/：虚构或合成练习材料。\n- starter-code/：无需第三方依赖的代码课起步项目（仅编程课）。\n\n所有样例数据均为虚构/合成数据，不能当作真实业务证据。\n${sharedPolicy}`],
    ["learner-workbook.md", workbook(course, all)],
    ["assessment-rubric.md", `# 成果验收与互评标准\n\n## 五项通用标准（每项 0–4 分）\n\n| 维度 | 0 | 2 | 4 |\n|---|---|---|---|\n| 任务定义 | 没有目标或对象 | 目标明确但边界缺失 | 目标、对象、输入、限制、验收条件齐全 |\n| 方法应用 | 只复制结果 | 能完成主流程 | 能解释关键步骤并按场景调整 |\n| 质量核验 | 未检查 | 检查格式或部分事实 | 有可追溯的核验记录，关键项均通过 |\n| 成果可用 | 无交付物 | 草稿可展示 | 可编辑、结构清楚、能按说明复用 |\n| 风险与协作 | 忽略隐私/权限 | 能指出风险 | 使用脱敏样例，能说明审批、人审和升级边界 |\n\n## 判定\n\n总分 20 分，16 分及以上通过；“质量核验”或“风险与协作”低于 2 分必须整改后再评。毕业项目至少包含一个可运行/可展示成果、一份核验清单和一段复用说明。\n\n## 讲师观察记录\n\n学员：________　课程：${course.name}　作品：________\n\n亮点：__________________________________________________\n\n待改进：________________________________________________\n\n复核结果：□ 通过　□ 修改后复核　　复核人/日期：________________\n`],
    ["facilitator-run-sheet.md", `# 讲师运行手册｜${course.name}\n\n## 教学原则\n\n每个主题按“问题卡 → 专家示范 → 跟练 → 独立挑战 → 核验 → 复盘”运行。讲师现场示范必须使用虚构/脱敏材料；涉及对外发布、数据写回、代码部署或自动操作时，先演示审批与回退。\n\n## 每日 10 小时训练安排（餐休与短休不计入训练时长）\n\n| 时间 | 时长 | 教学动作 | 证据/检查点 |\n|---|---:|---|---|\n| 09:00–10:30 | 90 分钟 | 目标说明、前测、第一主题讲解与示范 | 任务卡完整 |\n| 10:45–12:15 | 90 分钟 | 第一主题带练与同伴互查 | 完成首个小交付 |\n| 13:15–14:45 | 90 分钟 | 第二主题拆解与示范 | 说清输入、边界、验收 |\n| 15:00–16:30 | 90 分钟 | 第二主题独立练习、讲师巡回反馈 | 留下核验记录 |\n| 16:45–18:15 | 90 分钟 | 第三主题实操或跨主题综合任务 | 作品可展示 |\n| 19:15–20:45 | 90 分钟 | 真实场景迁移挑战/毕业项目 | 同伴按量表评审 |\n| 20:45–21:45 | 60 分钟 | 复测、修订、反思和次日计划 | 版本、问题、下一步齐全 |\n\n当天训练 600 分钟；午餐、晚餐和短休另计。场地需能支持晚间训练、餐食和学员休息。若实际班期采用不同安排，应在开班通知中同步更新。\n\n## 每个主题的讲师话术骨架\n\n1. “这项任务最终要交给谁，TA 用它做什么决定？”\n2. 先演示失败样例，再示范拆解任务和设置质量检查点。\n3. 学员独立完成时只给方法提示，不替学员代做。\n4. 让学员指出事实、推断和待确认内容。\n5. 记录常见错误，并把可复用修正写入模板库。\n\n## 分组与现场支持\n\n建议 2–3 人一组轮换操作者、复核者和记录者；每轮交换角色。所有学员需独立完成一次关键操作，不能只观察队友。\n`],
    ["course-map.json", JSON.stringify({ version: 2, course: course.name, campRoute: `/${course.camp}`, lessons: all.map((m, index) => ({ order: index + 1, day: m.day, slug: m.slug, title: m.name, objective: m.desc, takeaway: m.takeaway, image: `/images/beginner-chapters/${course.id}/${m.slug}.webp` })), trainingMinutesPerDay: 600, assessment: "assessment-rubric.md", generatedFrom: course.material }, null, 2)],
  ]);
  for (const [name, content] of [...files, ...refFiles, ...Object.entries(createGenericSample(course))]) {
    const target = join(dir, name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content, "utf8");
  }
  const visualSource = join(VISUALS, course.id);
  if (existsSync(visualSource)) cpSync(visualSource, join(dir, "visual-guides"), { recursive: true });
  if (course.id === "code-starter") {
    const lab = join(WEB, "public", "beginner-kits", "code-starter");
    if (existsSync(lab)) rmSync(lab, { recursive: true, force: true });
    cpSync(join(dir, "starter-code"), lab, { recursive: true });
  }
  mkdirSync(DOWNLOADS, { recursive: true });
  const archive = join(DOWNLOADS, `${course.id}.zip`);
  if (existsSync(archive)) rmSync(archive, { force: true });
  const source = dir.replaceAll("'", "''");
  const output = archive.replaceAll("'", "''");
  execFileSync("powershell.exe", ["-NoProfile", "-Command", `Compress-Archive -Path '${source}\\*' -DestinationPath '${output}' -Force`], { stdio: "inherit" });
  return { id: course.id, modules: all.length, templates: refs.length, archive };
}

const result = courses.map(buildCourse);
console.log(`Built ${result.length} beginner toolkits: ${result.map(x => `${x.id} (${x.modules} chapters, ${x.templates} templates)`).join(", ")}`);
