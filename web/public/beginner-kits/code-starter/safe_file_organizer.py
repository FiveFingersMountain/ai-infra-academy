"""Safe sample: copy files into extension folders; dry-run unless --apply is passed."""
from pathlib import Path
import argparse, shutil

def organize(source: Path, target: Path, apply: bool = False) -> list[str]:
    source, target = source.resolve(), target.resolve()
    if not source.is_dir():
        raise ValueError(f"Source folder does not exist: {source}")
    if source == target or source in target.parents:
        raise ValueError("Target must be outside the source folder")
    actions = []
    for item in sorted(source.iterdir()):
        if not item.is_file():
            continue
        folder = item.suffix.lower().lstrip(".") or "no-extension"
        destination = target / folder / item.name
        actions.append(f"COPY {item} -> {destination}")
        if apply:
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(item, destination)
    return actions

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("target", type=Path)
    parser.add_argument("--apply", action="store_true", help="Actually copy files; default is preview only")
    args = parser.parse_args()
    print("\n".join(organize(args.source, args.target, args.apply)) or "No files found")
    if not args.apply:
        print("Preview only. Re-run with --apply after checking the paths and output.")
