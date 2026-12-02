"""Thin client for the National Weather Service alerts API.

Docs: https://www.weather.gov/documentation/services-web-api
"""

from datetime import datetime
from typing import Any

import httpx

from .config import settings

NWS_ALERTS_URL = "https://api.weather.gov/alerts/active"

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
    }


# fetches alerts from NWS
def fetch_active_alerts(events: list[str] | None = None) -> list[dict[str, Any]]:
    headers = {
        "User-Agent": settings.nws_user_agent,
        "Accept": "application/geo+json",
    }
    params = {"event": ",".join(events or TRACKED_EVENTS)}
    with httpx.Client(timeout=20, headers=headers) as client:
        resp = client.get(NWS_ALERTS_URL, params=params)
        resp.raise_for_status()
        features = resp.json().get("features", [])

    parsed = (parse_alert(f) for f in features)
    return [p for p in parsed if p is not None]
