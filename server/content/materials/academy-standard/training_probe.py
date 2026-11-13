"""Optional real PyTorch SGD probe. NPU mode refuses CPU fallback.

Run on the actual target with its compatible PyTorch/torch_npu environment.
This is a small FP32 linear model, not FSDP, RL or a performance benchmark.
"""
import argparse
import json
import os
from pathlib import Path
import time


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--device',choices=['cpu','npu'],default='npu');parser.add_argument('--out',default='live-training.json');args=parser.parse_args()
    import torch
    import torch.distributed as dist
    from torch.nn.parallel import DistributedDataParallel
    rank=int(os.environ.get('RANK','0'));local_rank=int(os.environ.get('LOCAL_RANK','0'));world=int(os.environ.get('WORLD_SIZE','1'))
    if world<1 or 16%world:raise ValueError('This probe requires equal shards: world size must divide 16')
    output=Path(args.out)
    if output.exists():raise ValueError('Use a fresh output path; do not overwrite raw evidence')
    if args.device=='npu':
        import torch_npu
        if not torch.npu.is_available() or local_rank>=torch.npu.device_count():raise RuntimeError('Requested Ascend NPU is unavailable; no CPU fallback')
        torch.npu.set_device(local_rank);device=torch.device('npu',local_rank);backend='hccl'
    else:device=torch.device('cpu');backend='gloo'
    distributed=world>1
    if distributed:dist.init_process_group(backend=backend)
    try:
        torch.manual_seed(42);model=torch.nn.Linear(1,1).to(device)
        if distributed:model=DistributedDataParallel(model,device_ids=[local_rank] if args.device=='npu' else None)
        x=torch.arange(16,dtype=torch.float32).reshape(-1,1)/16;y=2*x+1
        x=x[rank::world].to(device);y=y[rank::world].to(device)
        optimizer=torch.optim.SGD(model.parameters(),lr=.05);losses=[];started=time.perf_counter()
        for _ in range(40):
            optimizer.zero_grad();loss=((model(x)-y)**2).mean();loss.backward();optimizer.step()
            value=loss.detach().clone()
            if distributed:dist.all_reduce(value);value/=world
            losses.append(value.item())
        if args.device=='npu':torch.npu.synchronize()
        if rank==0:
            record={'source':'actual-'+args.device+'-pytorch-training-probe','device':str(device),'world_size':world,'backend':backend if distributed else 'single-process','torch':torch.__version__,'losses':losses,'client_wall_s':time.perf_counter()-started,
                    'scope':'FP32 tiny SGD method probe; no throughput comparison, FSDP, checkpoint or RL acceptance'}
            with output.open('x',encoding='utf-8') as f:json.dump(record,f,indent=2)
            print(json.dumps({'saved':str(output),'device':str(device),'initial_loss':losses[0],'final_loss':losses[-1]}))
    finally:
        if distributed:dist.destroy_process_group()


if __name__=='__main__':main()
