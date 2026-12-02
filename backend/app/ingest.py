import asyncio
import json
import logging

from sqlalchemy import func
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .config import settings
from .db import SessionLocal
from .models import Alert
from .nws import fetch_active_alerts

log = logging.getLogger(__name__)


# inserts or updates alerts into our database table
def upsert_alerts(session: Session, rows: list[dict]) -> int:
    """Insert new alerts and update ones we've already seen. Returns row count."""
    for row in rows:
        geometry = row.pop("geometry", None)
        values = {
            **row,
            "geom": (
                func.ST_SetSRID(func.ST_GeomFromGeoJSON(json.dumps(geometry)), 4326)
                if geometry
                else None
            ),
        }
        stmt = insert(Alert).values(**values)
        update_cols = {k: v for k, v in values.items() if k != "id"}
        session.execute(stmt.on_conflict_do_update(index_elements=["id"], set_=update_cols))
    session.commit()
    return len(rows)

# opens database session and connects fetching with saving
def ingest_once() -> int:
    rows = fetch_active_alerts()
    with SessionLocal() as session:
        return upsert_alerts(session, rows)

# continous loop that checks for NWS updates
async def poll_forever() -> None:
    """Background loop: poll NWS, upsert, sleep. Errors are logged, never fatal."""
    while True:
        try:
            count = await asyncio.to_thread(ingest_once)
            log.info("Ingested %d alerts", count)
        except Exception:
            log.exception("Ingestion failed; will retry")
        await asyncio.sleep(settings.poll_interval_seconds)
