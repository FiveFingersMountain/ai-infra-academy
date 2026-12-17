# A 方向：上线前自检
curl -s http://127.0.0.1:8000/v1/models | python -m json.tool
curl -s http://127.0.0.1:8000/metrics | grep -E "num_requests_waiting|gpu_cache_usage_perc"

# C 方向：租户与配额自检
kubectl get resourcequota -n team-a
kubectl describe limitrange -n team-a
curl -s http://127.0.0.1:9400/metrics | grep -E "dcgm_gpu_utilization|dcgm_fb_used"
