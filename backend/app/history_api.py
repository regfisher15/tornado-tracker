from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from .db import get_session
from .models import Tornado

router = APIRouter(prefix="/api/history", tags=["history"])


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

    def count_by(column, order=None):
        stmt = (
            select(column, func.count())
            .where(*conditions)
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

    return {
        "total": total,
        "fatalities": fatalities,
        "injuries": injuries,
        "by_year": [{"year": y, "count": c} for y, c in count_by(Tornado.year)],
        "by_month": [{"month": m, "count": c} for m, c in count_by(Tornado.month)],
        "by_magnitude": [{"magnitude": m, "count": c} for m, c in count_by(Tornado.magnitude)],
        "by_state": [
            {"state": s, "count": c}
            for s, c in count_by(Tornado.state, order=func.count().desc())
        ],
    }