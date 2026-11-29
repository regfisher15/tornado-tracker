from app.nws import parse_alert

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
