import { useEffect, useState } from "react";
import { MapContainer, TileLayer, GeoJSON, CircleMarker } from "react-leaflet";
import { fetchAlerts, fetchAlertsNear } from "./api";

const REFRESH_MS = 30_000;
const NEAR_RADIUS_MILES = 100;

const EVENT_STYLES = {
  "Tornado Warning": { color: "#d62828", label: "Tornado Warning" },
  "Tornado Watch": { color: "#f4a100", label: "Tornado Watch" },
  "Severe Thunderstorm Warning": { color: "#7b2cbf", label: "T-Storm Warning" },
  "Severe Thunderstorm Watch": { color: "#3a86ff", label: "T-Storm Watch" },
};

const styleFor = (event) => EVENT_STYLES[event]?.color ?? "#555";
const labelFor = (event) => EVENT_STYLES[event]?.label ?? event;

export default function App() {
  const [data, setData] = useState({ type: "FeatureCollection", features: [] });
  const [error, setError] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null); 
  const [hidden, setHidden] = useState(new Set());
  const [me, setMe] = useState(null); // user lat and lon
  const [nearby, setNearby] = useState(null); // nearby alerts
  const [locError, setLocError] = useState(null);

  // get the alerts and keep fetching every 30 secs
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const next = await fetchAlerts();
        if (!cancelled) {
          setData(next);
          setUpdatedAt(new Date());
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      }
    };
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  // add or remove events based on previous toggle
  const toggle = (event) =>
    setHidden((prev) => {
      const updated = new Set(prev);
      if (updated.has(event)) updated.delete(event);
      else updated.add(event);
      return updated;
    })

  // num of each event
  const counts = {};
  for (const f of data.features) {
    const event = f.properties.event;
    counts[event] = (counts[event] ?? 0) + 1
  }

  const eventTypes = [
    ...Object.keys(EVENT_STYLES),
    ...Object.keys(counts).filter((e) => !(e in EVENT_STYLES)).sort(),
  ];

  const visible = data.features.filter((f) => !hidden.has(f.properties.event));
  const withGeometry = visible.filter((f) => f.geometry);

  // get user's location
  const locate = () => {
    if (!navigator.geolocation) {
      setLocError("Your browser doesn't support location.");
      return;
    }
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const result = await fetchAlertsNear(latitude, longitude, NEAR_RADIUS_MILES);
          setMe({ lat: latitude, lon: longitude });
          setNearby(result);
        } catch (e) {
          setLocError(e.message);
        }
      },
      () => setLocError("Couldn't get your location. Check your browser's permission."),
    );
  };

  const clearLocation = () => {
    setMe(null);
    setNearby(null);
    setLocError(null);
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <h1>Tornado Tracker</h1>
        <p className="muted">
          showing {visible.length} of {data.features.length} active alert
          {data.features.length === 1 ? "" : "s"}
          {updatedAt && ` · updated ${updatedAt.toLocaleTimeString()}`}
        </p>
        {error && <p className="error">{error}</p>}

        <div className="near-me">
          <button onClick={locate}>Use my location</button>
          {me && <button className="link" onClick={clearLocation}>Clear</button>}
          {locError && <p className="error">{locError}</p>}

          {nearby && (
            <>
              <p className="muted">
                {nearby.features.length === 0
                  ? `No active alerts within ${NEAR_RADIUS_MILES} miles.`
                  : `${nearby.features.length} alert${nearby.features.length === 1 ? "" : "s"} within ${NEAR_RADIUS_MILES} miles`}
              </p>
              <ul className="alert-list">
                {nearby.features.map((f) => (
                  <li key={f.id} style={{ borderLeftColor: styleFor(f.properties.event) }}>
                    <strong>{f.properties.event}</strong>
                    <div className="muted">
                      {f.properties.distance_miles === 0
                        ? "You are inside this alert area"
                        : `${f.properties.distance_miles} miles away`}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <ul className="legend">
          {eventTypes.map((event) => (
            <li key={event}>
              <label>
                <input
                  type="checkbox"
                  checked={!hidden.has(event)}
                  onChange={() => toggle(event)}
                />
                <span className="swatch" style={{ background: styleFor(event) }} />
                {labelFor(event)} ({counts[event] ?? 0})
              </label>
            </li>
          ))}
        </ul>

        <ul className="alert-list">
          {data.features.map((f) => (
            <li key={f.id} style={{ borderLeftColor: styleFor(f.properties.event) }}>
              <strong>{f.properties.event}</strong>
              <div>{f.properties.area_desc}</div>
              {f.properties.expires && (
                <div className="muted">
                  until {new Date(f.properties.expires).toLocaleTimeString()}
                </div>
              )}
            </li>
          ))}
        </ul>
      </aside>

      <MapContainer center={[34.0, -87.0]} zoom={6} className="map">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {/* key forces react-leaflet to redraw when the data changes */}
        <GeoJSON
          key={withGeometry.map((f) => f.id).join("|")}
          data={{ type: "FeatureCollection", features: withGeometry }}
          style={(feature) => ({
            color: styleFor(feature.properties.event),
            weight: 2,
            fillOpacity: 0.25,
          })}
          onEachFeature={(feature, layer) => {
            const p = feature.properties;
            layer.bindPopup(`<strong>${p.event}</strong><br/>${p.headline ?? ""}`);
          }}
        />

        {me && (
          <CircleMarker
            center={[me.lat, me.lon]}
            radius={8}
            pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#2563eb", fillOpacity: 1 }}
          />
        )}
      </MapContainer>
    </div>
  );
}
