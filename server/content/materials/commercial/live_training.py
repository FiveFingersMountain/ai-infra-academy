"""Actual optional framework probes. CPU results never imply NPU acceptance."""
import argparse,hashlib,json,os,platform,random,sys,tempfile
from datetime import timedelta
from pathlib import Path

def tensor_digest(state):
    import torch
    data=b''.join(k.encode()+bytes(v.detach().cpu().contiguous().reshape(-1).view(torch.uint8).tolist()) for k,v in sorted(state.items()))
    return hashlib.sha256(data).hexdigest()

def checkpoint_probe(device):
    import torch
    torch.set_num_threads(1);torch.manual_seed(42);random.seed(42)
    if device=='npu':
        import torch_npu  # noqa: F401 -- explicit plugin registration; no CPU fallback
        if not torch.npu.is_available():raise RuntimeError('NPU requested but unavailable')
        torch.npu.manual_seed_all(42)
    elif device!='cpu':raise ValueError('Only explicitly selected cpu or npu supported')
    def make():
        model=torch.nn.Sequential(torch.nn.Linear(3,8),torch.nn.ReLU(),torch.nn.Dropout(.2),torch.nn.Linear(8,1)).to(device)
        return model,torch.optim.SGD(model.parameters(),lr=.01,momentum=.9)
    data=torch.tensor([[0.,1.,2.],[1.,0.,2.],[2.,1.,0.],[1.,2.,1.]],device=device);target=data.sum(1,keepdim=True)
    def rng():return {'cpu':torch.get_rng_state(),'npu':torch.npu.get_rng_state_all() if device=='npu' else []}
    def restore(value):
        torch.set_rng_state(value['cpu'])
        if device=='npu':torch.npu.set_rng_state_all(value['npu'])
    def advance(model,opt,begin,end):
        losses=[]
        for step in range(begin,end):
            opt.zero_grad(set_to_none=True);index=step%len(data);loss=torch.nn.functional.mse_loss(model(data[index:index+1]),target[index:index+1])
            if not torch.isfinite(loss):raise RuntimeError('Nonfinite loss')
            loss.backward();opt.step();losses.append(float(loss.detach().cpu()))
        return losses
    model,opt=make();advance(model,opt,0,8)
    mid={'model':model.state_dict(),'optimizer':opt.state_dict(),'rng':rng(),'step':8,'data_sha':tensor_digest({'input':data,'target':target}),'device':device,'framework':str(torch.__version__)}
    with tempfile.TemporaryDirectory(prefix='academy-framework-checkpoint-') as root:
        path=Path(root)/'checkpoint.pt';torch.save(mid,path);checkpoint_sha=hashlib.sha256(path.read_bytes()).hexdigest()
        continuous_losses=advance(model,opt,8,16);expected={k:v.detach().clone() for k,v in model.state_dict().items()};expected_rng=rng()
        restored=torch.load(path,map_location=device,weights_only=True)
        if restored['data_sha']!=tensor_digest({'input':data,'target':target}):raise RuntimeError('Data identity mismatch')
        resumed,resumed_opt=make();resumed.load_state_dict(restored['model']);resumed_opt.load_state_dict(restored['optimizer']);restore(restored['rng'])
        resumed_losses=advance(resumed,resumed_opt,restored['step'],16);actual=resumed.state_dict();maximum=max(float((expected[k]-actual[k]).abs().max().cpu()) for k in expected)
        final_rng=rng();rng_equal=torch.equal(expected_rng['cpu'],final_rng['cpu']) and len(expected_rng['npu'])==len(final_rng['npu']) and all(torch.equal(a,b) for a,b in zip(expected_rng['npu'],final_rng['npu']))
        broken,broken_opt=make();broken.load_state_dict(restored['model']);restore(restored['rng']);advance(broken,broken_opt,8,16)
        broken_error=max(float((expected[k]-broken.state_dict()[k]).abs().max().cpu()) for k in expected)
    return {'source':'actual-PyTorch-training-file-checkpoint-and-resume','device':device,'framework':torch.__version__,'steps':16,'maximum_parameter_error':maximum,'resumed_losses_equal':continuous_losses==resumed_losses,'rng_equal':rng_equal,'checkpoint_sha256':checkpoint_sha,'continuous_state_sha256':tensor_digest(expected),'resumed_state_sha256':tensor_digest(actual),'missing_optimizer_state_error':broken_error,'passed':maximum==0 and rng_equal and continuous_losses==resumed_losses and broken_error>0,'real_npu_executed':device=='npu','scope':'Tiny single-process SGD/dropout probe; not distributed FSDP or large-model performance acceptance'}

