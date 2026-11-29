export async function fetchAlerts() {
  const res = await fetch("/api/alerts");
  if (!res.ok) throw new Error(`Alerts request failed: ${res.status}`);
  return res.json();
}
