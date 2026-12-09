from datetime import date

from geoalchemy2.elements import WKTElement

from app.db import SessionLocal
from app.models import Tornado


def add_tornado(year, state="TX", magnitude=1, month=5, fatalities=0, injuries=0):
    """Insert one tornado straight into the test database."""
    with SessionLocal() as session:
        session.add(
            Tornado(
                occurred_on=date(year, month, 10),
                year=year,
                month=month,
                hour=15,
                state=state,
                magnitude=magnitude,
                fatalities=fatalities,
                injuries=injuries,
                length_miles=1.0,
                width_yards=100,
                track=WKTElement("POINT(-97.0 32.0)", srid=4326),
            )
        )
        session.commit()


def seed():
    """Four tornadoes with different years, states and ratings."""
    add_tornado(1999, state="TX", magnitude=3, month=5, fatalities=2, injuries=10)
    add_tornado(2005, state="TX", magnitude=1, month=5, fatalities=0, injuries=1)
    add_tornado(2010, state="OK", magnitude=5, month=6, fatalities=7, injuries=50)
    add_tornado(2015, state="OK", magnitude=None, month=6)  # unrated


def test_stats_totals_and_groupings(client):
    seed()
    data = client.get("/api/history/stats").json()
    assert data["total"] == 4
    assert data["fatalities"] == 9
    assert data["injuries"] == 61
    assert data["by_month"] == [{"month": 5, "count": 2}, {"month": 6, "count": 2}]
    assert data["by_year"][0] == {"year": 1999, "count": 1}


def test_stats_year_filter(client):
    seed()
    data = client.get("/api/history/stats", params={"year_min": 2005, "year_max": 2010}).json()
    assert data["total"] == 2
    assert [row["year"] for row in data["by_year"]] == [2005, 2010]


def test_stats_state_filter_ignores_case(client):
    seed()
    data = client.get("/api/history/stats", params={"state": "tx"}).json()
    assert data["total"] == 2
    assert data["by_state"] == [{"state": "TX", "count": 2}]


def test_stats_magnitude_filter_includes_unrated(client):
    seed()
    data = client.get("/api/history/stats", params={"magnitude": [5, -9]}).json()
    assert data["total"] == 2  # the EF5 and the unrated one