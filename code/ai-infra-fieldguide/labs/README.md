# AI Engineering Lab Starter / 2026.11

需要 Python 3.11 或以上。所有本目录示例均仅使用标准库，不调用模型 API，不需要密钥与 GPU。

```bash
python rag_eval.py
python memory_budget.py
python cost_report.py
python rl_pipeline.py
python -m unittest test_labs -v
python qa_service.py --port 8000
```

另一个终端请求 `http://localhost:8000/healthz` 和 `http://localhost:8000/ask?q=GPU&tenant=a`。

`qa_service.py` 是确定性的关键词检索教学原型，引用文档原文，不是 LLM 生成服务。租户查询参数只用于演示权限过滤，生产环境必须使用可信登录身份。`/metrics` 返回 JSON 教学计数器，不是 Prometheus exposition 协议。

`rl_pipeline.py` 是版本、队列、背压的确定性模拟，不是 RL 算法，不证明收敛效果。

模板中的版本、环境、测量与结果均需自己填写。GPU 实验需锁定驱动、框架、模型 revision 和硬件，在对应环境中验证。GPU 性能数据尚未在此起始包中提供。

## 可复现发布

容器示例：`docker build -t academy-qa:lab .`，`docker run --rm -p 8000:8000 academy-qa:lab`。仅在隔离实验机操作。

K8s 示例中的镜像需要先导入本地集群或替换为自己的镜像仓库地址。基础镜像 tag 用于可读性，实际发布请固定已验证的 digest。

## 报告

依次填写环境清单、原始记录、报告与故障手册；区分本人实测、教学示例和方案推演。不要提交真实账号、密钥或客户敏感数据。
