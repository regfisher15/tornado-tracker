import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { canvas, circleMarker, geoJSON, latLngBounds, point } from "leaflet";
import { MapContainer, GeoJSON, useMap, useMapEvents } from "react-leaflet";
import { feature } from "topojson-client";
import usTopology from "us-atlas/states-10m.json";
import { styleForRating } from "../../ratingStyles";
import { STATES } from "../../states.js";
import GlowFilter from "../GlowFilter/GlowFilter.jsx";
import "./HistoryMap.css";


// 0.35x when zoomed way out, 1x at zoom 6, up to 1.8x zoomed way in
const scaleForZoom = (zoom) => Math.min(1.8, Math.max(0.35, (zoom - 2) / 4));

// Round zoom to the nearest half level. With zoomSnap={0} every scroll tick gives a
// new fractional zoom; rounding means tracks are restyled only when the size visibly changes.
const roundZoom = (zoom) => Math.round(zoom * 2) / 2;

// Tracks get their own pane (a layer of the map's DOM) and their own canvas, so the
// sweep can reveal them without hiding the state outlines
const TRACK_PANE = "tracks";
const SWEEP_MS = 700;

const createTrackRenderer = (map) => {
  if (!map.getPane(TRACK_PANE)) {
    map.createPane(TRACK_PANE).style.zIndex = 450; // above the states (400)
  }
  return canvas({ pane: TRACK_PANE, padding: 0.5 });
};

// Reveal new tracks with a left-to-right sweep. The tracks pane is clipped to a rectangle
// covering the left `fraction` of the visible map, and the rectangle grows to full width.
// If the map is moving (flying to a state), the tracks stay hidden until it lands.
const useSweepIn = (map, version, moving) => {
  useLayoutEffect(() => {
    const pane = map.getPane(TRACK_PANE);
    let frame;

    // Pane coordinates move with the map, so work out where the visible area is right now
    const clipTo = (fraction) => {
      const topLeft = map.containerPointToLayerPoint([0, 0]);
      const size = map.getSize();
      const right = topLeft.x + size.x * fraction;
      const bottom = topLeft.y + size.y;
      pane.style.clipPath =
        `polygon(${topLeft.x}px ${topLeft.y}px, ${right}px ${topLeft.y}px, ` +
        `${right}px ${bottom}px, ${topLeft.x}px ${bottom}px)`;
    };

    const sweep = () => {
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / SWEEP_MS);
        clipTo(1 - Math.pow(1 - t, 3)); // ease out: fast start, gentle finish
        if (t < 1) frame = requestAnimationFrame(step);
        else pane.style.clipPath = ""; // done: stop clipping so panning shows everything
      };
      frame = requestAnimationFrame(step);
    };

    // Runs before the new tracks are drawn, so they never flash in unclipped
    clipTo(0);
    if (moving.current) map.once("moveend", sweep);
    else sweep();

    return () => {
      cancelAnimationFrame(frame);
      map.off("moveend", sweep);
    };
  }, [map, version, moving]);
};

const TrackLayer = ({ tracks }) => {
  const map = useMap();
  const [renderer] = useState(() => createTrackRenderer(map));
  const [zoom, setZoom] = useState(() => roundZoom(map.getZoom()));

  // React skips the re-render when the rounded zoom hasn't changed
  useMapEvents({ zoomend: () => setZoom(roundZoom(map.getZoom())) });

  // Whether the map is mid-pan, mid-zoom or mid-flight. These listeners are attached once,
  // not through useMapEvents: that re-attaches its listeners on every render, and a flight
  // started in the same render would fire "movestart" while they're detached.
  const moving = useRef(false);
  useEffect(() => {
    const start = () => { moving.current = true; };
    const end = () => { moving.current = false; };
    map.on("movestart", start);
    map.on("moveend", end);
    return () => {
      map.off("movestart", start);
      map.off("moveend", end);
    };
  }, [map]);

  useSweepIn(map, tracks.version, moving);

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
      renderer={renderer}
      // Nothing on the map is clickable yet, so skip mouse hit-testing
      interactive={false}
      pointToLayer={(f, latlng) =>
        circleMarker(latlng, { radius: 3, interactive: false, renderer })
      }
    />
  );
};


// Convert the compact TopoJSON into GeoJSON once, when the file loads
const STATES_GEOJSON = feature(usTopology, usTopology.objects.states);

