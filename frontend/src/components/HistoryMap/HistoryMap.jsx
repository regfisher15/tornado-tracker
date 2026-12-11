import { MapContainer, GeoJSON } from "react-leaflet";
import { circleMarker } from "leaflet";
import { feature } from "topojson-client";
import usTopology from "us-atlas/states-10m.json";
import { styleForRating } from "../../ratingStyles";
import "./HistoryMap.css";

// Convert the compact TopoJSON into GeoJSON once, when the file loads
const STATES_GEOJSON = feature(usTopology, usTopology.objects.states);

const STATE_STYLE = {
  color: "#ffffff",
  weight: 0.75,
  fillColor: "#101419",
  fillOpacity: 1,
};

const HistoryMap = ({ tracks }) => {
  return (
    <MapContainer
      center={[38, -96]}
      zoom={4}
      minZoom={3}
      maxZoom={8}
      className="history-map"
    >
      <GeoJSON data={STATES_GEOJSON} style={STATE_STYLE} />

      {tracks && (
        <GeoJSON
          key={tracks.version}
          data={{
            type: "FeatureCollection",
            features: [...tracks.features].reverse(),
          }}
          style={(f) => ({
            ...styleForRating(f.properties.magnitude),
            fillOpacity: 0.8,
          })}
          pointToLayer={(f, latlng) => circleMarker(latlng, { radius: 3 })}
        />
      )}
    </MapContainer>
  );
};

export default HistoryMap;