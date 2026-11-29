import { useEffect, useState } from "react";
import { MapContainer, TileLayer, GeoJSON } from "react-leaflet";
import { fetchAlerts } from "./api";

const REFRESH_MS = 30_000;

const EVENT_STYLES = {
  "Tornado Warning": { color: "#d62828", label: "Tornado Warning" },
  "Tornado Watch": { color: "#f4a100", label: "Tornado Watch" },
  "Severe Thunderstorm Warning": { color: "#7b2cbf", label: "T-Storm Warning" },
  "Severe Thunderstorm Watch": { color: "#3a86ff", label: "T-Storm Watch" },
};

const styleFor = (event) => EVENT_STYLES[event]?.color ?? "#555";

export default function App() {
  const [data, setData] = useState({ type: "FeatureCollection", features: [] });
  const [error, setError] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);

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

  const withGeometry = data.features.filter((f) => f.geometry);

  return (
    <div className="layout">
      <aside className="sidebar">
        <h1>Tornado Tracker</h1>
        <p className="muted">
          {data.features.length} active alert{data.features.length === 1 ? "" : "s"}
          {updatedAt && ` · updated ${updatedAt.toLocaleTimeString()}`}
        </p>
        {error && <p className="error">{error}</p>}

        <ul className="legend">
          {Object.entries(EVENT_STYLES).map(([event, { color, label }]) => (
            <li key={event}>
              <span className="swatch" style={{ background: color }} /> {label}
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
      </MapContainer>
    </div>
  );
}
