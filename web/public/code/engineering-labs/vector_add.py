"""Validate a masked Triton vector addition kernel before timing it."""

import torch
import triton
import triton.language as tl
from triton.testing import do_bench


@triton.jit
def vector_add(left, right, out, count: tl.constexpr, block: tl.constexpr):
    offsets = tl.program_id(0) * block + tl.arange(0, block)
    valid = offsets < count
    left_values = tl.load(left + offsets, mask=valid, other=0)
    right_values = tl.load(right + offsets, mask=valid, other=0)
    tl.store(out + offsets, left_values + right_values, mask=valid)


def launch(left, right, out, block):
    count = left.numel()
    vector_add[(triton.cdiv(count, block),)](left, right, out, count, block)


def main():
    if not torch.cuda.is_available():
        raise SystemExit("需要可供 PyTorch 和 Triton 使用的 CUDA GPU")
    torch.manual_seed(2026)
    print(torch.cuda.get_device_name(), torch.__version__, triton.__version__)
    for count in (1, 257, 4097, 65536, 1_048_576):
        left = torch.randn(count, device="cuda", dtype=torch.float32)
        right = torch.randn_like(left)
        out = torch.empty_like(left)
        for block in (128, 256, 512):
            launch(left, right, out, block)
            torch.testing.assert_close(out, left + right)
            milliseconds = do_bench(lambda: launch(left, right, out, block), return_mode="median")
            print(f"elements={count} block={block} median_ms={milliseconds:.6f}")


if __name__ == "__main__":
    main()
