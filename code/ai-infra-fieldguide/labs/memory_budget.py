"""Theoretical KV cache budget; not a measured GPU allocation."""
import argparse


def kv_bytes(layers, kv_heads, head_dim, bytes_per_element, tokens, sequences):
    values = (layers, kv_heads, head_dim, bytes_per_element, tokens, sequences)
    if any(v <= 0 for v in values):
        raise ValueError("All dimensions must be positive")
    return 2 * layers * kv_heads * head_dim * bytes_per_element * tokens * sequences


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    for name, default in [("layers",32),("kv-heads",8),("head-dim",128),("bytes",2),("tokens",4096),("sequences",16)]:
        p.add_argument("--"+name, type=int, default=default)
    a = p.parse_args()
    result = kv_bytes(a.layers,a.kv_heads,a.head_dim,a.bytes,a.tokens,a.sequences)
    print(f"Theoretical KV: {result} bytes = {result / 2**30:.3f} GiB")
    print("Excludes weights, activation buffers, block allocation overhead and runtime reservations.")
