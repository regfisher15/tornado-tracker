import os

# Must be set before the app is imported, because settings are read at import time.
# This stops the background poller from calling NWS during tests.
os.environ["ENABLE_POLLING"] = "false"
os.environ["AUTO_LOAD_TOWNS"] = "false"  # tests add their own towns

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.config import settings
from app.db import SessionLocal, init_db
from app.main import app


@pytest.fixture
def db():
    """A session on the test database, with empty tables."""
    if not settings.database_url.endswith("_test"):
        pytest.fail("Refusing to run: DATABASE_URL must point at a database ending in _test")

    init_db()  # make sure the tables exist
    with SessionLocal() as session:
        session.execute(text("TRUNCATE alerts, zones, tornadoes, towns"))
        session.commit()
        yield session


@pytest.fixture
def client(db):
    """A test client for the API, on top of the clean test database."""
    with TestClient(app) as test_client:
        yield test_client