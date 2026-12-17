# vLLM：Prefix Caching + Chunked Prefill + 限制批大小保尾延迟
python -m vllm.entrypoints.openai.api_server \
  --model Qwen/Qwen2.5-7B-Instruct \
  --quantization awq --dtype float16 \
  --gpu-memory-utilization 0.85 \
  --max-model-len 8192 \
  --max-num-seqs 64 \
  --enable-prefix-caching

# SGLang：RadixAttention 默认开启；--mem-fraction-static 控制 KV 池
python -m sglang.launch_server --model-path Qwen/Qwen2.5-7B-Instruct \
  --quantization awq --context-length 8192 --mem-fraction-static 0.85
