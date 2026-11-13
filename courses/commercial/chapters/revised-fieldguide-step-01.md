
## 独立交付实训：一条请求的七个位置与证据缺口

把请求画成入口、鉴权/准入、等待、tokenize、prefill、decode、发送/结束七个位置。实际引擎可能合并、异步或重叠其中阶段，因此这是一张定位图，不是保证每段互斥可相加的计时表。客户端只能直接看到发起、收到文本和结束；服务端阶段必须用关联 trace 或 profiler 核对。

教学时间线设发起0秒、角色帧0.1秒、首文本0.2秒、末文本0.5秒、结束0.6秒。客户端首文本延迟为0.2秒，端到端为0.6秒；不能把0.2秒全部叫 prefill，也不能把末文本到结束的0.1秒算成 decode。模型实际 token 数依据服务端 usage 或可核对 tokenizer，不能数 SSE 帧。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线复算时间线，故障只有角色/usage帧没有文本，TTFT 应为未知而非0；迁移将第一个文本推迟，比较指标变化。记录是显式构造的时间点，不是设备性能测试。实验输出 `server_prefill_time_proven=false` 提醒你还缺内部阶段证据。

独立任务：为每个位置填写“直接观测、通过关联推断、未知”之一，并给队列与网络缓冲设计区分实验。参考答案应至少指出：相同客户端 TTFT 可以来自不同服务端分解，无法仅凭一个总时长反推出根因。迁移到新网关或新引擎，保留客户端口径，重新建立阶段映射与关联 ID。验收交付一张生命周期图、一个含失败的时间线和一条尚未被证明的假设。

参考：[OpenTelemetry Signals](https://opentelemetry.io/docs/concepts/signals/)。
