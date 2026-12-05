"""Thin client for the National Weather Service alerts API.

Docs: https://www.weather.gov/documentation/services-web-api
"""

import logging
from datetime import datetime
from typing import Any

import httpx

from .config import settings

log = logging.getLogger(__name__)

NWS_ALERTS_URL = "https://api.weather.gov/alerts/active"
NWS_COUNTY_URL = "https://api.weather.gov/zones/county/{code}"

TRACKED_EVENTS = [
    "Tornado Warning",
    "Tornado Watch",
    "Severe Thunderstorm Warning",
    "Severe Thunderstorm Watch",
    "Flash Flood Warning",
]


# turns date text into python date object
def _parse_dt(value: str | None) -> datetime | None:
    if not value:
        return None
    return datetime.fromisoformat(value)

# fetches county codes for watches
def county_codes(ugc_codes: list[str]) -> list[str]:
    """Keep only county UGC codes (state + "C" + 3 digits), e.g. "ALC125".
    Zone codes have a "Z" in that spot, e.g. "ALZ015"."""
    return [c for c in ugc_codes if len(c) == 6 and c[2] == "C"]


# takes one NWS alert and returns one flat dictionary for our database
def parse_alert(feature: dict[str, Any]) -> dict[str, Any] | None:
    """Turn one NWS GeoJSON feature into a flat dict ready for the DB.

    Returns None if the feature has no usable id or event.
    """
    props = feature.get("properties") or {}
    alert_id = props.get("id") or feature.get("id")
    event = props.get("event")
    if not alert_id or not event:
        return None

    return {
        "id": alert_id,
        "event": event,
        "severity": props.get("severity"),
        "urgency": props.get("urgency"),
        "certainty": props.get("certainty"),
        "headline": props.get("headline"),
        "description": props.get("description"),
        "area_desc": props.get("areaDesc"),
        "sender_name": props.get("senderName"),
        "sent": _parse_dt(props.get("sent")),
        "effective": _parse_dt(props.get("effective")),
        # "ends" is when the hazard ends; "expires" is when the message does.
        # Prefer "ends" so the map clears as soon as the threat is over.
        "expires": _parse_dt(props.get("ends") or props.get("expires")),
        "geometry": feature.get("geometry"),  # GeoJSON dict or None
        "ugc": (props.get("geocode") or {}).get("UGC", []),
    }


def _headers() -> dict[str, str]:
    return {
        "User-Agent": settings.nws_user_agent,
        "Accept": "application/geo+json",
    }

# fetches alerts from NWS
def fetch_active_alerts(events: list[str] | None = None) -> list[dict[str, Any]]:
    params = {"event": ",".join(events or TRACKED_EVENTS)}
    with httpx.Client(timeout=20, headers=_headers()) as client:
        resp = client.get(NWS_ALERTS_URL, params=params)
        resp.raise_for_status()
        features = resp.json().get("features", [])

    parsed = (parse_alert(f) for f in features) # computer only when asked for, used, then gone (called generator)
    return [p for p in parsed if p is not None]


# fetches county and returns flat dictionary for zones table
def parse_county(feature: dict[str, Any]) -> dict[str, Any] | None:
    """Turn one NWS county zone into a dict ready for the zones table.

    Returns None if it has no id or no shape.
    """
    props = feature.get("properties") or {}
    geometry = feature.get("geometry")
    if not props.get("id") or not geometry:
        return None
    return {
        "id": props["id"],
        "name": props.get("name"),
        "state": props.get("state"),
        "geometry": geometry,
    }


# fetches all counties since watches can cover multiple counties
def fetch_counties(codes: list[str]) -> list[dict[str, Any]]:
    """Fetch several counties' boundaries, reusing one HTTP connection.

    A county that fails is skipped (and logged), so one bad code can't block the rest.
    """
    counties = []
    with httpx.Client(timeout=20, headers=_headers()) as client:
        for code in codes:
            try:
                resp = client.get(NWS_COUNTY_URL.format(code=code))
                resp.raise_for_status()
            except httpx.HTTPError:
                log.warning("Could not fetch county %s", code)
                continue
            county = parse_county(resp.json())
            if county:
                counties.append(county)
    return counties