from datetime import datetime, timedelta, timezone

from geoalchemy2.elements import WKTElement

from app.db import SessionLocal
from app.models import Alert

# A one-degree box. Coordinates are "longitude latitude".
BOX = "POLYGON((-87.5 33.0, -86.5 33.0, -86.5 34.0, -87.5 34.0, -87.5 33.0))"


def add_alert(id, event="Tornado Warning", expires_in=timedelta(hours=1), wkt=None, active=True):
    """Insert one alert straight into the test database."""
    with SessionLocal() as session:
        session.add(
            Alert(
                id=id,
                event=event,
                expires=datetime.now(timezone.utc) + expires_in,
                geom=WKTElement(wkt, srid=4326) if wkt else None,
                active=active,
            )
        )
        session.commit()


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_alerts_returns_only_active(client):
    add_alert("active", wkt=BOX)
    add_alert("expired", expires_in=timedelta(hours=-1), wkt=BOX)
    data = client.get("/api/alerts").json()
    assert [f["id"] for f in data["features"]] == ["active"]


def test_alerts_event_filter(client):
    add_alert("a", event="Tornado Warning", wkt=BOX)
    add_alert("b", event="Tornado Watch", wkt=BOX)
    data = client.get("/api/alerts", params={"event": "Tornado Watch"}).json()
    assert [f["id"] for f in data["features"]] == ["b"]


def test_alert_without_polygon_has_null_geometry(client):
    add_alert("watch", event="Tornado Watch")
    feature = client.get("/api/alerts").json()["features"][0]
    assert feature["geometry"] is None


def test_near_inside_polygon_has_zero_distance(client):
    add_alert("inside", wkt=BOX)
    data = client.get("/api/alerts/near", params={"lat": 33.5, "lon": -87.0}).json()
    assert len(data["features"]) == 1
    assert data["features"][0]["properties"]["distance_miles"] == 0


def test_near_excludes_far_alerts(client):
    add_alert("far", wkt=BOX)
    # about 380 miles north of the box
    params = {"lat": 39.5, "lon": -87.0, "radius_miles": 25}
    assert client.get("/api/alerts/near", params=params).json()["features"] == []


def test_near_requires_coordinates(client):
    assert client.get("/api/alerts/near").status_code == 422



def test_websocket_sends_snapshot_on_connect(client):
    with client.websocket_connect("/ws/alerts") as ws:
        message = ws.receive_json()
    assert message == {"type": "FeatureCollection", "features": []}


def test_alerts_excludes_inactive(client):
    add_alert("current", wkt=BOX)
    add_alert("replaced", active=False, wkt=BOX)  # the NWS no longer lists this one
    data = client.get("/api/alerts").json()
    assert [f["id"] for f in data["features"]] == ["current"]