"""Async web crawl adapter with polite-fetch guardrails.

Guardrails (per spec):
- allowed_domains whitelist
- max_pages ceiling
- delay_s politeness delay between requests
- user-agent identifying the crawler
Refusing disallowed domains is a hard rule, not a courtesy.
"""

import asyncio
from urllib.parse import urlsplit

import httpx

from app.services.coursegen import SourceAdapter, SourceItem


class CrawlSpec(dict):
    """spec keys: urls[], allowed_domains[], max_pages, delay_s"""


class PoliteWebAdapter(SourceAdapter):
    def __init__(self, client: httpx.AsyncClient | None = None):
        self._client = client or httpx.AsyncClient(
            follow_redirects=True,
            timeout=15.0,
            headers={"User-Agent": "JINBEIAcademyCourseBot/0.1 (+contact: admin)"},
        )

    async def afetch(self, spec: dict) -> list[SourceItem]:
        urls: list[str] = spec.get("urls", [])
        allowed = set(spec.get("allowed_domains", []))
        max_pages = int(spec.get("max_pages", 10))
        delay = float(spec.get("delay_s", 1.0))

        queue = [u for u in urls if self._domain_ok(u, allowed)][:max_pages]
        skipped = len(urls) - len([u for u in urls if self._domain_ok(u, allowed)])

        items: list[SourceItem] = []
        async with self._client as client:
            for url in queue:
                try:
                    resp = await client.get(url)
                    if resp.status_code == 200:
                        items.append(
                            SourceItem(
                                title=_extract_title(resp.text) or url,
                                body=_strip_html(resp.text),
                                url=url,
                            )
                        )
                except httpx.HTTPError:
                    continue  # skip unreachable page, never abort the batch
                await asyncio.sleep(delay)
        if skipped:
            items.append(
                SourceItem(
                    title="[crawler notice]",
                    body=f"{skipped} url(s) skipped: domain not in allowed_domains",
                    tags=["meta"],
                )
            )
        return items

    def fetch(self, spec: dict) -> list[SourceItem]:
        raise RuntimeError("use afetch (async)")

    def _domain_ok(self, url: str, allowed: set[str]) -> bool:
        host = urlsplit(url).hostname or ""
        if not allowed:
            return False  # empty whitelist = allow nothing (safe default)
        return any(host == d or host.endswith("." + d) for d in allowed)


def _strip_html(html: str) -> str:
    """Crude tag stripper; swap in a real parser (bs4) when needed."""

    import re

    text = re.sub(r"<script[\s\S]*?</script>|<style[\s\S]*?</style>", " ", html)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", text).strip()[:20000]


def _extract_title(html: str) -> str:
    import re

    match = re.search(r"<title[^>]*>(.*?)</title>", html, re.IGNORECASE | re.DOTALL)
    return match.group(1).strip()[:200] if match else ""
