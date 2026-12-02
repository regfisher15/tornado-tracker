export async function fetchAlerts() {
  const res = await fetch("/api/alerts");
  if (!res.ok) throw new Error(`Alerts request failed: ${res.status}`);
  return res.json();
}

export async function fetchAlertsNear(lat, lon, radiusMiles) {
  const res = await fetch(`/api/alerts/near?lat=${lat}&lon=${lon}&radius_miles=${radiusMiles}`);

  if (!res.ok) {
    throw new Error()
  }
  return res.json();
}