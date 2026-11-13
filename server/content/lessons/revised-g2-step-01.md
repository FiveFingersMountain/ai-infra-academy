# 步骤① 玩终端：命令 = 动词 + 参数 + 上下文（墙 1：不会终端）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-g2-step-01"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"g2","task":"terminal"}
```

> 本节目标：从解压包运行程序，换一个工作目录再用明确输入路径，记录差异。

```mermaid
flowchart LR
 N0["当前目录"]
 N1["输入文件"]
 N2["运行命令"]
 N3["输出"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：相对路径依赖当前目录；命令执行成功仍需检查输出内容。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.1 步骤① 玩终端：命令 = 动词 + 参数 + 上下文（墙 1：不会终端）｜技术点 (1)

**① 小林的麻烦**：周一连上云主机，屏幕上只有一个 `$` 和一个光标。她想看课表，第一反应是「图形界面在哪」，可这台机器没有鼠标可点。她怕敲错、怕敲了没反应，更怕一敲就把什么东西弄坏了。

**② 图解：一条命令是三块拼图**

```text
$ python schedule_cli.py schedule.csv --day 周一
  │      │                  │            │
  │      │                  │            └─ 参数(选项)：只显示某天
  │      │                  └─ 参数(位置)：喂给程序的课表文件
  │      └─ 参数：告诉程序要做什么
  └─ 动词：启动哪个程序（这里是 Python 解释器）

  上下文：这行字是在「哪个目录」里敲的
          → 相对路径 schedule.csv 就从当前目录开始找
```

一句话：**动词 = 启动谁；参数 = 怎么做；上下文 = 从哪儿找东西。** 报错「文件不存在」，八成是上下文（当前目录）不对，不是命令拼错。

**② 图解：管道把两个命令接成一条流水线**

```text
cat schedule.csv | grep 周一
      │                └─ 动词 2：筛出含「周一」的行
      └─ 动词 1：把文件内容整段打出来

前一个命令的输出 ──→ 变成后一个命令的输入
这就是「组合命令」的基本单位：一件小事一个命令，用 | 串起来。
```

**③ 三步推导**：

1. **命令为什么长这样？** 机器上装了成千上万个程序，每条命令都在回答两件事：启动哪个程序、给它什么材料——所以天然是「动词 + 参数」；
2. **为什么参数能省掉改代码？** 同一个程序干同一类事，差异全交给参数：`schedule_cli.py` 既能打印整周、也能只打周一，靠的就是 `--day` 这一个参数，代码一行不用动；
3. **为什么报错要先读第一行？** 第一行通常写着「哪个程序、在哪个文件、第几行、出了什么错」——先看它，就能判断是动词错了、参数错了，还是上下文（目录）错了。

**④ 代码解读：`schedule_cli.py` 逐段拆**（真实脚本，样例 1，W1 的 Lab1 骨架）

```python
# ① 参数设计：把「筛不筛、筛哪天」做成命令行参数——程序写一次，换个用法不用改代码
ap = argparse.ArgumentParser()
ap.add_argument("file", help="课表 CSV（列：day,time,course,room）")
ap.add_argument("--day", default=None, help="只显示某天，如：周一")
a = ap.parse_args()
# 你敲的 `python schedule_cli.py schedule.csv --day 周一` 正好填满这三行：
#   python = 动词；schedule_cli.py + schedule.csv = 位置参数；--day 周一 = 选项参数

# ② 核心逻辑：读文件 → 按天分桶 → 排序打印（脚本的价值：一条命令替代「打开文件一行行翻」）
rows = load(a.file)
by_day = defaultdict(list)
for r in rows:
    by_day[r["day"]].append(f"{r['time']}  {r['course']} @ {r['room']}")
days = [a.day] if a.day else sorted(by_day)

# ③ 输出判断：读不到内容就明确报错并退出，不假装成功（给方向，不替人猜）
if not rows:
    print("CSV 为空：请检查列名是否为 day,time,course,room"); sys.exit(1)
```

**⑤ 真实样例输出**（`schedule_cli.py` 真实运行，课表 CSV 为演示用 4 行数据）

```bash
$ python schedule_cli.py schedule.csv
== 周一 ==
  08:00-09:40  高等数学 @ 教一 301
  10:00-11:40  大学英语 @ 教二 205
== 周三 ==
  08:00-09:40  程序设计基础 @ 实验楼 402
== 周五 ==
  14:00-15:40  线性代数 @ 教三 110

$ python schedule_cli.py schedule.csv --day 周一
== 周一 ==
  08:00-09:40  高等数学 @ 教一 301
  10:00-11:40  大学英语 @ 教二 205

$ python schedule_cli.py empty.csv
CSV 为空：请检查列名是否为 day,time,course,room      # 退出码 1，不假装成功
```

**⑤-补 环境自检**（`snippet_02.sh` 三行命令，每周课前 5 分钟跑一遍）

```bash
$ python --version
Python 3.15.2                    # 本机真实运行；课程要求 ≥3.11
$ git --version
git version 2.56.0.windows.4     # 本机真实运行
$ ssh -o ConnectTimeout=5 用户@云主机 echo ok
ok                               # 需连真实云主机；作者环境无云主机，此行为示意
```

**⑥ 调优注意事项（实战踩坑）**：

- ⚠️ **报错「文件不存在」先查上下文，别先怀疑拼写**：用 `pwd`（我在哪）、`ls`（这有什么）、`cd`（去哪儿）三件套定位——90% 的「命令没反应」其实是站错了目录；
- ⚠️ **Windows 终端和云主机（Linux）不一样**：路径分隔符 `\` vs `/`、`dir` vs `ls`——练习统一在云主机上做，能少一半坑；
- ⚠️ **别手抄长命令**：从讲义复制、或用 `↑` 调出上一条再改——手抄是最常见的低级报错来源；
- ✅ **报错先读第一行，再搜关键词，再缩小范围**；卡住 20 分钟就问助教，别自己耗两小时（正式讲义的排障纪律）。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task terminal
```

从解压包运行程序，换一个工作目录再用明确输入路径，记录差异。

应留证据：命令、cwd、输入、输出位置。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
先解释路径和参数，不通过反复复制命令掩盖上下文问题。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

在另一系统复现，区分终端命令与Python脚本。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/g2-prep-camp?unit=standard-g2-project)；[查看实训与环境要求](/courses/g2-prep-camp/practice)。

