"""Validate the private coursepack and export metadata + explicitly free lessons.

Paid Markdown never enters web/public or the client bundle. --check verifies
exports without writing. Runs with Python's standard library.
"""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "server/content"


def exports():
    catalog = json.loads((CONTENT / "academy.json").read_text(encoding="utf-8"))
    units = catalog["units"]
    seen = set()
    for c in catalog["courses"]:
        assert c["slug"] not in seen, f"duplicate slug: {c['slug']}"
        seen.add(c["slug"])
        assert c["priceCents"] >= 0 and c["modules"], c["slug"]
        for mod in c["modules"]:
            for uid in mod["units"]:
                assert uid in units, f"missing unit: {uid}"
    previews = {}
    for uid, unit in units.items():
        path = CONTENT / "lessons" / f"{uid}.md"
        assert path.is_file(), str(path)
        body = path.read_text(encoding="utf-8")
        assert len(body) > 600, f"incomplete lesson: {uid}"
        assert body.count('```') % 2 == 0, f"unclosed fence: {uid}"
        if unit["free"]:
            previews[uid] = body
    return {"academy.json": catalog, "previews.json": previews}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    target = ROOT / "web/content"
    for name, value in exports().items():
        expected = json.dumps(value, ensure_ascii=False, indent=2)+"\n"
        path = target / name
        if args.check:
            assert path.is_file() and path.read_text(encoding="utf-8") == expected, f"out of date: {path}"
        else:
            target.mkdir(parents=True, exist_ok=True)
            path.write_text(expected, encoding="utf-8")
    print("Coursepack validated; public exports contain only metadata and free previews.")


if __name__ == "__main__":
    main()
