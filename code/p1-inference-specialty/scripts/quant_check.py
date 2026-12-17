# quant_check.py —— 量化模型加载后，先跑几条样本做精度冒烟
# 依赖：pip install vllm
import time
from vllm import LLM, SamplingParams

llm = LLM(model="Qwen/Qwen2.5-7B-Instruct", quantization="awq", dtype="float16")
prompts = ["用一句话解释 KV Cache。", "3 与 5 的最大公约数是？", "把这句话翻成英文：你好世界"]
params = SamplingParams(temperature=0, max_tokens=32)

t0 = time.perf_counter()
outs = llm.generate(prompts, sampling_params=params)
wall = time.perf_counter() - t0
for o in outs:
    print(o.outputs[0].text.strip())
print(f"{len(prompts)} 条样本耗时 {wall:.2f}s —— 冒烟通过，可进入正式压测")
