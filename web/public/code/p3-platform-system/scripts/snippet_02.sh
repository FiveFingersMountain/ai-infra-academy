# 节点 GPU 容量与可分配量（两列不一致 = 有 Pod 在占卡或插件异常）
kubectl get node -o json | jq '.items[] | {name: .metadata.name,
  cap: .status.capacity["nvidia.com/gpu"], alloc: .status.allocatable["nvidia.com/gpu"]}'
# 查看 Device Plugin Pod 与日志
kubectl -n gpu-operator get pods
kubectl -n gpu-operator logs -l app=nvidia-device-plugin-daemonset --tail=20