<!-- commercial-depth:start -->
## 独立交付实训：命令相同，为什么换个目录就失败

终端命令由可执行程序、参数、环境和当前工作目录共同决定。`python app.py` 的含义不是“去项目里找app”，而是在当前上下文解析路径。本节用隔离临时目录实际启动子进程：根目录有data/input.txt，在根目录读取成功，在work目录使用同一相对路径失败，改用由项目根解析的绝对路径后恢复。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

先在纸上写出每个案例的工作目录、传入路径、预期退出码，再执行。观察 exit_code、stdout、missing_file、absolute_argument。故障案例应该留下FileNotFoundError证据，不能把异常吞掉后输出“成功”。实验不修改你现有文件，也不依赖联网。

### 读懂一个错误

区分命令不存在、Python找不到脚本、脚本找不到数据、权限不足和应用返回失败。先看退出码与stderr，再看路径与环境，最后才考虑重装依赖。给文件名加引号可处理空格，但不能修复错误目录；使用绝对路径也不能修复文件不存在。真实项目应以脚本位置、明确project-root参数或配置解析路径，避免硬编码作者电脑盘符。

独立作业：将课包放到含空格的新目录运行，记录解释器完整路径和当前目录；给命令增加显式输入参数，再从另一个目录执行。Windows PowerShell与Linux shell的引号、管道和环境变量语法应分别说明，不能混写。验收要求别人仅按README可运行成功案例并故意重现失败，且解释为何修复有效。迁移到昇腾主机时先检查系统与解释器，再检查设备依赖；不要将终端路径问题归因于NPU。

参考：[Python subprocess](https://docs.python.org/3/library/subprocess.html)，[pathlib](https://docs.python.org/3/library/pathlib.html)。
<!-- commercial-depth:end -->
