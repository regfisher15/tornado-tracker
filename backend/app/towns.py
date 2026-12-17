"""Load US towns and name each tornado after a town on or near its track.

Run after loading towns (or tornadoes); load_tornadoes calls name_tornadoes itself:

    python -m app.towns data/us_towns.csv
"""

import csv
import sys
from datetime import date
from itertools import batched
from pathlib import Path

import logging

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from .db import SessionLocal, init_db
from .models import Town

logger = logging.getLogger(__name__)

METERS_PER_MILE = 1609.344

# A town this close to the track counts as on the path. The tracks are straight lines
# from start to end, while real paths curve, so this allows some slack.
ON_PATH_MILES = 5
# If no town is on the path, fall back to the closest town within this distance
NEARBY_MILES = 25

# Among towns on the path, the most populous one names the tornado (that's how the
# famous ones got their names: Joplin, Moore, Mayfield). Otherwise, the closest town.
NAME_TORNADOES_SQL = text("""
    UPDATE tornadoes AS t
    SET place = pick.name, place_state = pick.state
    FROM tornadoes AS src
    CROSS JOIN LATERAL (
        SELECT towns.name, towns.state
        FROM towns
        WHERE ST_DWithin(towns.geog, src.track::geography, :nearby_m)
        ORDER BY
            ST_DWithin(towns.geog, src.track::geography, :on_path_m) DESC,
            CASE WHEN ST_DWithin(towns.geog, src.track::geography, :on_path_m)
                 THEN towns.population END DESC NULLS LAST,
            towns.geog <-> src.track::geography
        LIMIT 1
    ) AS pick
    WHERE t.id = src.id
""")


# Famous tornadoes whose real names the rule above gets wrong or can't find (Xenia,
# Hackleburg, unincorporated places like Beauregard). The archive has no ID that survives
# a reload, so each one is matched by date, state, rating, deaths, and injuries.
FAMOUS_TORNADOES_PATH = Path(__file__).parent.parent / "data" / "famous_tornadoes.csv"

SET_FAMOUS_NAME_SQL = text("""
    UPDATE tornadoes
    SET place = :name, place_state = :name_state, place_known = true
    WHERE occurred_on = :date AND state = :state AND magnitude = :magnitude
      AND fatalities = :deaths AND injuries = :injuries
""")


def apply_famous_names(session: Session, path: Path = FAMOUS_TORNADOES_PATH) -> list[dict]:
    """Give famous tornadoes their known names. Returns the rows that didn't match
    exactly one tornado (for example after a newer archive revised the injury count)."""
    unmatched = []
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            params = {
                **row,
                "date": date.fromisoformat(row["date"]),
                "magnitude": int(row["magnitude"]),
                "deaths": int(row["deaths"]),
                "injuries": int(row["injuries"]),
            }
            if session.execute(SET_FAMOUS_NAME_SQL, params).rowcount != 1:
                unmatched.append(row)
    return unmatched


def name_tornadoes(session: Session) -> int:
    """Set place and place_state on every tornado. Returns how many got a name."""
    session.execute(text("UPDATE tornadoes SET place = NULL, place_state = NULL, place_known = false"))
    named = session.execute(
        NAME_TORNADOES_SQL,
        {"on_path_m": ON_PATH_MILES * METERS_PER_MILE, "nearby_m": NEARBY_MILES * METERS_PER_MILE},
    ).rowcount
    for row in apply_famous_names(session):
        print(f"Warning: no single tornado matches famous_tornadoes.csv row {row}")
    session.commit()
    return named


TOWNS_PATH = Path(__file__).parent.parent / "data" / "us_towns.csv"


def load_towns_if_empty(path: Path = TOWNS_PATH) -> None:
    """Load the towns and name the tornadoes, unless towns are already loaded.
    The app runs this on startup, so a new database gets town names without a manual step.
    If towns are already loaded, just re-apply famous_tornadoes.csv (quick), so new entries
    reach a deployed database on the next deploy."""
    init_db()
    with SessionLocal() as session:
        if session.scalar(select(func.count()).select_from(Town)):
            unmatched = apply_famous_names(session)
            session.commit()
            for row in unmatched:
                logger.warning("No single tornado matches famous_tornadoes.csv row %s", row)
            return
    logger.info("Towns table is empty: loading %s", path)
    loaded = load_towns(str(path))
    with SessionLocal() as session:
        named = name_tornadoes(session)
    logger.info("Loaded %d towns and named %d tornadoes", loaded, named)


def parse_town(row: dict) -> dict:
    return {
        "name": row["name"],
        "state": row["state"],
        "population": int(row["population"]),
        "geog": f"SRID=4326;POINT({float(row['lon'])} {float(row['lat'])})",
    }


def load_towns(path: str, batch_size: int = 5000) -> int:
    """Replace the towns table with the contents of the CSV. Returns towns loaded."""
    init_db()
    loaded = 0
    with SessionLocal() as session, open(path, newline="", encoding="utf-8") as f:
        session.execute(text("TRUNCATE towns RESTART IDENTITY"))
        for rows in batched(csv.DictReader(f), batch_size):
            session.add_all([Town(**parse_town(row)) for row in rows])
            session.commit()
            loaded += len(rows)
    return loaded


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python -m app.towns path/to/us_towns.csv")
    print(f"Loaded {load_towns(sys.argv[1])} towns")
    with SessionLocal() as session:
        print(f"Named {name_tornadoes(session)} tornadoes")
