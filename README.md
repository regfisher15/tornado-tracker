# Tornado Tracker

[![CI](https://github.com/regfisher15/tornado-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/regfisher15/tornado-tracker/actions/workflows/ci.yml)

**Live demo:** https://tornado-tracker-production.up.railway.app/

A full-stack, real-time severe weather dashboard. It ingests active alerts from the
National Weather Service, stores them in PostGIS, and shows them on a live map. It also
holds NOAA's historical tornado archive (1950 to 2025) for analysis.

**Stack:** FastAPI · SQLAlchemy + GeoAlchemy2 · PostgreSQL/PostGIS · React (Vite) · Leaflet · WebSockets · Docker · GitHub Actions · Railway

## Features

- **Live alerts on a map.** Active NWS alerts are pulled every 60 seconds, stored in PostGIS, and drawn as color-coded polygons.
- **Real-time push.** The server sends new alerts to every open browser over a WebSocket right after each NWS check, with automatic reconnect if the connection drops.
- **Tracked alert types:** Tornado Warning, Tornado Watch, Severe Thunderstorm Warning, Severe Thunderstorm Watch, and Flash Flood Warning.
- **Severity-aware display.** The sidebar lists the most urgent alerts first. On the map, warnings are drawn with thick solid outlines and watches with thin dashed ones, and warnings are layered on top of watches.
- **Accurate active list.** When the NWS replaces or cancels an alert, the old version is hidden instead of lingering on the map until it expires.
- **Shapes for watches.** The NWS issues watches as lists of counties with no outline. The app looks up each county's shape, caches it, and merges them into one polygon.
- **Filter by alert type** with checkboxes and a live count for each type.
- **Alerts near me.** Uses your browser's location to find alerts within a chosen radius, sorted nearest first, and flies the map to your position.
- **Historical tornado archive.** Loads NOAA's SPC archive (73,458 tornadoes, 1950 to 2025) into PostGIS as start-to-end tracks, ready for mapping and analysis.
- **Tested and CI-checked.** Unit, API, WebSocket, and data-loader tests run against a real PostGIS database on every push.
- **Deployed.** Runs around the clock on Railway, so alerts are collected continuously.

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

To load the historical tornado data, see [Historical tornado data](#historical-tornado-data).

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
| `WS /ws/alerts` | Sends the current alerts as soon as you connect, then pushes the updated alerts after each NWS check. |

## Architecture

```
NWS alerts API ──(poll every 60s)──> ingest.py ──upsert──> PostGIS (alerts)
                                         ▲  │                     │
NWS zones API ──(county shapes)──────────┘  │                     │
                                            │ after each poll     │
                                            ▼                     │
                                      live.py (connection manager)│
                                            │                     │
                      FastAPI  /api/alerts, /api/alerts/near <────┘
                          │  /ws/alerts
                          ▼
          React + Leaflet (live updates over a WebSocket)

SPC tornado archive (CSV) ──(history.py loader)──> PostGIS (tornadoes)
```

| Path | Purpose |
| --- | --- |
| `backend/app/nws.py` | NWS client, `parse_alert`, county lookups |
| `backend/app/ingest.py` | Upsert logic, county-shape filling, hiding alerts the NWS dropped, background polling loop |
| `backend/app/live.py` | WebSocket connection manager that broadcasts alerts to every connected browser |
| `backend/app/history.py` | Parses and loads the SPC tornado archive into the `tornadoes` table |
| `backend/app/models.py` | `Alert`, `Zone`, and `Tornado` tables with PostGIS geometry columns |
| `backend/app/main.py` | FastAPI app, REST and WebSocket endpoints, serves the built frontend in production |
| `backend/data/` | The SPC tornado archive CSV |
| `backend/tests/` | pytest suite (unit, API, WebSocket, and loader tests) |
| `frontend/src/App.jsx` | Page layout; owns filter state |
| `frontend/src/alertStyles.js` | Alert colors, labels, and severity order |
| `frontend/src/hooks/` | `useAlerts` (WebSocket feed of all alerts), `useNearMe` (geolocation and nearby alerts) |
| `frontend/src/components/` | `AlertItem`, `FilterList`, `NearMePanel`, `FlyToLocation` |
| `Dockerfile` | Production image: builds the React app, then serves it from FastAPI |
| `docker-compose.yml` | Local development: database, backend, and Vite dev server |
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
- `test_ingest.py`: building watch shapes from county polygons, and hiding alerts the NWS dropped
- `test_api.py`: the real API and the WebSocket snapshot against the test database
- `test_live.py`: the WebSocket connection manager, including dropping dead connections
- `test_history.py`: parsing SPC rows and loading the tornado archive

GitHub Actions runs the same tests, plus a frontend build, on every push.

## Historical tornado data

The tornado history comes from the NOAA Storm Prediction Center's archive, which covers
1950 onward. The CSV ships with the repo at `backend/data/1950-2025_actual_tornadoes.csv`.
Load it with this command (it replaces the contents of the `tornadoes` table):

```bash
docker compose exec backend python -m app.history data/1950-2025_actual_tornadoes.csv
```

To refresh the data, download the newest "actual tornadoes" CSV from
https://www.spc.noaa.gov/wcm/, put it in `backend/data/`, and run the command again
with the new file name.

To load a deployed database, run the same command with `-e DATABASE_URL=...` pointing at
it. Turn on the database's TCP proxy temporarily, then remove it afterward.

### Town names

The archive has no town names, so each tornado is named after a town near its track:
the most populous town within 5 miles of the track, or else the closest town within
25 miles. It's an estimate (the tracks are straight lines), so the page shows it as
"near ...". The towns come from [GeoNames](https://www.geonames.org/) (CC BY 4.0, credited
on the map) and ship with the repo at `backend/data/us_towns.csv`. The app loads them by
itself on startup whenever the `towns` table is empty (in the background, so the site is
up right away and the names appear a minute later), so a new database, including the
deployed one, needs no manual step. To reload them by hand, for example after editing
the CSVs:

```bash
docker compose exec backend python -m app.towns data/us_towns.csv
```

The rule gets some famous tornadoes wrong: on a long path the biggest town isn't always
the one the tornado is known for (Xenia, not Beavercreek), and some places are too small
or unincorporated to be in the town list (Beauregard, Picher). `backend/data/famous_tornadoes.csv`
gives those their real names, which the page shows without "near". Each row is matched to
one tornado by date, state, rating, deaths, and injuries; the loader prints a warning for
any row that no longer matches (for example, if a newer archive revises an injury count).

Reloading the tornadoes later works out the names again automatically. To refresh the
towns, download `cities500.zip` from https://download.geonames.org/export/dump/ and run
`python scripts/extract_towns.py path/to/cities500.zip data/us_towns.csv`.

Notes on the data:

- Older tornadoes use the original F scale, and many recent ones have no rating yet.
  Unrated tornadoes are stored as empty, not as a number.
- Each track is a straight line from the start to the end point. About half of the
  records have no usable end point (all of the older ones without one, plus very short
  tornadoes), and those are stored as a single point.
- The SPC's own record numbers repeat from year to year, so the table uses its own ID.

## Deployment

The app runs on [Railway](https://railway.com/) as two services:

- **App:** built from the root `Dockerfile`. A multi-stage build compiles the React app,
  and FastAPI serves the result alongside `/api` and `/ws`, so the page, API, and
  WebSocket share one address (no CORS or proxy needed in production).
- **Database:** a PostGIS container with a persistent volume, reached over Railway's
  private network.

Configuration comes from environment variables: `DATABASE_URL` and `NWS_USER_AGENT`.

## Design notes

- **Polling inside the API process** keeps things simple. The tradeoff is that
  running multiple API replicas would poll multiple times, so a separate ingestion
  worker would be the next step at scale.
- **The poller is decoupled from the WebSocket layer.** `poll_forever` takes an
  `on_update` callback instead of importing the web app, which avoids a circular
  import and makes it easy to test.
- **The server broadcasts the full current list after each poll**, not a diff. It's
  simple and cheap at this data size. Sending only when something changed would be an
  easy refinement.
- **The NWS feed decides what's active.** When a warning is updated, the NWS publishes a
  new alert and drops the old one from its active feed. After each successful poll, any
  stored alert missing from the feed is marked inactive instead of waiting for its
  expiration time. If the NWS can't be reached, nothing changes, so the last-known
  alerts stay visible.
- **`ends` is preferred over `expires`** because NWS `expires` is when the message
  expires, which can be later than when the threat actually ends.
- **Watches get shapes from counties.** Watches have no polygon in the alert feed.
  On ingest, their county codes (UGC) are looked up in the NWS zones API, cached in
  the `zones` table, and merged into one shape with PostGIS `ST_Union`. Each county
  is fetched only once.
- **Near-me uses `geography`, not `geometry`,** so distances and radii are in real
  meters on the curved earth.
- **Alerts are never deleted.** Replaced and expired alerts are kept but hidden, so the
  table grows into an archive of every tracked alert. A retention policy would be a
  future improvement.
- **Tables are created on startup, and new columns are added by hand.** `create_all`
  never alters an existing table, so `init_db` adds new columns with
  `ADD COLUMN IF NOT EXISTS`. This is a stopgap, and Alembic migrations would be the
  proper next step.

## Planned

- History API and dashboard: filter tornado tracks by year, rating, and state, with
  charts for yearly, seasonal, and regional trends
- Analysis on top of the archive, such as trends by region and a county-level risk estimate
- Filter alerts by state
- Only broadcast over the WebSocket when alerts actually change
- A retention or archiving policy for old alerts
- Database backups

## Data sources

- [NWS Alerts API](https://www.weather.gov/documentation/services-web-api)
- [NOAA SPC historical tornado data](https://www.spc.noaa.gov/wcm/)