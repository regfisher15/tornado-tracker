from collections.abc import Iterator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from .config import settings
from .models import Base

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def init_db() -> None:
    """Enable PostGIS and create tables. Swap for Alembic migrations later."""
    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))
    Base.metadata.create_all(engine)
    with engine.begin() as conn:
        conn.execute(
            text("ALTER TABLE alerts ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true")
        )
        conn.execute(
            text(
                "ALTER TABLE tornadoes ADD COLUMN IF NOT EXISTS place varchar, "
                "ADD COLUMN IF NOT EXISTS place_state varchar(2), "
                "ADD COLUMN IF NOT EXISTS place_known boolean NOT NULL DEFAULT false"
            )
        )


def get_session() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session
