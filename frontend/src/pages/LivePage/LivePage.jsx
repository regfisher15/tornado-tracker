import { useEffect, useState } from "react";
import { MapContainer, TileLayer, GeoJSON, CircleMarker } from "react-leaflet";
import { EVENT_STYLES, styleFor, labelFor, rankFor, isWatch } from "../../alertStyles";

import useAlerts from "../../hooks/useAlerts";
import useNearMe from "../../hooks/useNearMe";
import AlertItem from "../../components/AlertItem/AlertItem.jsx";
import FilterList from "../../components/FilterList/FilterList.jsx";
import NearMePanel from "../../components/NearMePanel/NearMePanel";
import FlyToLocation from "../../components/FlyToLocation/FlyToLocation.jsx";
import GlowFilter from "../../components/GlowFilter/GlowFilter.jsx";
import "./LivePage.css";


const LivePage = () => {
  const { data, connected, updatedAt } = useAlerts();
  const { me, nearby, locError, radiusMiles, locate, clear } = useNearMe();
  const [hidden, setHidden] = useState(new Set());

  // add or remove events for filter list
  const toggle = (event) =>
    setHidden((prev) => {
      const updated = new Set(prev);
      if (updated.has(event)) updated.delete(event);
      else updated.add(event);
      return updated;
    })

  // dictionary for number of each event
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

  const sorted = [...visible].sort(
    (a, b) => rankFor(a.properties.event) - rankFor(b.properties.event)
  );

  const mapFeatures = [...withGeometry].sort(
    (a, b) => rankFor(b.properties.event) - rankFor(a.properties.event)
  );

  return (
    <div className="layout">
      <GlowFilter id="alert-glow" blur={3} />
      <aside className="sidebar">
        <h1>Tornado Tracker</h1>
        <p className="muted">
          showing {visible.length} of {data.features.length} active alert
          {data.features.length === 1 ? "" : "s"}
          {updatedAt && ` · updated ${updatedAt.toLocaleTimeString()}`}
        </p>
        <p className={connected ? "live" : "error"}>
          {connected ? "● Live" : "○ Reconnecting…"}
        </p>

        <NearMePanel 
          me={me}
          nearby={nearby}
          locError={locError}
          radiusMiles={radiusMiles}
          onLocate={locate}
          onClear={clear}
        />

        {/* filter checkboxes */}
        <FilterList 
          eventTypes={eventTypes}
          counts={counts}
          hidden={hidden}
          onToggle={toggle}
        />

        {/* main alerts list */}
        <ul className="alert-list">
          {sorted.map((f) => (
            <AlertItem 
              key={f.id}
              event={f.properties.event}
              area={f.properties.area_desc}
              expires={f.properties.expires}
            />
          ))}
        </ul>
      </aside>

      <MapContainer center={[34.0, -87.0]} zoom={6} className="map">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />


        <FlyToLocation position={me}/>
        {/* key forces react-leaflet to redraw when the data changes */}
        <GeoJSON
          key={mapFeatures.map((f) => f.id).join("|")}
          data={{ type: "FeatureCollection", features: mapFeatures }}
          style={(feature) => {
            const event = feature.properties.event;
            const watch = isWatch(event);
            return {
              color: styleFor(event),
              weight: watch ? 2 : 3,
              dashArray: watch ? "6 6" : undefined,
              fillOpacity: watch ? 0.12 : 0.3,
            };
          }}
          onEachFeature={(feature, layer) => {
            const p = feature.properties;
            layer.bindPopup(`<strong>${p.event}</strong><br/>${p.headline ?? ""}`);
          }}
        />

        {me && (
          <CircleMarker
            center={[me.lat, me.lon]}
            radius={8}
            pathOptions={{ color: "#e8f0ff", weight: 2, fillColor: "#4f7dff", fillOpacity: 1 }}
          />
        )}
      </MapContainer>
    </div>
  );
}

export default LivePage;
