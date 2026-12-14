from datetime import date, datetime

from geoalchemy2 import Geography, Geometry
from sqlalchemy import Boolean, Date, DateTime, Float, Integer, SmallInteger, String, Text, false, true
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Alert(Base):
    """A National Weather Service alert (warning, watch, etc.)."""

    __tablename__ = "alerts"

    # NWS alert id, e.g. "urn:oid:2.49.0.1.840.0...."
    id: Mapped[str] = mapped_column(String, primary_key=True)
    event: Mapped[str] = mapped_column(String, index=True)
    severity: Mapped[str | None] = mapped_column(String)
    urgency: Mapped[str | None] = mapped_column(String)
    certainty: Mapped[str | None] = mapped_column(String)
    headline: Mapped[str | None] = mapped_column(Text)
    description: Mapped[str | None] = mapped_column(Text)
    area_desc: Mapped[str | None] = mapped_column(Text)
    sender_name: Mapped[str | None] = mapped_column(String)

    sent: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    effective: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    expires: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true())

    # Warnings usually ship with a polygon. Watches often don't (they reference
    # UGC zones instead), so geometry is nullable.
    geom = mapped_column(Geometry("GEOMETRY", srid=4326), nullable=True)


class Zone(Base):
    """A county boundary from the NWS zones API, cached so we only fetch it once."""

    __tablename__ = "zones"

    # NWS county code, e.g. "ALC125"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str | None] = mapped_column(String)   # e.g. "Tuscaloosa"
    state: Mapped[str | None] = mapped_column(String)  # e.g. "AL"
    geom = mapped_column(Geometry("GEOMETRY", srid=4326), nullable=False)


class Tornado(Base):
    """One tornado from the SPC historical archive (1950 onward)."""

    __tablename__ = "tornadoes"

    id: Mapped[int] = mapped_column(primary_key=True)  # our own counter; SPC's id repeats

    occurred_on: Mapped[date] = mapped_column(Date)
    year: Mapped[int] = mapped_column(SmallInteger, index=True)
    month: Mapped[int] = mapped_column(SmallInteger)
    hour: Mapped[int | None] = mapped_column(SmallInteger)  # 0-23, Central Standard Time (SPC's tz=3)

    state: Mapped[str] = mapped_column(String(2), index=True)

    magnitude: Mapped[int | None] = mapped_column(SmallInteger, index=True)  # F/EF 0-5; None = unknown
    rating_estimated: Mapped[bool] = mapped_column(Boolean, default=False)

    injuries: Mapped[int] = mapped_column(Integer, default=0)
    fatalities: Mapped[int] = mapped_column(Integer, default=0)
    length_miles: Mapped[float] = mapped_column(Float)
    width_yards: Mapped[int] = mapped_column(Integer)
    states_crossed: Mapped[int] = mapped_column(SmallInteger, default=1)

    # The path as a line from start to end. When the end point is unknown, this is
    # just the start point, and has_end_point is False.
    track = mapped_column(Geometry("GEOMETRY", srid=4326), nullable=False)
    has_end_point: Mapped[bool] = mapped_column(Boolean, default=True)

    # The town the tornado is named after (see towns.py). Usually worked out from the
    # track, an estimate shown as "near ..."; place_known is True when it's the name the
    # tornado is actually known by, from data/famous_tornadoes.csv. None when no town is close.
    place: Mapped[str | None] = mapped_column(String)
    place_state: Mapped[str | None] = mapped_column(String(2))
    place_known: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())


class Town(Base):
    """A US town or city from GeoNames, used to name tornadoes."""

    __tablename__ = "towns"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String)
    state: Mapped[str] = mapped_column(String(2))
    population: Mapped[int] = mapped_column(Integer)
    # Geography (not Geometry) so distances come out in meters, not degrees
    geog = mapped_column(Geography("POINT", srid=4326), nullable=False)
