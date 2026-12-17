import csv
from datetime import date

from geoalchemy2.elements import WKTElement

from app.models import Tornado, Town
from app.towns import (
    FAMOUS_TORNADOES_PATH,
    apply_famous_names,
    load_towns_if_empty,
    name_tornadoes,
    parse_town,
)

# About 69 miles per degree of latitude
MILE = 1 / 69


def town(name, lat, lon, population, state="OK"):
    return Town(**parse_town({"name": name, "state": state, "population": population, "lat": lat, "lon": lon}))


def tornado(wkt):
    return Tornado(
        occurred_on=date(2013, 5, 20), year=2013, month=5, state="OK", magnitude=3,
        length_miles=50.0, width_yards=100, track=WKTElement(wkt, srid=4326),
    )


def test_name_prefers_biggest_town_on_the_path(db):
    db.add_all([
        town("Tiny", 35 + 1 * MILE, -96.5, 600),        # right on the path
        town("Bigger", 35 + 3 * MILE, -96.5, 50_000),   # on the path (within 5 miles)
        town("Huge", 35 + 10 * MILE, -96.5, 900_000),   # 10 miles off: not on the path
        tornado("LINESTRING(-97 35, -96 35)"),
    ])
    db.commit()
    assert name_tornadoes(db) == 1
    named = db.query(Tornado).one()
    assert (named.place, named.place_state) == ("Bigger", "OK")


def test_name_falls_back_to_closest_town(db):
    db.add_all([
        town("Far", 40 + 20 * MILE, -90, 80_000, state="IL"),
        town("Closer", 40 + 15 * MILE, -90, 900, state="IL"),
        tornado("POINT(-90 40)"),
    ])
    db.commit()
    name_tornadoes(db)
    assert db.query(Tornado).one().place == "Closer"


def test_no_name_when_no_town_nearby(db):
    db.add_all([
        town("Distant", 30 + 40 * MILE, -80, 10_000, state="FL"),
        tornado("POINT(-80 30)"),
    ])
    db.commit()
    assert name_tornadoes(db) == 0
    assert db.query(Tornado).one().place is None


def test_famous_name_replaces_computed_name(db, tmp_path):
    db.add_all([
        town("Bigger", 35 + 3 * MILE, -96.5, 50_000),
        tornado("LINESTRING(-97 35, -96 35)"),
    ])
    db.commit()
    famous = tmp_path / "famous.csv"
    famous.write_text(
        "date,state,magnitude,deaths,injuries,name,name_state\n"
        "2013-05-20,OK,3,0,0,Hamlet–Crossroads,OK\n"   # matches the tornado
        "2013-05-20,OK,3,99,0,Nowhere,OK\n",           # matches nothing
        encoding="utf-8",
    )
    name_tornadoes(db)
    unmatched = apply_famous_names(db, famous)
    db.commit()

    named = db.query(Tornado).one()
    assert (named.place, named.place_state, named.place_known) == ("Hamlet–Crossroads", "OK", True)
    assert [row["name"] for row in unmatched] == ["Nowhere"]


def test_startup_reapplies_famous_names_when_towns_are_loaded(db):
    # Towns already loaded (as on a deployed database), plus Joplin with an old name
    joplin = Tornado(
        occurred_on=date(2011, 5, 22), year=2011, month=5, state="MO", magnitude=5,
        fatalities=158, injuries=1150, length_miles=21.6, width_yards=1600,
        track=WKTElement("LINESTRING(-94.6 37.05, -94.3 37.06)", srid=4326),
        place="Duquesne", place_state="MO",
    )
    db.add_all([town("Duquesne", 37.07, -94.46, 1700, state="MO"), joplin])
    db.commit()

    load_towns_if_empty()

    db.refresh(joplin)
    assert (joplin.place, joplin.place_known) == ("Joplin", True)
    assert db.query(Town).count() == 1  # towns weren't reloaded


def test_famous_names_file_matches_real_columns():
    """Every row in the real list has the columns apply_famous_names reads."""
    with open(FAMOUS_TORNADOES_PATH, encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    assert rows
    for row in rows:
        date.fromisoformat(row["date"])
        int(row["magnitude"]), int(row["deaths"]), int(row["injuries"])
        assert len(row["state"]) == 2 and len(row["name_state"]) == 2 and row["name"]
