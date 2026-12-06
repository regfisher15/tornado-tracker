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


def get_session() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session
