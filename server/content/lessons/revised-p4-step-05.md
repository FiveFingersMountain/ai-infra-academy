# 步骤⑤ 排 hang：NCCL 排障（墙 5：hang 排不出）

```course-standard
{"sku":"p4","task":"hang"}
```

> 本节目标：审查构造rank日志，定位最早异常与不一致的操作序列。

```mermaid
flowchart LR
 N0["rank状态"]
 N1["最后进度"]
 N2["集体操作顺序"]
 N3["根因假设"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：某rank报通信超时可能是另一rank早先失败，不应只调整超时时间。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.5 步骤⑤ 排 hang：NCCL 排障（墙 5：hang 排不出）｜技术点 (5)

**小王的麻烦**：训练跑到 step 1200 突然不动了，20 分钟日志没动静，`nvidia-smi` 却显示 GPU 利用率 100%。同事说"重启节点吧"。小王重启了，4 小时后**同一个 hang 再次出现**——而上次的日志、网卡状态、拓扑快照全没了。

**图解：hang 的四种常见来源，证据各在哪**

```text
① 某个 rank 掉队 / 报错退出  → 各 rank 日志最后一行：step 号对不上
② 网卡降速 / 误码            → ibstat / ethtool / dmesg
③ 交换机丢包 / 拥塞          → 同机架其他任务是否一起慢
④ 拓扑不一致（P2P 被禁）     → nvidia-smi topo -m，看是否绕道 SYS

GPU 利用率 100% ≠ 在算：集合通信是"全体到齐才走"，
一个 rank 没到，其他 rank 在 all-reduce 里自旋等待 → 白占 GPU 不吐日志
```

**图解：hang 的排障顺序（先存证据，再复现）**

```text
① 保存现场（先别重启）：
   nvidia-smi / dmesg / NCCL 日志 / topo -m 快照
② 对齐进度：每个 rank 最后完成的 step 是多少，谁掉队
③ 量链路：nccl_bw.py 测有效带宽，和"应有带宽"对比
④ 复现：换节点 / 换端口 / 关 P2P，一次只改一个变量
```

**三步推导**：
1. **为什么是 hang 而不是报错**：集合通信是 barrier 语义，一个 rank 没到，其余所有 rank 在同步点死等；GPU 利用率 100% 是自旋等待的假象，不是算力在跑；
2. **为什么先看拓扑与带宽**：PCIe / NVLink / IB 的带宽差 10~50 倍，P2P 被禁时 even 通信会绕道 host 内存，带宽直接掉一个数量级——`nvidia-smi topo -m` 一眼看出路径；
3. **为什么不能先重启**：hang 的证据（dmesg、NCCL 日志、网卡错误计数）都在节点内存里，重启 = 销毁现场；先保存再复现，才能"修一次不再犯"。

**代入小王场景**：

```text
7B 的 DP 梯度 AllReduce = 14GB：
NVLink（A100 级）有效带宽 ~455 GB/s → 14GB ÷ 455 ≈ 31ms
PCIe（A10 级）有效带宽 ~15.6 GB/s → 14GB ÷ 15.6 ≈ 0.9s
同一份代码换拓扑，通信差 30 倍 → 扩展效率从 90% 掉到 60% 是常态
P2P 被禁用时再翻倍 → 这就是"换个节点就慢一半"的常见真相
```

**代码解读：`snippet_08.sh` 与 `nccl_bw.py` 逐段拆**（排障前先留"正常"基线）

```bash
# snippet_08.sh —— 四段自检，排障前跑一遍，把"正常"留成基线
# 1) 环境与拓扑
nvidia-smi
nvidia-smi topo -m          # 看 GPU 间是 NVLink 还是 PCIe/P2P 是否直连
python -c "import torch; print(torch.__version__, torch.cuda.device_count())"

# 2) NCCL 自测（多卡）
torchrun --nproc_per_node=2 nccl_bw.py   # 量 all_reduce 有效带宽

# 3) 显存与吞吐
nvidia-smi --query-gpu=memory.used,utilization.gpu --format=csv -l 1

# 4) profiler（PyTorch）
python -m torch.utils.bottleneck train.py
```

```python
# nccl_bw.py —— 有效带宽 = 数据量 ÷ 实际耗时，三档消息大小暴露"延迟 vs 带宽"
for mb in (16, 64, 256):
    t = torch.ones(mb * 1024 * 1024 // 4, device="cuda")
    for _ in range(3): dist.all_reduce(t)      # ① warmup 3 次：排除首次建链/显存分配
    torch.cuda.synchronize(); t0 = time.perf_counter()
    for _ in range(10): dist.all_reduce(t)     # ② 计时 10 次取平均
    torch.cuda.synchronize(); dt = (time.perf_counter() - t0) / 10
    if rank == 0:
        print(f"{mb:4d}MB all_reduce {dt*1000:7.2f}ms  有效带宽≈{mb/1024/dt:6.1f} GB/s")
# ③ 输出判断：和"应有带宽"比，差一个数量级 → 链路/拓扑问题，不是代码问题
```

**真实样例输出**（示意，标注口径：需 2 张 GPU，本机无 GPU 未实跑；数值为 2×A10 PCIe 与 2×A100 NVLink 的量级参考）：

```bash
$ torchrun --nproc_per_node=2 nccl_bw.py        # 2×A10（PCIe）
  16MB all_reduce   1.05ms  有效带宽≈14.9 GB/s
  64MB all_reduce   4.19ms  有效带宽≈14.9 GB/s
 256MB all_reduce  16.46ms  有效带宽≈15.2 GB/s

$ torchrun --nproc_per_node=2 nccl_bw.py        # 2×A100（NVLink）
  16MB all_reduce   0.31ms  有效带宽≈51.5 GB/s
  64MB all_reduce   0.38ms  有效带宽≈164.5 GB/s
 256MB all_reduce   0.57ms  有效带宽≈438.6 GB/s
```

**调优注意事项（实战踩坑）**：

- ⚠️ **不要一 hang 就重启节点**：重启抹掉 dmesg、NCCL 日志、网卡错误计数——证据没了，4 小时后同一个坑再犯（小王的第 10 天就是这样）；
- ⚠️ **GPU 利用率 100% 不代表在算**：集合通信自旋等待也会占满 GPU；判断依据是"各 rank 日志 step 号是否一致"；
- ⚠️ **`NCCL_DEBUG=INFO` 有性能开销**：排查时用，别常年全开；必要时 `NCCL_DEBUG_SUBSYS=ALL` 看更细；
- ⚠️ **超时参数 `NCCL_TIMEOUT` 别乱设**：太短误杀长同步、太长干等；按"最差链路的量级"设，而不是拍脑袋；
- ✅ **每个 rank 的日志都带 step 号**（参考 3.2 的 `ddp_min.py`：只在 rank 0 打印的写法排障时不够用）；hang 后先存现场再复现。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task hang
```

审查构造rank日志，定位最早异常与不一致的操作序列。

应留证据：rank、操作序号、首个异常、时钟边界。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
无卡案例只训练证据阅读；NCCL针对CUDA，昇腾应核对HCCL路径。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

真实多卡保留全rank日志和最小复现。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p4-training-rl-infra?unit=standard-p4-project)；[查看实训与环境要求](/courses/p4-training-rl-infra/practice)。
