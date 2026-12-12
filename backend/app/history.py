from datetime import date
import csv
import sys
from itertools import batched

from sqlalchemy import text
from geoalchemy2.elements import WKTElement

from .db import SessionLocal, init_db
from .models import Tornado
from .towns import name_tornadoes

def parse_tornado(row: dict) -> dict | None:
    """Turn one CSV row (a dict of text) into values for a Tornado.
    Returns None if the row is unusable."""

    try: 
        year, month, day = int(row["yr"]), int(row["mo"]), int(row["dy"])
        slat, slon = float(row["slat"]), float(row["slon"])
        elat, elon = float(row["elat"]), float(row["elon"])
        mag = int(row["mag"])
        values = {
            "occurred_on": date(year, month, day),
            "year": year,
            "month": month,
            "hour": int(row["time"].split(":")[0]) if row.get("time") else None,
            "state": row["st"],
            "magnitude": mag if mag >= 0 else None,  # -9 means unknown
            "rating_estimated": row["fc"] == "1",
            "injuries": int(row["inj"]),
            "fatalities": int(row["fat"]),
            "length_miles": float(row["len"]),
            "width_yards": int(row["wid"]),
            "states_crossed": int(row["ns"]),
        }
    except (KeyError, ValueError):
        return None

    if slat == 0 or slon == 0:
        return None  # no usable start point

    # An end of (0, 0), or the same spot as the start, means we don't have a real path
    has_end_point = (elat, elon) not in [(0.0, 0.0), (slat, slon)]
    if has_end_point:
        wkt = f"LINESTRING({slon} {slat}, {elon} {elat})"
    else:
        wkt = f"POINT({slon} {slat})"

    values["track"] = WKTElement(wkt, srid=4326)
    values["has_end_point"] = has_end_point
    return values


def read_rows(path: str):
    """Yield each CSV row as a dict, keyed by the column names on the first line."""
    with open(path, newline="", encoding="utf-8-sig") as f:
        yield from csv.DictReader(f)


def load_tornadoes(path: str, batch_size: int = 5000) -> tuple[int, int]:
    """Replace the tornadoes table with the contents of the CSV.
    Returns (rows loaded, rows skipped)."""
    init_db()
    loaded = skipped = 0
    with SessionLocal() as session:
        session.execute(text("TRUNCATE tornadoes RESTART IDENTITY"))
        for rows in batched(read_rows(path), batch_size):
            parsed = [parse_tornado(row) for row in rows]
            good = [values for values in parsed if values is not None]
            skipped += len(parsed) - len(good)
            session.add_all([Tornado(**values) for values in good])
            session.commit()
            loaded += len(good)
        # Reloading wipes the names, so work them out again (does nothing until towns are loaded)
        name_tornadoes(session)
    return loaded, skipped


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python -m app.history path/to/tornadoes.csv")
    loaded, skipped = load_tornadoes(sys.argv[1])
    print(f"Loaded {loaded} tornadoes ({skipped} skipped)")
