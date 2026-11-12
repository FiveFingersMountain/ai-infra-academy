"""Verify the paid archive byte-for-byte without extracting it to a public path."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile
ROOT=Path(__file__).resolve().parents[1]
manifest=json.loads((ROOT/"server/content/fieldguide.json").read_text(encoding="utf-8"))
archive_path=ROOT/"server/storage/products/ai-infra-fieldguide.zip"
assert archive_path.stat().st_size==manifest["archiveBytes"]
with ZipFile(archive_path) as archive:
    for item in manifest["files"]:
        with archive.open(item["name"]) as stream:
            assert hashlib.file_digest(stream,"sha256").hexdigest()==item["sha256"],item["name"]
assert not list((ROOT/"web/public").rglob("*.pdf")),"Full PDFs must remain private"
assert not (ROOT/"web/public/ai-infra-fieldguide.zip").exists()
print("All three original PDFs match SHA-256; archive size matches; full PDFs remain private.")
