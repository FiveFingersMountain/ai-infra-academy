
## 独立交付实训：真正接收一条流，并找准首文本

TTFT 在本课定义为客户端发起请求到收到第一个非空 content 的时间。角色帧、心跳、usage-only 帧都不算首文本。它包含客户端、传输、排队与服务端计算的综合影响，不等于设备 prefill 时间。本地课包启动真实回环 HTTP SSE 服务并由客户端逐行解析，验证计量代码，服务内容由教学帧生成，没有模型推理。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线先发角色再发两个文本帧；故障只发角色与 usage，返回 empty_output=true、ttft_s=null；迁移先发 usage-only 帧再发文本，仍以真实文本时刻计首输出。真实本机时延不设置固定合格线，因为操作系统调度会变化；验收检查事件解释、完成标志和未知状态。

### 常见错误与答案

从调用开始到函数最终返回测到的是端到端时间；从HTTP响应头到首文本省略了部分等待；把空字符串记为首token会低估延迟。代理缓冲可能将多帧一起交给客户端，看似“首输出慢、随后很快”，需要同时核对直连与经网关的时间线，不能立即断言模型计算慢。

独立任务：给收集器增加 request_id 和服务端版本字段，将原始事件与派生指标分文件保存。接入昇腾服务时只替换 endpoint、鉴权和模型名配置，先运行本地边界测试，再运行真实模型探针。提交一条正常流、一条空输出和一条usage前置流，逐条解释首文本判定，不能只提交一张平均延迟截图。

参考：[WHATWG Server-sent events](https://html.spec.whatwg.org/multipage/server-sent-events.html)。
