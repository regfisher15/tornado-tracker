import httpx

from app.nws import county_codes, fetch_active_alerts, fetch_counties, parse_alert, parse_county

SAMPLE = {
    "id": "https://api.weather.gov/alerts/urn:oid:2.49.0.1.840.0.abc",
    "type": "Feature",
    "geometry": {
        "type": "Polygon",
        "coordinates": [[[-86.8, 33.2], [-86.5, 33.2], [-86.5, 33.5], [-86.8, 33.2]]],
    },
    "properties": {
        "id": "urn:oid:2.49.0.1.840.0.abc",
        "event": "Tornado Warning",
        "severity": "Extreme",
        "urgency": "Immediate",
        "certainty": "Observed",
        "headline": "Tornado Warning issued for Shelby County",
        "areaDesc": "Shelby, AL",
        "sent": "2026-11-28T10:00:00-06:00",
        "effective": "2026-11-28T10:00:00-06:00",
        "expires": "2026-11-28T10:45:00-06:00",
        "ends": None,
    },
}


def test_parse_alert_maps_core_fields():
    row = parse_alert(SAMPLE)
    assert row is not None
    assert row["id"] == "urn:oid:2.49.0.1.840.0.abc"
    assert row["event"] == "Tornado Warning"
    assert row["area_desc"] == "Shelby, AL"
    assert row["expires"].hour == 10 and row["expires"].minute == 45
    assert row["geometry"]["type"] == "Polygon"


def test_parse_alert_prefers_ends_over_expires():
    feature = {**SAMPLE, "properties": {**SAMPLE["properties"], "ends": "2026-11-28T10:30:00-06:00"}}
    row = parse_alert(feature)
    assert row["expires"].minute == 30


def test_parse_alert_allows_missing_geometry():
    row = parse_alert({**SAMPLE, "geometry": None})
    assert row is not None and row["geometry"] is None


def test_parse_alert_skips_malformed_features():
    assert parse_alert({"properties": {}}) is None


def test_parse_alert_keeps_ugc_codes():
    feature = {**SAMPLE, "properties": {**SAMPLE["properties"], "geocode": {"UGC": ["ALC073", "ALZ015"]}}}
    assert parse_alert(feature)["ugc"] == ["ALC073", "ALZ015"]


def test_parse_alert_ugc_defaults_to_empty_list():
    assert parse_alert(SAMPLE)["ugc"] == []


def test_county_codes_keeps_only_counties():
    assert county_codes(["ALC073", "ALZ015", "ALC125"]) == ["ALC073", "ALC125"]


COUNTY = {
    "type": "Feature",
    "geometry": {
        "type": "Polygon",
        "coordinates": [[[-87.5, 33.6], [-87.3, 33.6], [-87.3, 33.4], [-87.5, 33.6]]],
    },
    "properties": {"id": "ALC125", "type": "county", "name": "Tuscaloosa", "state": "AL"},
}


def test_parse_county_maps_fields():
    county = parse_county(COUNTY)
    assert county["id"] == "ALC125"
    assert county["name"] == "Tuscaloosa"
    assert county["state"] == "AL"
    assert county["geometry"]["type"] == "Polygon"


def test_parse_county_without_geometry_is_none():
    assert parse_county({**COUNTY, "geometry": None}) is None


def test_parse_county_without_id_is_none():
    assert parse_county({"geometry": COUNTY["geometry"], "properties": {}}) is None


def test_fetch_active_alerts_parses_response(monkeypatch):
    def fake_get(self, url, **kwargs):
        body = {"features": [SAMPLE, {"properties": {}}]}  # second one is malformed
        return httpx.Response(200, json=body, request=httpx.Request("GET", url))

    monkeypatch.setattr(httpx.Client, "get", fake_get)

    alerts = fetch_active_alerts()
    assert [a["event"] for a in alerts] == ["Tornado Warning"]


def test_fetch_counties_skips_failed_counties(monkeypatch):
    def fake_get(self, url, **kwargs):
        request = httpx.Request("GET", url)
        if url.endswith("ALCBAD"):
            return httpx.Response(404, request=request)
        return httpx.Response(200, json=COUNTY, request=request)

    monkeypatch.setattr(httpx.Client, "get", fake_get)

    counties = fetch_counties(["ALC125", "ALCBAD"])
    assert [c["id"] for c in counties] == ["ALC125"]