python bench.py --url http://127.0.0.1:8000 --model <model> --concurrency 4 --requests 16
curl -s http://127.0.0.1:8000/v1/models | head
kubectl get hpa llm-serve-hpa            # 看当前副本与指标
