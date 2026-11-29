# Tornado Tracker

A full-stack, real-time severe weather dashboard. It ingests active alerts from the
National Weather Service, stores them in PostGIS, and shows them on a live map.

**Stack:** FastAPI · SQLAlchemy + GeoAlchemy2 · PostgreSQL/PostGIS · React (Vite) · Leaflet

## Quick start

```bash
cp .env.example .env        # put your real contact info in NWS_USER_AGENT
docker compose up --build
```

- Frontend: http://localhost:5173
- API docs: http://localhost:8000/docs
- Alerts as GeoJSON: http://localhost:8000/api/alerts

If there is no severe weather right now the map will be empty. That's a good problem
to have. To see data anyway, temporarily add more event types to `TRACKED_EVENTS`
in `backend/app/nws.py` (e.g. `"Flood Warning"`, `"Winter Storm Warning"`).

### Running without Docker

```bash
# Postgres with PostGIS must be running; set DATABASE_URL accordingly
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload

cd frontend && npm install && npm run dev
```

### Tests

```bash
cd backend && pytest
```

## Architecture

```
NWS API ──(poll every 60s)──> ingest.py ──upsert──> PostGIS (alerts)
                                                        │
                              FastAPI  /api/alerts  <───┘  (ST_AsGeoJSON)
                                   │
                    React + Leaflet (refetch every 30s)
```

| Path | Purpose |
| --- | --- |
| `backend/app/nws.py` | NWS client and `parse_alert` (pure, unit-tested) |
| `backend/app/ingest.py` | Upsert logic and the background polling loop |
| `backend/app/models.py` | `Alert` table with a PostGIS geometry column |
| `backend/app/main.py` | FastAPI app, lifespan hook that starts polling, `/api/alerts` |
| `frontend/src/App.jsx` | Map, legend, and alert list |

## Design notes

- **Polling inside the API process** keeps the MVP simple. The tradeoff is that
  running multiple API replicas would poll multiple times. Moving ingestion to its
  own worker is on the roadmap.
- **`ends` is preferred over `expires`** because NWS `expires` is when the message
  expires, which can be later than when the threat actually ends.
- **Geometry is nullable.** Watches are frequently issued by zone, not polygon, so
  they have no geometry in the alert feed. Resolving zones to polygons is a roadmap item.
- **Tables are created on startup** for speed. Switch to Alembic before the schema
  starts changing.

## Roadmap

**Week 1: working MVP (this scaffold)**
- [ ] Run it, confirm alerts show up during an active weather day
- [ ] Add a CI workflow (pytest + frontend build)
- [ ] Add an API test using FastAPI's `TestClient` against a test database

**Week 2: make it feel live and useful**
- [ ] Replace frontend polling with a WebSocket (or Server-Sent Events) push
- [ ] Filter by event type and by state
- [ ] "Alerts near me" using browser geolocation and `ST_DWithin`
- [ ] Resolve watch zones to polygons using the NWS zones endpoint

**Week 3: historical data and geospatial analysis**
- [ ] Load NOAA SPC tornado tracks (1950 to present) into PostGIS
- [ ] Map layer for historical tracks, filterable by year and EF rating
- [ ] Endpoint for tornadoes per county and per year

**Week 4: the data science layer**
- [ ] Seasonal and regional trend analysis (monthly counts, EF distribution)
- [ ] Track clustering, e.g. dominant storm paths across the Southeast
- [ ] Simple risk model per county, served from the API and shown as a heatmap

**Week 5: production polish**
- [ ] Alembic migrations and a separate ingestion worker
- [ ] Deploy (Fly.io, Railway, or Render) with a managed PostGIS database
- [ ] Observability: structured logs and an ingestion-lag metric
- [ ] Write up two design decisions and put screenshots in this README

## Data sources

- [NWS Alerts API](https://www.weather.gov/documentation/services-web-api)
- [NOAA SPC historical tornado data](https://www.spc.noaa.gov/gis/svrgis/)
