curl -s http://127.0.0.1:8000/v1/models | python -m json.tool   # 服务活着
curl -s http://127.0.0.1:8000/metrics | grep -E "num_requests|preempt|gpu_cache"  # 队列/抢占/KV
nvidia-smi --query-gpu=memory.used,utilization.gpu --format=csv -l 1              # 显存与 SM
