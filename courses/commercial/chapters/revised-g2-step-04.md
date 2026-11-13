
## 独立交付实训：把“我做过”变成可由同伴复核的说明

新手展示作品容易只讲安装过程。本节练习四句话：用户遇到什么问题、你的系统如何处理、哪条证据支持结果、仍有什么没做。用一个成功例与一个拒答例，沿输入→检索→证据→输出讲清楚，不将规则生成器说成自己训练的大模型。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

课包实际写入README、输入、输出和说明文件，再生成SHA256清单。基线核对完整；故障删除必要输入，应报告missing；迁移在生成清单后修改输出，应报告mismatched。哈希只说明文件与清单一致，不证明内容真实，也不证明作者具备独立工程能力。

### 从产物到理解

同伴先按命令运行，再随机改一个问题或资料事实，请作者解释变化。如果只会复述参考答案，加入一个未见输入，要求先预测后运行。费曼式讲解用来暴露理解缺口，不把“讲得通俗”当作正确性的唯一标准；解释仍需来源、实验与反例支持。

独立任务：录一段三分钟演示，第一分钟讲问题与边界，第二分钟展示一个成功和一个失败，第三分钟解释一个取舍。另交纯文本讲稿、命令和原始结果，不依赖视频才能验收。评分分别看复现、解释、故障诊断和迁移，严重的越权/虚假数据不能用表达流畅抵消。接入真实模型后更新服务适配与证据，不覆盖原教学来源。

参考：[Carnegie Mellon：教学目标、评价与活动对齐](https://www.cmu.edu/teaching/assessment/basics/alignment.html)。
