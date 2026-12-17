nvidia-smi    # 驱动、卡型、显存
python -c "import vllm, sglang; print(vllm.__version__, sglang.__version__)"
curl -s http://127.0.0.1:8000/v1/models | python -m json.tool   # 服务活着
python bench.py --url http://127.0.0.1:8000 --model Qwen/Qwen2.5-7B-Instruct \
  --concurrency 8 --requests 64                                  # 冒烟压测（骨架见 6.3）
