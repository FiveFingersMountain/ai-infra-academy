"""Package public executable examples and templates, excluding paid lesson bodies."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT=Path(__file__).resolve().parents[1]
source=ROOT/"server/content/materials/common"
target=ROOT/"web/public/labs"
target.mkdir(parents=True,exist_ok=True)
with ZipFile(target/"engineering-starter.zip","w",ZIP_DEFLATED) as archive:
    for path in sorted(source.rglob("*")):
        if path.is_file() and "__pycache__" not in path.parts and path.suffix!=".pyc":
            archive.write(path,path.relative_to(source))
print("Packaged public CPU lab starter and report templates.")
