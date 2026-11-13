# 步骤④ 拉高速（墙 3 的延伸：看不见的网络）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p3-step-04"}
```

<!-- commercial-depth:end -->

```course-standard
{"sku":"p3","task":"network"}
```

> 本节目标：用教学传输字节估算下界，说明为何实际时间可能更长。

```mermaid
flowchart LR
 N0["请求与通信"]
 N1["链路"]
 N2["带宽与等待"]
 N3["瓶颈假设"]
 N0 --> N1
 N1 --> N2
 N2 --> N3
 I["输入与环境依据"] -.-> N0
 N3 -.-> E["原始产物与验收"]
```

**机制与边界**：单机互联与跨机网络不同；带宽峰值不等于应用有效带宽。


> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。

> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。

### 3.4 步骤④ 拉高速（墙 3 的延伸：看不见的网络）｜技术点 (5)：RDMA / NCCL

**小王的麻烦**：第三周，训练任务普遍变慢，老板说"加卡"！小王冷静地先查了查——4 张卡之间走的是 PCIe，因为 **A10 根本没有 NVLink**；跨节点通信又疑似降速。他想：加卡？先把路修好再说。

**图解：卡间通信的两条路——绕 CPU 和不绕 CPU**

```text
【CPU 一跳的慢路径】
GPU → 显存 → PCIe → CPU 内存 → 网卡 → 网络 → 对端 CPU → 对端 GPU
        两次拷贝 + 高延迟，通信量大时 CPU 就是瓶颈

【GPUDirect RDMA】
GPU → 显存 → 网卡 → 网络 → 网卡 → 对端 GPU 显存
        跳过 CPU 内存这一跳，少两次拷贝
```

**图解：NCCL 慢 ≠ 网卡坏——定位顺序固定四步**

```text
① 网卡速率     ethtool / ibstat      是不是降到了 1GbE？
② 端口误码     ethtool -S            有没有 CRC 错误在涨？
③ 交换机链路   到核心的链路 / 拥塞     单点 / 单链路限速？
④ NCCL 日志    找 P2P / SHM / NVLink  实际走了哪条路？
   └─ 顺序不能反：跳过前三步直接怪 NCCL，等于没定位
```

**三步推导**：
1. **为什么卡间通信要绕过 CPU**：每经过 CPU 内存一次 = 数据拷贝两次 + 延迟叠加，通信量一大就卡在 CPU 总线上；
2. **为什么 A10 之间没有"高速通道"**：A10 无 NVLink，单机内也走 PCIe（约 16 GB/s 量级，示意）；跨机走 RoCE/IB（约 12 GB/s 量级，示意）——拓扑决定带宽上限，不是调参能解决的；
3. **代入小王场景**：4 卡训练做梯度 AllReduce，通信量随卡数涨；走 PCIe 与走 NVLink 的带宽差 2~3 倍（示意），通信占比越高，"加卡不加性能"的拐点来得越早。

**代码解读：示意诊断命令链**（标注口径：基于讲义 5.2(5) / Lab6 的定位顺序编写；仓库无独立网络脚本，命令为示意）：

```bash
# ① 网卡速率：100000Mb/s 正常；1000Mb/s = 降速了
ethtool <ifname> | grep Speed
# ② 端口误码：CRC 错误在涨 = 链路质量差
ethtool -S <ifname> | grep -i crc
# ③ 交换机链路（维护窗口内查）
# ④ NCCL 日志：训练输出里找关键字
grep -E "P2P|SHM|NVLink" nccl.log | head
```

**真实样例输出**（示意，标注口径：无集群环境，NCCL 日志字段按真实输出格式）：

```text
# nccl.log 片段（示意）
[0] P2P transport: no request ... using SHM       ← 同机走共享内存
[0] NET/IB : connected to 10.0.0.2 port 1         ← 跨机走 IB / RoCE
[0] NCCL INFO NET : Using network AI 100G RDMA     ← 链路本身是好的
```

**调优注意事项**：
- ⚠️ **把 NCCL 慢都归因于网卡，是 Lab6 的头号坑**：先走完"网卡速率 → 端口误码 → 交换机链路 → NCCL 日志"四步，最后才轮到网卡背锅；
- ⚠️ **RoCE 要配无损 / ECN**：走以太网没配 PFC/ECN，一拥塞就丢包，RoCE 直接降速——这不是"卡不行"，是网络配置不行；
- ⚠️ **别忽略驱动与固件版本**：网卡驱动、固件、交换机固件版本不匹配也会掉速，升级前先对版本表；
- ✅ GPUDirect RDMA 是"跳一跳"的功夫：能省 CPU 一跳就省，这通常不是调参，是选型（网卡直连方案）时定下来的。

---

## 动手验证与原始证据

先预测，再运行本课实训包：

```bash
python run_course.py --task network
```

用教学传输字节估算下界，说明为何实际时间可能更长。

应留证据：字节、有效带宽假设、拓扑与待测项。本次工具输出的来源以 JSON 为准；教学估算、规则执行与设备实测分别解释，不把图形变化当成硬件测量。

```answer
不把估算差值全部归因于网络，还需调度、同步与存储证据。

请引用实际输出字段，再补一个反例或能推翻解释的观察。参考推理不替你预填真实环境结果。
```

## 独立迁移与本节交付

昇腾集群补实际HCCL链路与通信时间线。

提交输入、命令、原始结果、一个失败与自己的解释。[回到整门课项目与验收](/learn/p3-platform-system?unit=standard-p3-project)；[查看实训与环境要求](/courses/p3-platform-system/practice)。

<!-- commercial-depth:start -->
## 独立交付实训：网络连得上，为何多卡通信仍可能很慢

TCP 连通、带宽充足和集合通信高效是三种不同主张。先划分路径：发送进程 → 套接字/通信库 → 主机网络栈与网卡 → 交换网络 → 接收端；真实 RDMA 还涉及设备直通、注册内存、队列、拓扑和对应传输栈。不能用一次 ping 或本机 TCP 速率证明 HCCL 的端到端效率。

### 先验证数据完整，再谈性能

本节用真实 socketpair 发送已知字节序列，收端循环读到 EOF，记录实际接收长度与 SHA256。它验证本机字节流处理，不是跨机网络压测，更不是 RDMA 或设备集合通信。一次 recv 不保证拿到整个应用消息，这是将网络程序写成“偶发丢数据”的常见原因。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线发送 8192 字节并验证一致；故障仅发送 4096 字节，接收端应报告不完整；迁移发送 32768 字节并继续验证。运行时墙钟时间受本机负载影响，不设虚构带宽合格线。`rdma_tested=false` 是本实验的重要边界。

### 通信预算的手算

理想情况下，128 MiB 有效数据经过 16 GiB/s 有效单向带宽至少需要 0.0078125 秒；这不含时延、协议、排队、同步、分块和争用。网卡标称 Gbit/s 与报告 GiB/s 要先统一单位；不能以物理链路线速直接替代应用有效带宽。多租户时分别测空载、受控并发和真实负载，保留方向与并发数。

独立任务：给消息加入长度前缀，故意将发送切成小块，验证接收端不会把分包当消息边界。迁移到真实昇腾双机后，分开保存主机 TCP、设备通信微基准与训练/推理任务证据，核对版本、接口、rank、拓扑及业务负载。任何一次低速结果都先提出候选原因和区分实验，不直接调整共享交换机配置。

参考：[Python socket HOWTO](https://docs.python.org/3/howto/sockets.html)，[PyTorch distributed](https://docs.pytorch.org/docs/stable/distributed.html)。
<!-- commercial-depth:end -->