// Outlines only. The land used to be filled with #101419, the same color as the map
// background, so the fill was invisible but still cost time on every redraw.
const STATE_STYLE = {
  color: "#7aa2ff",
  weight: 0.8,
  opacity: 0.55,
  fill: false,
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
// The view fitted to the lower 48 for the map's current size: its center, zoom, and the
// area it covers
const startViewFor = (map) => {
  const zoom = map.getBoundsZoom(LOWER_48, false, START_PADDING);

  // The middle of the lower 48 in screen pixels. Halfway in latitude isn't halfway on
  // the map, because the projection stretches the north, so average the projected corners.
  const center = map
    .project(LOWER_48.getNorthWest(), zoom)
    .add(map.project(LOWER_48.getSouthEast(), zoom))
    .divideBy(2);
  const half = map.getSize().divideBy(2);

  return {
    center: map.unproject(center, zoom),
    zoom,
    bounds: latLngBounds(
      map.unproject(center.subtract(half), zoom),
      map.unproject(center.add(half), zoom)
    ),
  };
};

// The exact starting view each map was locked to. Flying back uses this instead of
// recalculating, since recalculating from a zoomed-in view can differ in the last decimal
// place and leave the map a hair inside its zoom-out limit.
const START_VIEWS = new WeakMap();

const LockToStartView = () => {
  const map = useMap();

  useEffect(() => {
    const lock = () => {
      map.options.minZoom = 0; // so the old limit doesn't cap the new fit
      const start = startViewFor(map);
      map.setMinZoom(start.zoom);
      map.setMaxBounds(start.bounds);
      START_VIEWS.set(map, start);
      return start;
    };

    // Start exactly at the limit, so the first view is the zoomed-out one
    const start = lock();
    map.setView(start.center, start.zoom, { animate: false });

    map.on("resize", lock);
    return () => map.off("resize", lock);
  }, [map]);

  return null;
};

// Bounds of every state in the map data, by two-letter code
const STATE_BOUNDS = Object.fromEntries(
  STATES.map((s) => {
    const shape = STATES_GEOJSON.features.find((f) => f.properties.name === s.name);
    return [s.code, shape && geoJSON(shape).getBounds()];
  })
);

// These lie outside the area the main map is locked to (Alaska and Hawaii have insets)
const OFF_MAP = new Set(["AK", "HI", "PR", "VI"]);

// During a flight Leaflet doesn't redraw canvases, it only stretches the last picture, and
// that picture only covers the area around the previous view. Flying somewhere new would
// show blank space until landing, so redraw the state outlines on every frame of the flight.
// _reset is Leaflet's internal "reproject and redraw everything"; there's no public method.
//
// The renderer normally draws half a screen past each edge (padding 0.5), a canvas 4x the
// visible area. Mid-flight that extra is wasted, so paint only what's visible, then put the
// margin back on landing and redraw once so panning afterwards has it.
const redrawDuringFlight = (map, renderer) => {
  const padding = renderer.options.padding;
  renderer.options.padding = 0;

  const redraw = () => renderer._reset();
  map.on("move", redraw);
  map.once("moveend", () => {
    map.off("move", redraw);
    renderer.options.padding = padding;
    renderer._reset();
  });
};

// Fly to the selected state, centered with some room around it. With no state selected,
// or one the main map can't show, fly back to the starting view.
const FlyToState = ({ state, renderer }) => {
  const map = useMap();
  const firstRun = useRef(true);

  useEffect(() => {
    // On first load the map is already at the starting view
    if (firstRun.current) {
      firstRun.current = false;
      if (!state) return;
    }

    redrawDuringFlight(map, renderer);

    const bounds = STATE_BOUNDS[state];
    if (bounds && !OFF_MAP.has(state)) {
      map.flyToBounds(bounds, { padding: [40, 40], duration: 0.8 });
    } else {
      const start = START_VIEWS.get(map);
      map.flyTo(start.center, start.zoom, { duration: 0.8 });
    }
  }, [map, state, renderer]);

  return null;
};

// The map badge's text: how many of the matching tornadoes are drawn. The API returns the
// strongest first, up to its limit, so when it's cut off, say which ones are shown.
const trackSummary = ({ matched, returned }) => {
  if (matched === 0) return "No tornadoes match these filters";
  if (returned === matched) {
    return `Showing all ${matched.toLocaleString()} ${matched === 1 ? "tornado" : "tornadoes"}`;
  }
  return `Showing the ${returned.toLocaleString()} strongest of ${matched.toLocaleString()}`;
};

const HistoryMap = ({ tracks, updating, state }) => {
  // One canvas for all shapes instead of thousands of SVG elements. padding 0.5 draws
  // half a screen past each edge, so panning doesn't reveal undrawn areas.
  const [renderer] = useState(() => canvas({ padding: 0.5 }));

  return (
    <div className="history-map-wrap">
      <GlowFilter id="track-glow" />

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
        <FlyToState state={state} renderer={renderer} />
        <GeoJSON
          data={STATES_GEOJSON}
          style={STATE_STYLE}
          interactive={false}
          // Town names on this page come from GeoNames (CC BY 4.0), which requires credit
          attribution='Town names: <a href="https://www.geonames.org/">GeoNames</a>'
        />

        {tracks && (
          <TrackLayer tracks={tracks} />
        )}
      </MapContainer>

      {INSETS.map((inset) => (
        <Inset key={inset.state} inset={inset} tracks={tracks} />
      ))}

      {(updating || tracks) && (
        <div className="history-map__status" role="status">
          {updating ? "Updating…" : trackSummary(tracks)}
        </div>
      )}
    </div>
  );
};

export default HistoryMap;