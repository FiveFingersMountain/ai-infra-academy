## 本章实战：让一条请求在正确的预算内找到可用后端

主模型临时失败，网关尝试备用模型；但重试把总 deadline 用完，另一个租户又超过了 token 额度。本章把路由、准入、尝试次数、超时与质量放在同一条可回查轨迹中。

A 档真实执行规则，后端状态和成本为教学声明，不发送网络调用。它不是生产网关或真实负载测试。B 档需要实际后端地址、权限、健康状态、流式取消与业务质量证据。

图中鉴权/租户策略先于路由，队列与预算约束决定是否准入；失败后的重试/降级是分支，不能返回主链后抹掉前面的失败。备用模型也必须满足业务质量和权限，不能把任何 200 都当降级成功。

### 一条 100ms 请求的两次尝试

主后端声明耗费40ms后失败，备用后端再用40ms且质量合格，总80ms，可以在100ms内结束。若总deadline只有60ms，第二次尝试不能再获得40ms预算，应停止并保留失败。如果第一条是鉴权错误，应该先处理身份，不是把请求发到更多后端碰运气。

```bash
python run_chapter.py --case baseline --out gateway-baseline
python run_chapter.py --case fault --out gateway-fault
python run_chapter.py --case transfer --out gateway-transfer
```

基线包含一次成功降级、一次 deadline 不足和一次未知租户拒绝。故障组把第一条改成 unauthorized，不能继续使用备用后端；迁移组只允许一次尝试，即使后续声明有成功后端，也不能绕过上限。

检查 requests 中的 reason、attempt_count、elapsed_ms 与每次 backend 身份。network_calls_made=false 必须保留在报告中，不能把这些毫秒复制进真实压测结论。

| 机制 | 解决的问题 | 验收反例 |
| --- | --- | --- |
| 限流/额度 | 限制租户或业务消耗 | 超额度仍进入高成本后端 |
| deadline | 约束总用户等待 | 每次重试重新获得完整超时 |
| 熔断 | 限制持续失败的放大 | 恢复探测缺失，后端永久被绕开 |
| 降级 | 在允许边界内保留服务 | 备用模型不满足质量却算成功 |
| 公平队列 | 避免单租户占满资源 | 聚合成功但小租户持续饥饿 |

本章规则没有实现完整生产熔断器，真实部署还应验证 closed/open/half-open 转换、取消传播、观测和恢复。已有网关/引擎的配置要以所选版本为准。

```answer
重试与降级必须消耗同一总预算，鉴权失败不能靠换后端解决。额度拒绝属于全部尝试，应独立报告。反证可能是客户端取消后后端仍在持续生成：网关表面及时结束，却没有释放资源，此时还需检查取消与计费边界。
```

独立任务：增加一个“返回200但质量失败”的后端，再设计一个租户额度反例。提交完整轨迹、拒绝/失败分类和实际网关最小验证表。不要只交一张路由拓扑图。

来源：[Google SRE 级联故障](https://sre.google/sre-book/addressing-cascading-failures/)、[Envoy 超时](https://www.envoyproxy.io/docs/envoy/latest/faq/configuration/timeouts)。
