
## 独立交付实训：三分钟研究评审与五个追问

第一个30秒讲问题、已有工作和可反证假设；接下来60秒讲冻结基线、唯一改动及样本；再60秒讲收益、退化、失败和不确定性；最后30秒给采用、拒绝或补测决定。讲稿不是结果真实性证明，所有关键结论都应能定位到产物。

五个追问分别是：为什么这个基线公平？哪些证据能推翻你的解释？结果是否来自调参泄漏？环境变化后哪些仍成立？别人怎样复现？对每个追问准备一个原始文件和一个明确局限，不用更多术语掩盖缺失证据。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

实验实际生成并验证文件证据清单。基线完整；故障缺少原始结果，必须阻断复验；迁移结果被改动后哈希不符。integrity_ok只说明清单内部一致，authenticity_proven始终为false，仍需核对来源、日志和独立执行。

独立任务：请同伴从新目录按README复现，并记录所需人工帮助；再让同伴选择一个未见输入，作者先预测再运行。提交带行级数据的结果、引用来源、完整命令、环境版本与评审问答。真实昇腾还未运行的项目明确保留待验栏；不能把材料齐全或代码测试通过表述为研究结论已被证实。

参考：[ACM Artifact Review](https://www.acm.org/publications/policies/artifact-review-and-badging-current)。
