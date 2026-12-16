from datetime import date

from geoalchemy2.elements import WKTElement

from app.db import SessionLocal
from app.models import Tornado


def add_tornado(year, state="TX", magnitude=1, month=5, fatalities=0, injuries=0, length_miles=1.0, hour=15):
    """Insert one tornado straight into the test database."""
    with SessionLocal() as session:
        session.add(
            Tornado(
                occurred_on=date(year, month, 10),
                year=year,
                month=month,
                hour=hour,
                state=state,
                magnitude=magnitude,
                fatalities=fatalities,
                injuries=injuries,
                length_miles=length_miles,
                width_yards=100,
                track=WKTElement("POINT(-97.0 32.0)", srid=4326),
            )
        )
        session.commit()


def seed():
    """Four tornadoes with different years, states and ratings."""
    add_tornado(1999, state="TX", magnitude=3, month=5, fatalities=2, injuries=10)
    add_tornado(2005, state="TX", magnitude=1, month=5, fatalities=0, injuries=1)
    add_tornado(2010, state="OK", magnitude=5, month=6, fatalities=7, injuries=50, hour=18)
    add_tornado(2015, state="OK", magnitude=None, month=6, hour=None)  # unrated, no time


def test_stats_totals_and_groupings(client):
    seed()
    data = client.get("/api/history/stats").json()
    assert data["total"] == 4
    assert data["fatalities"] == 9
    assert data["injuries"] == 61
    assert data["by_month"] == [{"month": 5, "count": 2}, {"month": 6, "count": 2}]
    assert data["by_year"][0] == {"year": 1999, "count": 1}
    # The tornado with no recorded time is left out
    assert data["by_hour"] == [{"hour": 15, "count": 2}, {"hour": 18, "count": 1}]


def test_stats_longest_path_skips_old_records(client):
    add_tornado(1953, state="LA", length_miles=234.7)  # before the cutoff: ignored
    add_tornado(2011, state="AL", length_miles=132.0)
    add_tornado(2021, state="TN", length_miles=168.53)
    data = client.get("/api/history/stats").json()
    assert data["longest_path"] == {
        "year": 2021, "state": "TN", "length_miles": 168.53, "place": None, "place_state": None,
        "place_known": False,
    }
    assert data["longest_path_since"] == 1995


def test_stats_longest_path_none_before_cutoff(client):
    add_tornado(1953, state="LA", length_miles=234.7)
    data = client.get("/api/history/stats", params={"year_max": 1970}).json()
    assert data["total"] == 1
    assert data["longest_path"] is None


def test_stats_deadliest_and_most_injuries(client):
    add_tornado(2011, state="MO", fatalities=158, injuries=1150)
    add_tornado(1979, state="TX", fatalities=42, injuries=1740)
    add_tornado(2013, state="OK", fatalities=24, injuries=212)
    data = client.get("/api/history/stats").json()
    assert data["deadliest_tornado"]["fatalities"] == 158
    assert data["deadliest_tornado"]["state"] == "MO"
    assert data["most_injuries"]["injuries"] == 1740
    assert data["most_injuries"]["year"] == 1979


def test_stats_deadliest_none_when_nobody_died(client):
    add_tornado(2005, fatalities=0, injuries=0)
    data = client.get("/api/history/stats").json()
    assert data["total"] == 1
    assert data["deadliest_tornado"] is None
    assert data["most_injuries"] is None


def test_stats_notable_ranking(client):
    add_tornado(2001, fatalities=3, injuries=5)
    add_tornado(2002, fatalities=9, injuries=1)
    add_tornado(2003, fatalities=3, injuries=40)
    add_tornado(2004, magnitude=None, length_miles=90.0)  # unrated: must not beat the F5
    add_tornado(2005, magnitude=5, length_miles=2.0)
    add_tornado(2006, magnitude=1, length_miles=80.0)
    notable = client.get("/api/history/stats").json()["notable"]
    # Deaths, then injuries, then rating, then length; only the top 5
    assert [t["date"][:4] for t in notable] == ["2002", "2003", "2001", "2005", "2006"]
    assert isinstance(notable[0].pop("id"), int)
    assert notable[0] == {
        "date": "2002-05-10", "state": "TX", "magnitude": 1, "fatalities": 9, "injuries": 1,
        "length_miles": 1.0, "place": None, "place_state": None, "place_known": False,
    }


def test_stats_with_no_matches(client):
    add_tornado(2005)
    response = client.get("/api/history/stats", params={"year_min": 2030})
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 0
    assert data["longest_path"] is None
    assert data["deadliest_tornado"] is None
    assert data["most_injuries"] is None
    assert data["notable"] == []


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


def test_tornadoes_strongest_first_unrated_last(client):
    seed()
    data = client.get("/api/history/tornadoes").json()
    ratings = [f["properties"]["magnitude"] for f in data["features"]]
    assert ratings == [5, 3, 1, None]


def test_tornadoes_limit_and_counts(client):
    seed()
    data = client.get("/api/history/tornadoes", params={"limit": 2}).json()
    assert data["matched"] == 4
    assert data["returned"] == 2
    assert [f["properties"]["magnitude"] for f in data["features"]] == [5, 3]


def test_tornadoes_uses_same_filters_as_stats(client):
    seed()
    data = client.get("/api/history/tornadoes", params={"state": "tx"}).json()
    assert data["matched"] == 2
    assert {f["properties"]["state"] for f in data["features"]} == {"TX"}


def test_tornadoes_feature_shape(client):
    add_tornado(2013, state="OK", magnitude=5, fatalities=24, injuries=212)
    data = client.get("/api/history/tornadoes").json()
    assert data["type"] == "FeatureCollection"
    feature = data["features"][0]
    assert feature["type"] == "Feature"
    assert feature["geometry"]["type"] == "Point"
    assert feature["geometry"]["coordinates"] == [-97.0, 32.0]
    assert feature["properties"]["date"] == "2013-05-10"
    assert feature["properties"]["fatalities"] == 24


def test_tornadoes_rejects_limit_over_cap(client):
    response = client.get("/api/history/tornadoes", params={"limit": 5001})
    assert response.status_code == 422