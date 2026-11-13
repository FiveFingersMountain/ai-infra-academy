
## 独立交付实训：作品、排障与迁移三条证据判断差距

评估岗位准备度不用“学过多少框架”，而看三条证据：能交付一个有边界的作品；能解释一次真实失败并定位；能在新输入或新环境保留合同、修改适配。三者分别建目录与索引。AI辅助写出的代码可以使用，但作者仍需理解关键路径、复现输出并处理未见故障。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

本节实际创建作品说明、故障复盘与迁移计划文件，再生成与校验哈希。故障缺少失败证据时必须报告missing；迁移修改文件后应报告mismatched。哈希验证不证明材料原创、经历真实或已经达到招聘标准；还需要独立执行与追问。

### 证据怎样写进简历

使用“任务、动作、可核对结果、范围”结构。没有真实硬件时写“完成CPU协议/统计测试，昇腾环境待验”，不能写“昇腾吞吐提升40%”。数字必须能从原始记录复算，分母、版本与负载要一致。项目规模与参与角色明确，团队成果不能全部归为个人独立完成。

独立任务：删除简历中一个无依据形容词，用一次错误定位记录替换。让同伴从仓库中找到你声称的结果，随机改一项输入并要求你预测影响。评分看证据可定位、技术解释、边界诚实与迁移方法；表达能力单独评价，不抵消技术缺陷。后续实际昇腾结果以新版本附加，不覆盖原始教学记录。

参考：[ACM Artifact Review](https://www.acm.org/publications/policies/artifact-review-and-badging-current)。
