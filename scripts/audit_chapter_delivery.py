"""Reconcile delivery evidence without treating automation as editorial approval."""
import argparse
from collections import Counter
from datetime import date
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
AUTHOR = ROOT / "courses/commercial"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--update-ledger", action="store_true")
    args = parser.parse_args()
    manifest = read(AUTHOR / "manifest.json")
    catalog = {r["uid"]: r for r in read(ROOT / "web/content/chapter-delivery.json")["chapters"]}
    labs = {r["uid"]: r for r in read(AUTHOR / "lab-verification.json")["chapters"]}
    private = {r["uid"]: r for r in read(AUTHOR / "private-kit-index.json")["chapters"]}
    browser = {r["uid"]: r for r in read(ROOT / "_internal/qa/commercial/browser-results.json")["chapters"]}
    reviews = read(AUTHOR / "image-reviews.json")["chapters"]
    pack = read(ROOT / "server/content/academy.json")
    public = read(ROOT / "web/content/previews.json")
    assert set(public) == {uid for uid, u in pack["units"].items() if u["free"]}
    expected = {r["uid"] for r in manifest["chapters"] if r["role"] != "accepted-sample"}
    assert set(catalog) == set(labs) == set(private) == set(browser) == expected
    results = []
    for row in manifest["chapters"]:
        uid = row["uid"]
        if uid not in expected:
            continue
        item, lab, artifact, observed = catalog[uid], labs[uid], private[uid], browser[uid]
        source = ROOT / "server/content/lessons" / (uid + ".md")
        author = AUTHOR / "chapters" / (uid + ".md")
        fixture = AUTHOR / "labs" / (uid + ".json")
        starter = ROOT / "web/public" / item["kit"].lstrip("/")
        full = ROOT / "server/storage/products/chapters" / (uid + "-full.zip")
        image = ROOT / "web/public" / item["image"].lstrip("/")
        assert lab["status"] == "verified-extracted" and lab["checks_passed"] is True, uid
        assert lab["author_sha256"] == sha(author) and lab["fixture_sha256"] == sha(fixture), uid
        assert artifact["source_sha256"] == observed["source_sha256"] == sha(source), uid
        assert artifact["starter_sha256"] == observed["starter_sha256"] == lab["kit_sha256"] == sha(starter), uid
        assert artifact["zip_sha256"] == observed["full_sha256"] == sha(full), uid
        assert observed["image"] == artifact["image"] == item["image"], uid
        assert item["starterVerified"] and item["fullKit"], uid
        with ZipFile(starter) as archive:
            assert not {"lesson.md", "lesson.html", "delivery.json"} & set(archive.namelist()), uid
        assert not (ROOT / "web/public/labs/chapters" / (uid + "-full.zip")).exists(), uid
        review = reviews.get(uid, {})
        reviewed = review.get("status") == "reviewed-current-version" and review.get("sha256") == sha(image)
        result = {"uid": uid, "role": row["role"], "source_sha256": sha(source), "starter_sha256": lab["kit_sha256"], "private_zip_sha256": artifact["zip_sha256"], "image": item["image"], "image_sha256": sha(image), "image_review": "ai-reviewed-current-version" if reviewed else "pending-technical-visual-review", "cases": lab["cases"], "browser": "verified-current-content-and-download", "offline": "verified-archive", "hardware": "not-executed", "external_expert": "pending", "learner_pilot": "pending"}
        results.append(result)
        if args.update_ledger:
            row.update(content_status="authored-and-synchronized", lab_status="verified-extracted", browser_status="verified-current-content-and-download", figure=item["image"], figure_status=result["image_review"], editorial_status="pending-external-expert", private_kit_status="verified-archive", evidence_source_sha256=result["source_sha256"])
    summary = {"schema": "academy.chapter-delivery-evidence.v1", "checked_on": date.today().isoformat(), "scope": "Local methods, file integrity, UI and downloads; not commercial, expert, learner or NPU certification.", "chapters": results, "totals": {"frozen_sample": len(manifest["chapters"]) - len(results), "independent_chapters": len(results), "executed_cases": sum(r["cases"] for r in results), "figure_review": dict(Counter(r["image_review"] for r in results))}, "commercial_acceptance": "pending-remaining-figure-reviews-external-expert-and-field-evidence"}
    if args.update_ledger:
        (AUTHOR / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        (AUTHOR / "delivery-validation.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary["totals"], ensure_ascii=False))


if __name__ == "__main__":
    main()
