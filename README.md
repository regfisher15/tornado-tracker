# Tornado Tracker

[![CI](https://github.com/regfisher15/tornado-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/regfisher15/tornado-tracker/actions/workflows/ci.yml)

A full-stack, real-time severe weather dashboard. It ingests active alerts from the
National Weather Service, stores them in PostGIS, and shows them on a live map.

**Stack:** FastAPI · SQLAlchemy + GeoAlchemy2 · PostgreSQL/PostGIS · React (Vite) · Leaflet · Docker Compose · GitHub Actions

## Features

- **Live alerts on a map.** Active NWS alerts are pulled every 60 seconds, stored in PostGIS, and drawn as color-coded polygons.
- **Tracked alert types:** Tornado Warning, Tornado Watch, Severe Thunderstorm Warning, Severe Thunderstorm Watch, and Flash Flood Warning.
- **Shapes for watches.** The NWS issues watches as lists of counties with no outline. The app looks up each county's shape, caches it, and merges them into one polygon.
- **Filter by alert type** with checkboxes and a live count for each type.
- **Alerts near me.** Uses your browser's location to find alerts within a chosen radius, sorted nearest first, and flies the map to your position.
- **Auto-refresh.** The map and sidebar update on their own every 30 seconds.
- **Tested and CI-checked.** Unit and API tests run against a real PostGIS database on every push.

## Quick start

```bash
cp .env.example .env        # put your real contact info in NWS_USER_AGENT
docker compose up --build
```

- Frontend: http://localhost:5173
- API docs: http://localhost:8000/docs
- All active alerts (GeoJSON): http://localhost:8000/api/alerts
- Alerts near a point: http://localhost:8000/api/alerts/near?lat=33.5&lon=-86.8&radius_miles=25

If there is no severe weather right now the map will be empty. That's a good problem
to have. To see data anyway, temporarily add more event types to `TRACKED_EVENTS`
in `backend/app/nws.py` (e.g. `"Flood Warning"`, `"Winter Storm Warning"`).

**Windows note:** file changes inside Docker bind mounts are not detected automatically,
so the Vite dev server and the backend reloader are configured to use polling.

### Running without Docker

```bash
# Postgres with PostGIS must be running; set DATABASE_URL accordingly
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload

cd frontend && npm install && npm run dev
```

## API

| Endpoint | Description |
| --- | --- |
| `GET /api/health` | Health check |
| `GET /api/alerts` | Active alerts as GeoJSON. Optional `event` filter. |
| `GET /api/alerts/near` | Active alerts within `radius_miles` (default 25, max 250) of `lat`/`lon`, nearest first, with `distance_miles` on each. |

## Architecture

```
NWS alerts API ──(poll every 60s)──> ingest.py ──upsert──> PostGIS (alerts)
                                         ▲                      │
NWS zones API ──(county shapes)──────────┘                      │
                                                                │
                      FastAPI  /api/alerts, /api/alerts/near <──┘  (ST_AsGeoJSON)
                                   │
                    React + Leaflet (refetch every 30s)
```

| Path | Purpose |
| --- | --- |
| `backend/app/nws.py` | NWS client, `parse_alert`, county lookups |
| `backend/app/ingest.py` | Upsert logic, county-shape filling, background polling loop |
| `backend/app/models.py` | `Alert` and `Zone` tables with PostGIS geometry columns |
| `backend/app/main.py` | FastAPI app and endpoints |
| `backend/tests/` | pytest suite (unit tests and API tests) |
| `frontend/src/App.jsx` | Page layout; owns filter state |
| `frontend/src/hooks/` | `useAlerts` (all alerts), `useNearMe` (geolocation and nearby alerts) |
| `frontend/src/components/` | `AlertItem`, `FilterList`, `NearMePanel`, `FlyToLocation` |
| `.github/workflows/ci.yml` | CI: backend tests and frontend build |

## Tests

The API tests use a real PostGIS database, kept separate from your dev data. The test
suite refuses to run unless `DATABASE_URL` points at a database whose name ends in `_test`.

```bash
# one-time: create the test database
docker compose exec db psql -U tornado -c "CREATE DATABASE tornado_test;"

# run the tests
docker compose exec -e DATABASE_URL=postgresql+psycopg2://tornado:tornado@db:5432/tornado_test backend pytest
```

- `test_nws.py`: parsing and fetching, with pretend NWS responses (no internet needed)
- `test_ingest.py`: building watch shapes from county polygons
- `test_api.py`: the real API against the test database

GitHub Actions runs the same tests, plus a frontend build, on every push.

## Design notes

- **Polling inside the API process** keeps things simple. The tradeoff is that
  running multiple API replicas would poll multiple times, so a separate ingestion
  worker would be the next step at scale.
- **`ends` is preferred over `expires`** because NWS `expires` is when the message
  expires, which can be later than when the threat actually ends.
- **Watches get shapes from counties.** Watches have no polygon in the alert feed.
  On ingest, their county codes (UGC) are looked up in the NWS zones API, cached in
  the `zones` table, and merged into one shape with PostGIS `ST_Union`. Each county
  is fetched only once.
- **Near-me uses `geography`, not `geometry`,** so distances and radii are in real
  meters on the curved earth.
- **Alerts are never deleted.** The API filters out expired ones. A retention
  policy would be a future improvement.
- **Tables are created on startup** for simplicity. Alembic migrations would be
  the next step once the schema starts changing.

## Planned

- WebSocket push instead of polling
- Filter by state
- Historical SPC tornado tracks, with analysis by year, region, and EF rating
- Deployment with a managed PostGIS database

## Data sources

- [NWS Alerts API](https://www.weather.gov/documentation/services-web-api)
- [NOAA SPC historical tornado data](https://www.spc.noaa.gov/gis/svrgis/)