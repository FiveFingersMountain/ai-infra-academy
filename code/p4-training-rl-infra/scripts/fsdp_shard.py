# fsdp_shard.py —— FSDP 包装 + 混合精度（片段，接入训练循环即可）
import torch
from torch.distributed.fsdp import FullyShardedDataParallel as FSDP
from torch.distributed.fsdp import MixedPrecision, ShardingStrategy

mp = MixedPrecision(param_dtype=torch.bfloat16, reduce_dtype=torch.bfloat16, buffer_dtype=torch.bfloat16)
model = FSDP(
    model,
    sharding_strategy=ShardingStrategy.FULL_SHARD,  # ZeRO-3 等价
    mixed_precision=mp,
    device_id=torch.cuda.current_device(),
)
# 注意：FSDP 需要在 init_process_group 之后、且每个 rank 都构造模型再包装
