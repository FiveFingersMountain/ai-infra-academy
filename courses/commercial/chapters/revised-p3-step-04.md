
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
