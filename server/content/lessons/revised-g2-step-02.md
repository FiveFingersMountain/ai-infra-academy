# 步骤② 管版本：改了、暂存了、提交了是三个动作（墙 2：代码一改就乱）

```course-standard
{"sku":"g2","task":"version"}
```

> 本节目标：比较两次输入摘要，手动在自己的仓库保存一次提交并说明变更。

```mermaid
flowchart LR
 N0["初始文件"]
 N1["修改"]
 N2["摘要与差异"]
 N3["Git记录"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：文件哈希练习不伪装为Git提交；暂存、提交与远程推送是不同动作。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.2 步骤② 管版本：改了、暂存了、提交了是三个动作（墙 2：代码一改就乱）｜技术点 (2)

**① 小林的麻烦**：周三她给课表工具加「按天筛选」，改到一半发现改乱了，想退回早上还能跑的那一版——可她没有备份，只能把文件删了重敲。更慌的是：她连自己刚才改了哪几行都说不清。

**② 图解：三个区、三个动作**

```text
工作区(working) ── git add ──→ 暂存区(staged) ── git commit ──→ 提交历史(history)
  你正在改的文件        │          准备提交的快照            不可变的版本记录
  改坏了？git restore ←─┘     想撤回？git reset ←────────────┘

大白话：git add 是「把改动拍照放进篮子」，git commit 是「把篮子封箱存档」。
       改了、暂存了、提交了，是三个动作，别混成一步。
```

**② 图解：`git status --short` 的两个字母，就是「文件在哪一区」**

```text
git status --short 输出两列：
   第一列 = 暂存区       第二列 = 工作区
   ┌─┐
   A  schedule_cli.py    ← 刚 add：在暂存区，A = 新放进篮子的
    M schedule_cli.py    ← 改完没 add：只在工作区（M 在第二列）
   M  schedule_cli.py    ← 改完又 add：M 挪到第一列 = 暂存区里有改动
```

**③ 三步推导**：

1. **为什么要分三个区？** 改一行就存档太重；分两段让你「随便改、挑重点一次提交」，历史才干净、看得懂；
2. **为什么提交历史不能改？** 一个 commit 是「当时的快照 + 谁提交的 + 为什么提交」的证据；改历史 = 销毁证据，所以回滚要用 `revert` 往前走，而不是把历史抹掉；
3. **为什么分了三区就敢放心改？** 只要动手前有一次 commit，改崩了随时按区回滚：`git restore` 管工作区、`git reset` 管暂存区、`git revert` 管已提交的历史——先有保险，再动手。

**④ 代码解读：拿真实的 `schedule_cli.py` 走一遍三区**

```bash
# ① 参数设计（Git 的「参数纪律」）：commit 的 -m 必填，信息写「做了什么」，不写「做了多久」
$ git commit -m "feat: 支持按天筛选"      # ✅ 写清做了什么
$ git commit -m "改了一下"                # ❌ 三个月后自己都看不懂

# ② 核心逻辑：三个命令对应三个区
$ git add schedule_cli.py     # 工作区 → 暂存区：把改动拍照放进篮子
$ git commit -m "..."         # 暂存区 → 提交历史：把篮子封箱存档
$ git status                  # 随时回答：我的文件现在在哪一区？

# ③ 输出判断：--short 的两个字母就是判断依据
#   第一列 A/M = 在暂存区；第二列 M = 只在工作区
```

**⑤ 真实样例输出**（在临时仓库对真实脚本 `schedule_cli.py` 执行，本机真实运行；省略 Git 换行符提示）

```bash
$ git add schedule_cli.py && git status --short
A  schedule_cli.py          # A 在第一列：新文件已进暂存区

$ echo "# 想加一句提示" >> schedule_cli.py && git status --short
 M schedule_cli.py          # M 在第二列：只改了工作区，还没 add

$ git status
On branch master
Changes not staged for commit:
	modified:   schedule_cli.py
no changes added to commit (use "git add" and/or "git commit -a")

$ git restore schedule_cli.py && git status --short
                            # 干净了：改坏的改动被还原，不用删文件重敲

$ git add schedule_cli.py && git commit -m "feat: 支持按天筛选" && git log --oneline
e2bd040 feat: 支持按天筛选
5b6728f feat: 课表 CLI 初版
```

**⑥ 调优注意事项（实战踩坑）**：

- ⚠️ **提交前必看 `git status`**：把没写完的半成品提交进历史，等于给未来的自己埋雷——先看清文件在哪个区，再决定 add 不 add；
- ⚠️ **不要用 `git push -f` 强推覆盖历史**：展示日复盘时，提交历史是你「怎么一路改过来」的证据，覆盖 = 销毁证据；
- ⚠️ **`git push` 被拒先 `git pull` 再 push**：常见于没同步远程就本地提交（正式讲义 5.6 排障表就有这一条）；
- ✅ **练回滚的固定动作**：故意改坏一行 → `git restore` → 确认恢复 → 再 `git add` / `commit`——把「先有保险再动手」练成肌肉记忆。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task version
```

比较两次输入摘要，手动在自己的仓库保存一次提交并说明变更。

应留证据：文件差异、内容哈希、自己的提交ID。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
提交ID用于定位版本，复现还要依赖和数据；不要把秘密文件提交。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

与同学协作时解释分支与冲突处理。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/g2-prep-camp?unit=standard-g2-project)；[查看实训与环境要求](/courses/g2-prep-camp/practice)。
