from sqlalchemy import func, select

from app.ingest import fill_missing_shapes, deactivate_missing
from app.models import Alert, Zone


def square(x, y):
    """A 1x1 square with its bottom-left corner at (x, y)."""
    return {
        "type": "Polygon",
        "coordinates": [[[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1], [x, y]]],
    }


def fake_counties(codes):
    """Stand-in for fetch_counties: two squares that touch along one edge."""
    shapes = {"ALC001": square(-88, 33), "ALC002": square(-87, 33)}
    return [{"id": c, "name": c, "state": "AL", "geometry": shapes[c]} for c in codes]


def watch_row():
    return {
        "id": "w1",
        "event": "Tornado Watch",
        "geometry": None,
        "ugc": ["ALC001", "ALC002", "ALZ999"],  # the Z code is a zone and should be ignored
    }


def test_fill_missing_shapes_builds_watch_shape_from_counties(db, monkeypatch):
    monkeypatch.setattr("app.ingest.fetch_counties", fake_counties)
    row = watch_row()

    fill_missing_shapes(db, [row])

    # two squares sharing an edge merge into one polygon covering x from -88 to -86
    assert row["geometry"]["type"] == "Polygon"
    xs = [x for x, _ in row["geometry"]["coordinates"][0]]
    assert min(xs) == -88 and max(xs) == -86
    assert db.scalar(select(func.count()).select_from(Zone)) == 2


def test_fill_missing_shapes_uses_cached_counties(db, monkeypatch):
    calls = []

    def counting_fetch(codes):
        calls.append(list(codes))
        return fake_counties(codes)

    monkeypatch.setattr("app.ingest.fetch_counties", counting_fetch)

    fill_missing_shapes(db, [watch_row()])
    fill_missing_shapes(db, [watch_row()])

    assert calls == [["ALC001", "ALC002"]]  # fetched once; the second run used the cache


def test_deactivate_missing_flags_alerts_the_nws_dropped(db):
    db.add_all([
        Alert(id="keep", event="Tornado Warning"),
        Alert(id="gone", event="Tornado Warning"),
    ])
    db.commit()

    deactivate_missing(db, ["keep"])

    still_active = set(db.scalars(select(Alert.id).where(Alert.active.is_(True))))
    assert still_active == {"keep"}


def test_deactivate_missing_with_empty_feed_deactivates_everything(db):
    db.add(Alert(id="a", event="Tornado Warning"))
    db.commit()

    deactivate_missing(db, [])

    assert db.scalar(select(func.count()).select_from(Alert).where(Alert.active.is_(True))) == 0