"""Batch-push local material files into the admin content library.

Materials are markdown files with a small YAML-ish header:

    ---
    title: Agent 记忆机制详解
    platform: wechat
    course: agent-rag-101        # optional course slug
    ---

    正文……

Usage (from repo root, venv active):
    python pipeline/push_materials.py ./materials --server http://localhost:8000

Authentication: admin token from ADMIN_TOKEN env, or --token flag.
Only draft/scheduled items are created; publishing happens in the admin UI
or via POST /admin/content/publish-due?confirm=true.
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

import httpx

VALID_PLATFORMS = {"wechat", "douyin", "xhs", "bili"}


def parse_material(path: Path) -> dict | None:
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---"):
        print(f"  skip {path.name}: missing '---' header", file=sys.stderr)
        return None
    header, _, body = text[3:].partition("---")
    fields: dict[str, str] = {}
    for line in header.strip().splitlines():
        key, _, value = line.partition(":")
        if key.strip() and value.strip():
            fields[key.strip()] = value.strip()
    title, platform = fields.get("title"), fields.get("platform", "wechat").lower()
    if not title or platform not in VALID_PLATFORMS:
        print(f"  skip {path.name}: need title + platform in {VALID_PLATFORMS}", file=sys.stderr)
        return None
    return {"title": title, "platform": platform, "body": body.strip(),
            "course_slug": fields.get("course", "")}


def push(directory: Path, server: str, token: str) -> tuple[int, int]:
    headers = {"Authorization": f"Bearer {token}"}
    slugs: dict[str, int] = {}
    created = skipped = 0
    with httpx.Client(timeout=15.0) as http:
        courses = http.get(f"{server}/courses", headers=headers).json()
        slugs = {c["slug"]: c["id"] for c in courses} if isinstance(courses, list) else {}
        for path in sorted(directory.glob("*.md")):
            material = parse_material(path)
            if material is None:
                skipped += 1
                continue
            course_id = slugs.get(material["course_slug"]) if material["course_slug"] else None
            if material["course_slug"] and course_id is None:
                print(f"  warn {path.name}: course '{material['course_slug']}' not found, no link")
            resp = http.post(
                f"{server}/admin/content/items",
                headers=headers,
                json={
                    "title": material["title"],
                    "platform": material["platform"],
                    "body": material["body"],
                    "course_id": course_id,
                },
            )
            if resp.status_code == 200:
                created += 1
                print(f"  pushed {path.name} -> item #{resp.json()['id']}")
            else:
                skipped += 1
                print(f"  failed {path.name}: {resp.status_code} {resp.text[:120]}", file=sys.stderr)
    return created, skipped


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="directory of .md materials")
    parser.add_argument("--server", default=os.getenv("SERVER_URL", "http://localhost:8000"))
    parser.add_argument("--token", default=os.getenv("ADMIN_TOKEN", ""))
    args = parser.parse_args()
    if not args.token:
        sys.exit("set ADMIN_TOKEN env or pass --token (admin JWT from /admin/login)")
    if not args.directory.is_dir():
        sys.exit(f"not a directory: {args.directory}")
    created, skipped = push(args.directory, args.server.rstrip("/"), args.token)
    print(f"done: {created} created, {skipped} skipped")


if __name__ == "__main__":
    main()
