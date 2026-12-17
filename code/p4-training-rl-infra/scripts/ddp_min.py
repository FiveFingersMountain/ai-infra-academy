# ddp_min.py —— 单机多卡 DDP 训练骨架
# 启动：torchrun --nproc_per_node=2 ddp_min.py
import os
import torch
import torch.distributed as dist
from torch.nn.parallel import DistributedDataParallel as DDP

def main():
    dist.init_process_group("nccl")
    rank = dist.get_rank()
    torch.cuda.set_device(rank)
    model = torch.nn.Linear(1024, 1024).cuda()
    ddp = DDP(model, device_ids=[rank])
    opt = torch.optim.AdamW(ddp.parameters(), lr=1e-4)
    for step in range(5):
        x = torch.randn(32, 1024, device="cuda")
        loss = ddp(x).pow(2).mean()
        opt.zero_grad(); loss.backward(); opt.step()
        if rank == 0:
            print(f"step {step} loss {loss.item():.4f}")
    dist.destroy_process_group()

if __name__ == "__main__":
    main()
