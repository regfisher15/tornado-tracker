import AlertItem from "../AlertItem/AlertItem";
import "./NearMePanel.css";

const NearMePanel = ({ me, nearby, locError, radiusMiles, onLocate, onClear }) => {
  return (
    <div className="near-me">
      <button onClick={onLocate}>Use my location</button>
      {me && <button className="link" onClick={onClear}>Clear</button>}
      {locError && <p className="error">{locError}</p>}

      {nearby && (
        <>
          <p className="muted">
            {nearby.features.length === 0
              ? `No active alerts within ${radiusMiles} miles.`
              : `${nearby.features.length} alert${nearby.features.length === 1 ? "" : "s"} within ${radiusMiles} miles`}
          </p>
          <ul className="alert-list">
            {nearby.features.map((f) => (
              <AlertItem
                key={f.id}
                event={f.properties.event}
                distanceMiles={f.properties.distance_miles}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

export default NearMePanel;