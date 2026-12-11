import { useEffect, useMemo, useState } from "react";
import { canvas, circleMarker, latLngBounds, point } from "leaflet";
import { MapContainer, GeoJSON, useMap, useMapEvents } from "react-leaflet";
import { feature } from "topojson-client";
import usTopology from "us-atlas/states-10m.json";
import { styleForRating } from "../../ratingStyles";
import "./HistoryMap.css";


// 0.35x when zoomed way out, 1x at zoom 6, up to 1.8x zoomed way in
const scaleForZoom = (zoom) => Math.min(1.8, Math.max(0.35, (zoom - 2) / 4));

// Round zoom to the nearest half level. With zoomSnap={0} every scroll tick gives a
// new fractional zoom; rounding means tracks are restyled only when the size visibly changes.
const roundZoom = (zoom) => Math.round(zoom * 2) / 2;

const TrackLayer = ({ tracks }) => {
  const map = useMap();
  const [zoom, setZoom] = useState(() => roundZoom(map.getZoom()));
  // React skips the re-render when the rounded zoom hasn't changed
  useMapEvents({ zoomend: () => setZoom(roundZoom(map.getZoom())) });

  // Draw strongest tornadoes last so they sit on top. Only rebuilt when new data arrives.
  const data = useMemo(
    () => ({ type: "FeatureCollection", features: [...tracks.features].reverse() }),
    [tracks]
  );

  // A new style function makes react-leaflet restyle every track, so only make one
  // when the zoom bucket changes
  const style = useMemo(() => {
    const scale = scaleForZoom(zoom);
    return (f) => {
      const base = styleForRating(f.properties.magnitude);

      // Dots: fill only. An outline adds its full width around the dot, which made
      // them look much bigger than their radius when zoomed out.
      if (f.geometry.type === "Point") {
        return {
          ...base,
          stroke: false,
          radius: Math.max(1.2, 2.5 * scale),
          fillOpacity: 0.9,
        };
      }

      return {
        ...base,
        weight: Math.max(0.5, base.weight * scale * 0.75),
      };
    };
  }, [zoom]);

  return (
    <GeoJSON
      key={tracks.version}
      data={data}
      style={style}
      // Nothing on the map is clickable yet, so skip mouse hit-testing
      interactive={false}
      pointToLayer={(f, latlng) => circleMarker(latlng, { radius: 3, interactive: false })}
    />
  );
};


// Convert the compact TopoJSON into GeoJSON once, when the file loads
const STATES_GEOJSON = feature(usTopology, usTopology.objects.states);

const STATE_STYLE = {
  color: "#ffffff",
  weight: 0.75,
  fillColor: "#101419",
  fillOpacity: 1,
};

// The western Aleutian Islands sit past the 180° line, so their longitudes are positive
// and Leaflet would draw them on the far side of the world. Shift them west instead.
const shiftWest = (coords) =>
  typeof coords[0] === "number"
    ? coords[0] > 0 ? [coords[0] - 360, coords[1]] : coords
    : coords.map(shiftWest);

const stateShape = (name, fixCoords) => {
  const shape = STATES_GEOJSON.features.find((f) => f.properties.name === name);
  if (!fixCoords) return shape;
  return { ...shape, geometry: { ...shape.geometry, coordinates: fixCoords(shape.geometry.coordinates) } };
};

const INSETS = [
  {
    state: "AK",
    label: "Alaska",
    shape: stateShape("Alaska", shiftWest),
    bounds: [[51, -188], [71.5, -129]],
    className: "history-inset--alaska",
  },
  {
    state: "HI",
    label: "Hawaii",
    shape: stateShape("Hawaii"),
    // Extra room to the north so the label doesn't sit on Kauai
    bounds: [[18.8, -160.4], [23.2, -154.7]],
    className: "history-inset--hawaii",
  },
];

// Insets are fixed pictures: no panning, zooming, or controls
const INSET_OPTIONS = {
  zoomControl: false,
  attributionControl: false,
  dragging: false,
  scrollWheelZoom: false,
  doubleClickZoom: false,
  boxZoom: false,
  keyboard: false,
  touchZoom: false,
};

const Inset = ({ inset, tracks }) => {
  // Only this state's tornadoes, so the inset draws a handful of shapes instead of thousands
  const stateTracks = useMemo(
    () =>
      tracks && {
        ...tracks,
        features: tracks.features.filter((f) => f.properties.state === inset.state),
      },
    [tracks, inset.state]
  );

  return (
    <div className={`history-inset ${inset.className}`}>
      <MapContainer
        bounds={inset.bounds}
        zoomSnap={0}
        preferCanvas
        {...INSET_OPTIONS}
        className="history-inset__map"
      >
        <GeoJSON data={inset.shape} style={STATE_STYLE} interactive={false} />
        {stateTracks && <TrackLayer tracks={stateTracks} />}
      </MapContainer>
      <span className="history-inset__label">{inset.label}</span>
    </div>
  );
};

// The lower 48 states. The map starts fitted to these, and that view is as far out as it goes.
const LOWER_48 = latLngBounds([[24.4, -125], [49.4, -66.9]]);

// Empty space kept around the lower 48 in the starting view, in pixels (total, both sides)
const START_PADDING = point(80, 80);

// Lock the main map to its starting view: no zooming out past it, no panning beyond its
// edges. The limits are recomputed when the map changes size, so they always match
// what "fitted to the lower 48" means for the current screen.
const LockToStartView = () => {
  const map = useMap();

  useEffect(() => {
    const lock = () => {
      map.options.minZoom = 0; // so the old limit doesn't cap the new fit
      const zoom = map.getBoundsZoom(LOWER_48, false, START_PADDING);

      // The middle of the lower 48 in screen pixels. Halfway in latitude isn't halfway on
      // the map, because the projection stretches the north, so average the projected corners.
      const center = map
        .project(LOWER_48.getNorthWest(), zoom)
        .add(map.project(LOWER_48.getSouthEast(), zoom))
        .divideBy(2);
      const half = map.getSize().divideBy(2);
      const startView = latLngBounds(
        map.unproject(center.subtract(half), zoom),
        map.unproject(center.add(half), zoom)
      );

      map.setMinZoom(zoom);
      map.setMaxBounds(startView);
      return { center: map.unproject(center, zoom), zoom };
    };

    // Start exactly at the limit, so the first view is the zoomed-out one
    const start = lock();
    map.setView(start.center, start.zoom, { animate: false });

    map.on("resize", lock);
    return () => map.off("resize", lock);
  }, [map]);

  return null;
};

const HistoryMap = ({ tracks }) => {
  // One canvas for all shapes instead of thousands of SVG elements. padding 0.5 draws
  // half a screen past each edge, so panning doesn't reveal undrawn areas.
  const [renderer] = useState(() => canvas({ padding: 0.5 }));

  return (
    <div className="history-map-wrap">
      <MapContainer
        renderer={renderer}
        bounds={LOWER_48}
        maxZoom={8}
        zoomSnap={0}
        zoomDelta={0.5}
        wheelPxPerZoomLevel={60}
        maxBoundsViscosity={1}
        className="history-map"
      >
        <LockToStartView />
        <GeoJSON data={STATES_GEOJSON} style={STATE_STYLE} interactive={false} />

        {tracks && (
          <TrackLayer tracks={tracks} />
        )}
      </MapContainer>

      {INSETS.map((inset) => (
        <Inset key={inset.state} inset={inset} tracks={tracks} />
      ))}
    </div>
  );
};

export default HistoryMap;