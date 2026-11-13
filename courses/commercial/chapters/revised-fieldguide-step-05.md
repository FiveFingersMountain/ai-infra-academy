
## 独立交付实训：ITL、平均TPOT与文本块间隔分开报告

一帧 SSE 可以携带零个、一个或多个 token。客户端看到文本块，不自动看到逐 token 时间。若可靠 usage 报 N 个输出token，至少两个文本事件，首末文本时差为Δt，可给出平均TPOT估计 Δt/(N-1)，同时记录其假设；它不是逐token ITL 分布。reasoning token、工具输出和 usage 口径需按实际服务核对。

同一段6个token的输出，可以分成两块也可以分成三块。假设首末时间相同，TPOT估计相同，但块间隔均值不同。仅一个文本事件时无法从客户端重建生成跨度，不能将其报告成0毫秒TPOT。没有usage时保留未知，不能直接用字符数或块数冒充token数。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

本课使用真实回环SSE：基线多文本帧且usage完整；故障只一个文本帧；迁移多帧但没有usage。检查 text_events、completion_tokens、estimated_mean_tpot_s、per_token_itl_observed。最后一项应为false，明确表明我们没有逐token观测。

独立任务：保持文本及usage一致，只调整分块方式，比较哪些指标应稳定、哪些允许变化。参考答案必须指出网络合并、SDK缓冲与解析方式都可能改变文本事件时间；若业务关心屏幕刷新，应另报用户可见块间隔，而不是混作模型生成速度。新引擎接入先复核usage是否包含额外token类别，再决定哪些指标可比较。

参考：[WHATWG Server-sent events](https://html.spec.whatwg.org/multipage/server-sent-events.html)。
