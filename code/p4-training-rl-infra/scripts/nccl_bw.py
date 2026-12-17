# nccl_bw.py —— 测 all_reduce 的有效带宽，判断通信是否是瓶颈
# 启动：torchrun --nproc_per_node=2 nccl_bw.py
import time
import torch
import torch.distributed as dist

def main():
    dist.init_process_group("nccl")
    rank = dist.get_rank(); torch.cuda.set_device(rank)
    for mb in (16, 64, 256):
        t = torch.ones(mb * 1024 * 1024 // 4, device="cuda")
        for _ in range(3): dist.all_reduce(t)   # warmup
        torch.cuda.synchronize(); t0 = time.perf_counter()
        for _ in range(10): dist.all_reduce(t)
        torch.cuda.synchronize(); dt = (time.perf_counter() - t0) / 10
        if rank == 0:
            print(f"{mb:4d}MB all_reduce {dt*1000:7.2f}ms  有效带宽≈{mb/1024/dt:6.1f} GB/s")
    dist.destroy_process_group()

if __name__ == "__main__":
    main()
