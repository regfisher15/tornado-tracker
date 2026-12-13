import asyncio
import json
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path


from fastapi import Depends, FastAPI, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select
from sqlalchemy.orm import Session


from .config import settings
from .db import SessionLocal, get_session, init_db
from .live import manager
from .ingest import poll_forever
from .models import Alert
from .history_api import router as history_router
from .towns import load_towns_if_empty

METERS_PER_MILE = 1609.34

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


async def load_towns_in_background() -> None:
    # In a thread, so the app starts serving right away instead of waiting a minute
    try:
        await asyncio.to_thread(load_towns_if_empty)
    except Exception:
        logger.exception("Loading towns failed")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    towns_task = asyncio.create_task(load_towns_in_background()) if settings.auto_load_towns else None
    task = (
        asyncio.create_task(poll_forever(broadcast_current_alerts))
        if settings.enable_polling
        else None
    )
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

app.include_router(history_router)

def to_feature(alert: Alert, geojson: str | None, **extra) -> dict:
    """Turn one database row into a GeoJSON Feature."""
    return {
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
            **extra,
        },
    }


def active_alerts_collection(session: Session, event: list[str] | None = None) -> dict:
    now = datetime.now(timezone.utc)
    stmt = select(Alert, func.ST_AsGeoJSON(Alert.geom).label("geojson")).where(
        currently_active(now)
    )
    if event:
        stmt = stmt.where(Alert.event.in_(event))

    features = [to_feature(alert, geojson) for alert, geojson in session.execute(stmt)]
    return {"type": "FeatureCollection", "features": features}


def currently_active(now: datetime):
    """SQL condition: the NWS still lists this alert and it hasn't expired."""
    return Alert.active.is_(True) & ((Alert.expires.is_(None)) | (Alert.expires > now))


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/alerts")
def list_alerts(
    event: list[str] | None = Query(default=None, description="Filter by event type"),
    session: Session = Depends(get_session),
):
    """Active alerts as a GeoJSON FeatureCollection."""
    return active_alerts_collection(session, event)


@app.get("/api/alerts/near")
def alerts_near(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    radius_miles: float = Query(25, gt=0, le=250),
    session: Session = Depends(get_session),
):
    """Active alerts within `radius_miles` of a point, nearest first.
    A distance of 0 means the point is inside the alert's polygon."""
    now = datetime.now(timezone.utc)

    point = func.geography(func.ST_SetSRID(func.ST_MakePoint(lon, lat), 4326))
    shape = func.geography(Alert.geom)
    meters = func.ST_Distance(shape, point).label("meters")

    stmt = (
        select(Alert, func.ST_AsGeoJSON(Alert.geom).label("geojson"), meters)
        .where(currently_active(now))
        .where(Alert.geom.is_not(None))
        .where(func.ST_DWithin(shape, point, radius_miles * METERS_PER_MILE))
        .order_by(meters)
    )

    features = [
        to_feature(alert, geojson, distance_miles=round(m / METERS_PER_MILE, 1))
        for alert, geojson, m in session.execute(stmt)
    ]
    
    return {"type": "FeatureCollection", "features": features}


def load_active_alerts() -> dict:
    with SessionLocal() as session:
        return active_alerts_collection(session)


async def broadcast_current_alerts() -> None:
    if not manager.connections:
        return   # nobody is listening, so skip the database query
    await manager.broadcast(await asyncio.to_thread(load_active_alerts))


@app.websocket("/ws/alerts")
async def alerts_socket(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        # Send the current alerts right away so the map isn't empty
        await websocket.send_json(await asyncio.to_thread(load_active_alerts))
        # Then just stay on the line until the browser leaves
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)


# In production the built React app is copied to ./static. Serve it from "/".
# This must come last: it matches every URL, so our /api and /ws routes have to be
# registered before it.
STATIC_DIR = Path(__file__).resolve().parent.parent / "static"
if STATIC_DIR.is_dir():
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="frontend")