# 演练1 显存 OOM：在 GPU Pod 内快速占满显存，观察引擎/调度行为
kubectl -n tenant-a exec <pod> -- bash -c 'nvidia-smi; python -c \
  "import torch; x=torch.ones(2**30//4, device=\"cuda\"); import time; time.sleep(30)"'

# 演练2 节点 NotReady：封锁并腾空，观察工作负载迁移
kubectl cordon <gpu-node>
kubectl drain <gpu-node> --ignore-daemonsets --delete-emptydir-data
kubectl get nodes ; kubectl get pods -A | grep -i pending

# 演练3 调度死锁：配额占满后再提交，观察 Pending 与 quota 事件
kubectl apply -f tenant-quota.yaml
kubectl get events -n tenant-a --sort-by=.lastTimestamp | tail -20
