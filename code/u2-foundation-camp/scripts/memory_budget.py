# memory_budget.py —— 单卡 KV 显存账，预判并发上限
# 用法：python memory_budget.py
LAYERS, KV_HEADS, HEAD_DIM, CONTEXT = 28, 4, 128, 4096
BYTES = 2                                            # FP16
per_token = 2 * LAYERS * KV_HEADS * HEAD_DIM * BYTES # K/V 各一份
concurrency = 32
kv_gib = per_token * concurrency * CONTEXT / (1024**3)
print(f"每 token KV = {per_token/1024:.1f} KiB")
print(f"并发 {concurrency} × 上下文 {CONTEXT} → KV 合计 {kv_gib:.2f} GiB")
print("教训：显存是算出来的。‘感觉够用’在并发上来时就会 OOM")