def ddp_worker(rank,world,initialization,folder):
    import torch
    import torch.distributed as dist
    from torch.nn.parallel import DistributedDataParallel
    torch.set_num_threads(1)
    dist.init_process_group('gloo',rank=rank,world_size=world,init_method=initialization,timeout=timedelta(seconds=30))
    try:
        x=torch.tensor([[1.],[2.],[3.]]);y=torch.tensor([[2.],[4.],[6.]])
        initial=torch.nn.Linear(1,1,bias=False);initial.weight.data.fill_(.5)
        model=DistributedDataParallel(initial);indices=[0] if rank==0 else [1,2];local_x=x[indices];local_y=y[indices]
        opt=torch.optim.SGD(model.parameters(),lr=.01);opt.zero_grad();loss=torch.nn.functional.mse_loss(model(local_x),local_y)
        # DDP averages gradients over ranks. Correct unequal sample-count weighting.
        (loss*world*len(indices)/len(x)).backward();opt.step()
        reference=torch.nn.Linear(1,1,bias=False);reference.weight.data.fill_(.5);reference_opt=torch.optim.SGD(reference.parameters(),lr=.01)
        reference_opt.zero_grad();torch.nn.functional.mse_loss(reference(x),y).backward();reference_opt.step()
        error=float((model.module.weight-reference.weight).abs().max())
        plain=torch.tensor([1. if rank==0 else 4.]);dist.all_reduce(plain);plain/=world
        weighted=torch.tensor([1. if rank==0 else 8.]);dist.all_reduce(weighted);weighted/=3
        result={'rank':rank,'local_samples':len(indices),'ddp_weight':float(model.module.weight.detach().flatten()[0]),'full_batch_reference_weight':float(reference.weight.detach().flatten()[0]),'maximum_parameter_error':error,'unweighted_rank_mean':float(plain[0]),'sample_weighted_mean':float(weighted[0]),'passed':error<1e-6 and float(plain[0])==2.5 and float(weighted[0])==3.}
        (Path(folder)/f'rank-{rank}.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    finally:dist.destroy_process_group()

def ddp_probe():
    import torch
    import torch.multiprocessing as mp
    if not torch.distributed.is_available() or not torch.distributed.is_gloo_available():raise RuntimeError('This CPU probe requires the Gloo backend')
    with tempfile.TemporaryDirectory(prefix='academy-ddp-') as root:
        initialization=(Path(root)/'rendezvous').resolve().as_uri();mp.spawn(ddp_worker,args=(2,initialization,root),nprocs=2,join=True)
        ranks=[json.loads((Path(root)/f'rank-{rank}.json').read_text()) for rank in range(2)]
    return {'source':'actual-two-process-PyTorch-DDP-and-Gloo-collectives','framework':torch.__version__,'device':'cpu','ranks':ranks,'passed':all(r['passed'] for r in ranks),'real_npu_executed':False,'hccl_executed':False,'scope':'Single-host CPU functional probe; no inter-node or NPU performance claim'}

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--probe',choices=['checkpoint','ddp'],default='checkpoint');parser.add_argument('--device',choices=['cpu','npu'],default='cpu');parser.add_argument('--out',required=True);args=parser.parse_args()
    output=Path(args.out);output.mkdir(parents=True,exist_ok=False)
    if args.probe=='ddp' and args.device!='cpu':raise ValueError('DDP probe is explicitly CPU/Gloo only. HCCL requires a separately validated environment profile.')
    try:result=checkpoint_probe(args.device) if args.probe=='checkpoint' else ddp_probe()
    except Exception as exc:
        import traceback
        (output/'failure.json').write_text(json.dumps({'status':'failed','probe':args.probe,'device':args.device,'error':type(exc).__name__,'message':str(exc),'traceback':traceback.format_exc(),'python':sys.version,'platform':platform.platform(),'real_npu_executed':False},indent=2),encoding='utf-8')
        raise
    result.update(python=sys.version,platform=platform.platform())
    (output/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps(result));return 0 if result['passed'] else 1
if __name__=='__main__':raise SystemExit(main())
