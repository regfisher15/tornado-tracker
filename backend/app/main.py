import asyncio
import json
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import settings
from .db import get_session, init_db
from .ingest import poll_forever
from .models import Alert

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    task = asyncio.create_task(poll_forever()) if settings.enable_polling else None
    yield
    if task:
        task.cancel()


app = FastAPI(title="Tornado Tracker API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/alerts")
def list_alerts(
    event: list[str] | None = Query(default=None, description="Filter by event type"),
    session: Session = Depends(get_session),
):
    """Active alerts as a GeoJSON FeatureCollection (alerts without a polygon are
    returned with `geometry: null`)."""
    now = datetime.now(timezone.utc)
    stmt = select(Alert, func.ST_AsGeoJSON(Alert.geom).label("geojson")).where(
        (Alert.expires.is_(None)) | (Alert.expires > now)
    )
    if event:
        stmt = stmt.where(Alert.event.in_(event))

    features = []
    for alert, geojson in session.execute(stmt):
        features.append(
            {
                "type": "Feature",
                "id": alert.id,
                "geometry": json.loads(geojson) if geojson else None,
                "properties": {
                    "event": alert.event,
                    "severity": alert.severity,
                    "headline": alert.headline,
                    "area_desc": alert.area_desc,
                    "description": alert.description,
                    "sent": alert.sent.isoformat() if alert.sent else None,
                    "expires": alert.expires.isoformat() if alert.expires else None,
                },
            }
        )
    return {"type": "FeatureCollection", "features": features}
