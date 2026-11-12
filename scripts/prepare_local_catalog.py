"""Back up the configured local SQLite database, then import reviewed content.
Never changes an external database. Run with cwd=server.
"""
import json
import sqlite3
import sys
from datetime import datetime
from pathlib import Path
from sqlalchemy.engine import make_url

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"server"))
from app.config import settings
from app.database import Base,SessionLocal,engine
from import_coursepack import import_pack
from app.models import Course

if settings.environment!="dev":raise SystemExit("Only the local development database can be imported by this helper.")
url=make_url(settings.database_url)
if url.drivername!="sqlite":raise SystemExit("External DB unchanged; use the documented reviewed import procedure.")
path=Path(url.database).resolve()
if not path.is_relative_to(ROOT):raise SystemExit("Database is outside the project; unchanged.")
if path.is_file():
    target=ROOT/"_internal/backups"/f"academy-before-v2-{datetime.now():%Y%m%d-%H%M%S}.db"
    target.parent.mkdir(parents=True,exist_ok=True)
    with sqlite3.connect(path) as original,sqlite3.connect(target) as backup:original.backup(backup)
    print(f"SQLite backup: {target.relative_to(ROOT)}")
Base.metadata.create_all(engine)
pack=json.loads((ROOT/"server/content/academy.json").read_text(encoding="utf-8"))
with SessionLocal.begin() as db:
    count=import_pack(db,pack)
    guide=db.query(Course).filter_by(slug="ai-infra-fieldguide").one()
    print(f"Imported {count} lesson placements; fieldguide {guide.price_cents} cents; published={guide.published}")
