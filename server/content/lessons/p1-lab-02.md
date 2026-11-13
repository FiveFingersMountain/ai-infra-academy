# 02｜先验尺子：SSE 数据块为什么不能当 token？

> 本节目标：区分模型生成、网络传输和 usage 统计；能验证分块改变时 token 总数保持不变。建议阅读 10 分钟，协议实训约 10–15 分钟。

```lesson-figure
{"chapter":"02"}
```

## 从一个会污染整份报告的错误开始

客户端收到三次含文本的数据，就在计数器上加三，最后报告“输出了三个 token”。这个算法统计的是传输事件，不一定是模型 token。代理缓冲、服务端分块和解码方式都可能改变一次事件里包含多少文本。

即使在某次实现中看起来接近一块一个 token，也不能把偶然观察当作协议保证。字符数、中文字数、SSE 块数、max_tokens 上限，都不能直接代替实际输出 token 数。

## 读图：三层概念必须分开

生成层有模型 token 序列；传输层把文本打包为 SSE 事件；计量层读取服务端 usage 并确认其语义。图中的 12 个单位被封装为 3 份只是协议教学样例，不说明真实 tokenizer 怎样切词。

还有一类容易遗漏的消息：末尾的 usage 帧可以没有生成候选，也就是 choices=[]。如果解析器直接访问 choices[0]，可能在最后一步丢掉最重要的统计。

本课记录至少分开保存：text_chunks、output_tokens、finish_reason、status、metric_complete。字段分开以后，缺失就能被看见，而不是用一个模糊的“成功”盖过去。

## 三条可以在本机验收的规则

| 输入情况 | 正确处理 | 错误处理 |
| --- | --- | --- |
| 同一输出换一种分块 | usage token 总数保持一致，块数可变 | 随块数改变报告 token 数 |
| usage-only 尾帧 | 读取 usage，允许空 choices | 强行索引 choices[0] |
| 缺少 usage | 标记计量不完整，不能猜 token 数 | 以块数或 max_tokens 补齐 |
| HTTP 失败或超时 | 保留一条失败记录 | 从请求总数里删除 |
| 流缺少正常终止 | 标记不完整并检查原因 | 把半截结果当完整结果 |

## 代码：计数来自 usage，事件只负责观察

以下摘自配套 lab.py，是解释性摘录；完整可运行版本在代码包中。

```python
usage = event.get("usage")
if isinstance(usage, dict) and type(usage.get("completion_tokens")) is int:
    tokens = usage["completion_tokens"]

for choice in event.get("choices") or []:
    content = (choice.get("delta") or {}).get("content")
    if isinstance(content, str) and content:
        chunks += 1  # 传输事件计数，不能写成 tokens += 1
```

遇到有推理 token、多模态输出或不同 tokenizer 约定的真实服务，还要核对服务端 usage 的含义。本课核心采集器面向单候选文本流，不声称覆盖所有协议变体。

## 实验：先预测，再运行

运行完整测试，也可以只做本章两个验证：

```bash
python -m unittest test_lab.ProtocolTests.test_token_count_is_not_chunk_count -v
python -m unittest test_lab.HttpTests.test_real_http_chunk_invariance -v
```

第一项验证纯计量逻辑；第二项会在临时端口启动真实本机 HTTP 服务，让同一组模拟输出以不同大小的块返回。两者都必须报告 output_tokens=12，而 text_chunks 随分块大小变化。

这证明协议计量满足设定，不证明某个模型生成了这些 token，更不是 GPU 性能测试。你提交记录时要把“本机协议执行”和“模型实测”分开。

```lab-playground
{"mode":"stream"}
```

## 反例挑战

同学说：“我数的是 SSE 块，只比同一服务的前后配置，应该没有影响。”这个结论缺什么条件？

```answer
他需要证明传输分块方式和 usage 语义在比较中都没有改变，而且即便比例稳定，也应清楚把指标叫作事件速率而非 token 吞吐。一个真正正确的计量器不该依赖未声明的“一块等于一个 token”假设。配置、代理、缓冲或服务版本变化后，这个假设可能失效。
```

## 在昇腾服务上先验接口，再测性能

设备更换不改变“块数不等于 token”的定义，但服务和网关能提供什么字段可能改变。按环境手册手动启动已配好依赖的服务，再执行：

```bash
python experiment.py smoke --profile profiles/my-baseline.json
```

检查非空文本、usage、finish_reason 与完成标记。冒烟通过只说明该次计量路径可用，不说明 NPU 性能或业务质量达标。缺 usage、单 token、单缓冲文本事件仍按本章边界处理。

base_url、served_name、鉴权环境变量名与聊天模板选项集中在 profile。密钥由 MODEL_API_KEY 环境变量提供，不写入档案或提交报告。Qwen3 非思考选项放在 request_options；换模型后重新核对模板、reasoning 与 completion_tokens 语义。

对照练习：相同模型和材料，分别绕过与经过网关采集。若只有经过网关时流被缓冲，优先检查透传与缓冲，再考虑引擎调度。只看 HTTP 200 会遗漏这种体验变化。

## 验收与下一步

交出两种不同分块的原始记录，指出哪些字段应该相同、哪些允许不同。若缺 usage，解释为什么宁可报告未知，也不伪造精确数字。下一章会继续校准另一把尺子：客户端时间。

## 原始资料与适用边界

- [vLLM 0.11.0 基准工具与参数](https://docs.vllm.ai/en/v0.11.0/cli/bench/serve.html)

具体版本、计量与实验范围以本课说明为准；教学组织和评分是本课程的应用设计，不代表外部机构审定或合作。
