
## 独立交付实训：并发升高后首输出变慢，要补哪条证据

观察“并发从2到8，TTFT变大”，至少有四个候选解释：排队增加、长输入争用、CPU tokenize忙、网关缓冲。单凭客户端TTFT无法区分。实验设计要提出有区分力的观察：保持输入长度与到达过程固定，分别采集队列等待、服务端阶段、CPU与直连/网关时间线。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线关联入口、检索、生成三个阶段；故障移除某阶段，输出 incomplete 增加；迁移加入无法对应入口的孤立日志，输出 orphan_ids。它验证关联逻辑能发现缺口，不会自动确定性能根因。时间相近也不等于同一请求，要使用请求与trace标识。

参考答案：“先把batch调大”不是诊断。若真实服务端队列等待占主导，优先复核负载与准入；若执行阶段增长，再做固定输入和固定活跃序列的对照；若服务端平稳而经网关首输出变慢，检查缓冲和网络。每个结论引用同一时间窗的证据，记录仍可能存在的混杂因素。

独立任务：给一个主张列出两个竞争假设，为每个假设写预期信号和可推翻它的观察。迁移到新环境保留假设表，重新采集，不能把旧卡型的经验阈值当作新卡型事实。验收是一份最小补测方案和一次故障证据链，而不是十个随机调参开关。

参考：[OpenTelemetry Context propagation](https://opentelemetry.io/docs/concepts/context-propagation/)。
