# 带环境体验链接清单

> 适用于本地预览：Web 生产 build 预览 `http://localhost:3100`，Dev server `http://localhost:3000`（代码改动热更新）。
> API 基址 `http://localhost:8100`。两端口页面完全一致，任选其一即可。

## 站点入口

| 用途 | 链接 |
| --- | --- |
| 课程总览（13 门课目录） | `/courses` |
| 学习地图 | `/curriculum` |
| workspace 工作台（环境入口） | `/workspaces` |
| workspace 使用指南 | `/workspaces/guide` |

## 带环境（沙箱/实训）的课程页

每门课统一提供三条环境入口：

- `/courses/{slug}/practice` — 实训任务、环境与验收
- `/courses/{slug}/lab` — 实验环境
- `/courses/{slug}/code` — 代码包

### 典型样例

| 课程 | practice | lab | code |
| --- | --- | --- | --- |
| RAG 从入门到生产 | `/courses/rag-production/practice` | `/courses/rag-production/lab` | `/courses/rag-production/code` |
| P1 推理优化 | `/courses/p1-inference-specialty/practice` | `/courses/p1-inference-specialty/lab` | `/courses/p1-inference-specialty/code` |
| P3 平台系统 | `/courses/p3-platform-system/practice` | `/courses/p3-platform-system/lab` | `/courses/p3-platform-system/code` |
| P4 训练 RL | `/courses/p4-training-rl-infra/practice` | `/courses/p4-training-rl-infra/lab` | `/courses/p4-training-rl-infra/code` |

### 全部 13 个课程 slug

```
rag-production
u1-job-map
u2-foundation-camp
u3-employment-camp
u4-advanced-track
g1-major-map
g2-prep-camp
p1-inference-specialty
p2-inference-system
p3-platform-system
p4-training-rl-infra
b1-enterprise
ai-infra-fieldguide
```

把 `{slug}` 代入上面的格式即可打开任意课程的 practice / lab / code 页面。

## 免费样课（无需登录）

| 课程 | 样课 |
| --- | --- |
| u1 方向地图 | `/preview/u1-job-map/direction-map` |
| RAG 章节样课 | `/preview/rag-production/rag-01` |
| P1 GPU 资源样课 | `/preview/p1-inference-specialty/gpu-resource` |
| P4 训练显存样课 | `/preview/p4-training-rl-infra/training-memory` |

## 备注

- `b1-enterprise` 是定制服务入口，价格显示为定制报价；`u1-job-map` 为免费课。
- `agent-rag-101` 旧演示课已下线（published=0），不再出现在公开列表。
- 页面完整 URL 为 `http://localhost:3100` + 上表路径。
