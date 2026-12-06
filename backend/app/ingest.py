import asyncio
import json
import logging

from sqlalchemy import func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from collections.abc import Awaitable, Callable

from .config import settings
from .db import SessionLocal
from .models import Alert, Zone
from .nws import county_codes,  fetch_active_alerts, fetch_counties

log = logging.getLogger(__name__)


def geom_from_geojson(geometry: dict | None):
    """A SQL expression that turns a GeoJSON dict into a PostGIS shape (or None)."""
    if not geometry:
        return None
    return func.ST_SetSRID(func.ST_GeomFromGeoJSON(json.dumps(geometry)), 4326)


# inserts or updates alerts into our database table
def upsert_alerts(session: Session, rows: list[dict]) -> int:
    """Insert new alerts and update ones we've already seen. Returns row count."""
    for row in rows:
        geometry = row.pop("geometry", None)
        row.pop("ugc", None)
        values = {**row, "geom": geom_from_geojson(geometry), "active": True}
        stmt = insert(Alert).values(**values)
        update_cols = {k: v for k, v in values.items() if k != "id"}
        session.execute(stmt.on_conflict_do_update(index_elements=["id"], set_=update_cols))
    session.commit()
    return len(rows)


def deactivate_missing(session: Session, current_ids: list[str]) -> int:
    """Mark alerts the NWS no longer lists (replaced, cancelled, ended) as inactive."""
    result = session.execute(
        update(Alert)
        .where(Alert.active.is_(True))
        .where(Alert.id.notin_(current_ids))
        .values(active=False)
    )
    session.commit()
    return result.rowcount


# add counties to zone table, skip if already added
def save_counties(session: Session, counties: list[dict]) -> None:
    """Cache county shapes in the zones table (skip ones we already have)."""
    for county in counties:
        stmt = (
            insert(Zone)
            .values(
                id=county["id"],
                name=county["name"],
                state=county["state"],
                geom=geom_from_geojson(county["geometry"]),
            )
            .on_conflict_do_nothing(index_elements=["id"])
        )
        session.execute(stmt)
    session.commit()


# create county based shapes for polygon-less alerts
def fill_missing_shapes(session: Session, rows: list[dict]) -> None:
    """Give polygon-less alerts (watches) a shape built from their counties."""
    todo = []
    for row in rows:
        codes = county_codes(row.get("ugc", []))
        if not row["geometry"] and codes:
            todo.append((row, codes))
    if not todo:
        return

    # fetch any counties we haven't cached yet
    needed = {code for _, codes in todo for code in codes}
    have = set(session.scalars(select(Zone.id).where(Zone.id.in_(list(needed)))))
    missing = sorted(needed - have)
    if missing:
        save_counties(session, fetch_counties(missing))

    # combine each alert's counties into one shape
    for row, codes in todo:
        geojson = session.scalar(
            select(func.ST_AsGeoJSON(func.ST_Union(Zone.geom))).where(Zone.id.in_(codes))
        )
        if geojson:
            row["geometry"] = json.loads(geojson)

# opens database session and connects fetching with saving
def ingest_once() -> int:
    rows = fetch_active_alerts()
    current_ids = [row["id"] for row in rows]
    with SessionLocal() as session:
        fill_missing_shapes(session, rows)
        count = upsert_alerts(session, rows)
        deactivate_missing(session, current_ids)
        return count


# continous loop that checks for NWS updates
async def poll_forever(on_update: Callable[[], Awaitable[None]] | None = None) -> None:
    """Background loop: poll NWS, upsert, sleep. Errors are logged, never fatal."""
    while True:
        try:
            count = await asyncio.to_thread(ingest_once)
            log.info("Ingested %d alerts", count)
            if on_update:
                await on_update()
        except Exception:
            log.exception("Ingestion failed; will retry")
        await asyncio.sleep(settings.poll_interval_seconds)
