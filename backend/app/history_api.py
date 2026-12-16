from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session
import json

from .db import get_session
from .models import Tornado

router = APIRouter(prefix="/api/history", tags=["history"])

# Older records often joined a family of separate tornadoes into one long path, so the
# longest-path stat only looks at modern damage surveys
LONGEST_PATH_SINCE = 1995


def tornado_filters(
    year_min: int = Query(1950, ge=1950),
    year_max: int | None = Query(None),
    magnitude: list[int] | None = Query(None, description="F/EF ratings 0-5; -9 means unrated"),
    state: list[str] | None = Query(None, description="Two-letter state codes"),
) -> list:
    """Turn the query string into a list of SQL conditions. Every history endpoint shares this."""
    conditions = [Tornado.year >= year_min]
    if year_max is not None:
        conditions.append(Tornado.year <= year_max)

    if magnitude:
        wanted = []
        real_ratings = [m for m in magnitude if m >= 0]
        if real_ratings:
            wanted.append(Tornado.magnitude.in_(real_ratings))
        if -9 in magnitude: 
            wanted.append(Tornado.magnitude.is_(None))
        if wanted:
            conditions.append(or_(*wanted))

    if state:
        conditions.append(Tornado.state.in_([s.upper() for s in state]))
    return conditions


@router.get("/stats")
def stats(
    conditions: list = Depends(tornado_filters),
    session: Session = Depends(get_session),
):
    """Counts for the filtered tornadoes, grouped for charts."""

    def count_by(column, *extra_conditions, order=None):
        stmt = (
            select(column, func.count())
            .where(*conditions, *extra_conditions)
            .group_by(column)
            .order_by(column if order is None else order)
        )
        return session.execute(stmt).all()

    total, fatalities, injuries = session.execute(
        select(
            func.count(),
            func.coalesce(func.sum(Tornado.fatalities), 0),
            func.coalesce(func.sum(Tornado.injuries), 0),
        ).where(*conditions)
    ).one()

    def top_tornado(column, *extra_conditions):
        """The matching tornado with the highest value in column, as a dict with that
        value and where it happened. None when no tornado qualifies."""
        row = session.execute(
            select(
                column,
                Tornado.year,
                Tornado.state,
                Tornado.place,
                Tornado.place_state,
                Tornado.place_known,
            )
            .where(*conditions, *extra_conditions)
            # On a tie, the most recent one, so the answer doesn't change between requests
            .order_by(column.desc(), Tornado.occurred_on.desc())
            .limit(1)
        ).first()
        if row is None:
            return None
        return {
            column.key: row[0],  # e.g. "fatalities": 158
            "year": row.year,
            "state": row.state,
            "place": row.place,
            "place_state": row.place_state,
            "place_known": row.place_known,
        }

    def top_five_notable():
        """The 5 most notable matching tornadoes: deadliest first, then most injuries,
        strongest, and longest path, so the list still means something when nobody died."""
        rows = session.execute(
            select(
                Tornado.id,
                Tornado.occurred_on,
                Tornado.state,
                Tornado.magnitude,
                Tornado.fatalities,
                Tornado.injuries,
                Tornado.length_miles,
                Tornado.place,
                Tornado.place_state,
                Tornado.place_known,
            )
            .where(*conditions)
            .order_by(
                Tornado.fatalities.desc(),
                Tornado.injuries.desc(),
                # Unrated (NULL) would otherwise sort above F5 in a descending sort
                Tornado.magnitude.desc().nulls_last(),
                Tornado.length_miles.desc(),
                Tornado.occurred_on.desc(),
            )
            .limit(5)
        ).all()

        return [
            {
                "id": row.id,  # unique, for React keys
                "date": row.occurred_on,  
                "state": row.state,
                "magnitude": row.magnitude,
                "fatalities": row.fatalities,
                "injuries": row.injuries,
                "length_miles": row.length_miles,
                "place": row.place,
                "place_state": row.place_state,
                "place_known": row.place_known,
            }
            for row in rows
        ]

    return {
        "total": total,
        "fatalities": fatalities,
        "injuries": injuries,
        "longest_path": top_tornado(Tornado.length_miles, Tornado.year >= LONGEST_PATH_SINCE),
        "deadliest_tornado": top_tornado(Tornado.fatalities, Tornado.fatalities > 0),
        "most_injuries": top_tornado(Tornado.injuries, Tornado.injuries > 0),
        "longest_path_since": LONGEST_PATH_SINCE,
        "notable": top_five_notable(),
        "by_year": [{"year": y, "count": c} for y, c in count_by(Tornado.year)],
        "by_month": [{"month": m, "count": c} for m, c in count_by(Tornado.month)],
        # Hour the tornado began, in Central Standard Time (how SPC records nearly all of them)
        "by_hour": [
            {"hour": h, "count": c}
            for h, c in count_by(Tornado.hour, Tornado.hour.is_not(None))
        ],
        "by_magnitude": [{"magnitude": m, "count": c} for m, c in count_by(Tornado.magnitude)],
        "by_state": [
            {"state": s, "count": c}
            for s, c in count_by(Tornado.state, order=func.count().desc())
        ],
    }


@router.get("/tornadoes")
def tornadoes(
    limit: int = Query(2000, ge=1, le=5000),
    conditions: list = Depends(tornado_filters),
    session: Session = Depends(get_session),
):
    matched = session.execute(
        select(func.count())
        .select_from(Tornado)
        .where(*conditions)
    ).scalar_one()

    stmt = (
        select(
            Tornado.id,
            Tornado.occurred_on,
            Tornado.state,
            Tornado.magnitude,
            Tornado.fatalities,
            Tornado.injuries,
            func.ST_AsGeoJSON(Tornado.track, 3),
        )
        .where(*conditions)
        .order_by(
            Tornado.magnitude.desc().nulls_last(),
            Tornado.fatalities.desc(),
        )
        .limit(limit)
    )
    rows = session.execute(stmt).all()

    features = [
        {
            "type": "Feature",
            "geometry": json.loads(geometry),
            "properties": {
                "id": tornado_id,
                "date": occurred_on.isoformat(),
                "state": state,
                "magnitude": magnitude,
                "fatalities": fatalities,
                "injuries": injuries,
            },
        }
        for tornado_id, occurred_on, state, magnitude, fatalities, injuries, geometry in rows
    ]

    return {
        "type": "FeatureCollection",
        "matched": matched,
        "returned": len(features),
        "features": features,
    }