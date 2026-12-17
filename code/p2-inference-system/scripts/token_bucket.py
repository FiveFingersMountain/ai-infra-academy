# token_bucket.py —— 按"预估输出 token 数"扣减额度，而不是按请求数一刀切
import time

class TokenBudget:
    def __init__(self, rate_per_s: float, burst: float):
        self.rate = rate_per_s      # 每秒补充的 token 预算
        self.cap = burst            # 桶容量（允许的突发）
        self.tokens = burst
        self.last = time.monotonic()

    def _refill(self):
        now = time.monotonic()
        self.tokens = min(self.cap, self.tokens + self.rate * (now - self.last))
        self.last = now

    def acquire(self, cost: float, timeout_s: float = 10.0) -> bool:
        """尝试获取 cost 个 token 预算；不足则轮询等待直到超时"""
        deadline = time.monotonic() + timeout_s
        while True:
            self._refill()
            if self.tokens >= cost:
                self.tokens -= cost
                return True
            if time.monotonic() >= deadline:
                return False
            time.sleep(0.01)

if __name__ == "__main__":
    tb = TokenBudget(rate_per_s=1000, burst=2000)   # 每秒 1000 token 预算，突发 2000
    for i in range(5):
        ok = tb.acquire(cost=800, timeout_s=1.0)
        print(f"请求{i}: {'放行' if ok else '拒绝/排队'}，剩余预算≈{tb.tokens:.0f}")
