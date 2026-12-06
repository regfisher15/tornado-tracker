from datetime import datetime

from geoalchemy2 import Geometry
from sqlalchemy import Boolean, DateTime, String, Text, true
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
