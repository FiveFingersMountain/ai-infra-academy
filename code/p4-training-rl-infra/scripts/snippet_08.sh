# 1) 环境与拓扑
nvidia-smi
nvidia-smi topo -m
python -c "import torch; print(torch.__version__, torch.cuda.device_count())"

# 2) NCCL 自测（多卡）
torchrun --nproc_per_node=2 nccl_bw.py

# 3) 显存与吞吐
nvidia-smi --query-gpu=memory.used,utilization.gpu --format=csv -l 1

# 4) profiler（PyTorch）
python -m torch.utils.bottleneck train.py
