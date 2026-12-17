"""Window-based measured cost. Output already includes idle time; do not double-discount."""
import argparse
import math


def cost_per_million(window_cost, measured_tokens, qualified_fraction=1.0):
    if not all(math.isfinite(x) for x in (window_cost, measured_tokens, qualified_fraction)):
        raise ValueError("Inputs must be finite")
    if window_cost < 0 or measured_tokens <= 0 or not 0 < qualified_fraction <= 1:
        raise ValueError("Cost >= 0, tokens > 0, and 0 < qualified fraction <= 1 required")
    return window_cost / (measured_tokens * qualified_fraction) * 1_000_000


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--window-cost", type=float, default=12)
    p.add_argument("--measured-output-tokens", type=int, default=2400000)
    p.add_argument("--qualified-fraction", type=float, default=.7)
    a = p.parse_args()
    raw=cost_per_million(a.window_cost,a.measured_output_tokens)
    qualified=cost_per_million(a.window_cost,a.measured_output_tokens,a.qualified_fraction)
    print(f"Raw output cost / million: {raw:.4f}")
    print(f"Qualified output cost / million: {qualified:.4f}")
    print("Use matching cost/output windows. Add retrieval, input and other costs separately.")
