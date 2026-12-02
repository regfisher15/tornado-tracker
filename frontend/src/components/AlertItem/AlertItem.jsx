import { styleFor } from "../../alertStyles";
import "./AlertItem.css";

const AlertItem = ({ event, area, expires, distanceMiles }) => {
    return (
        <li className="alert-item" style={{ borderLeftColor: styleFor(event) }}>
            <strong>{event}</strong>
            {area && <div>{area}</div>}
            {expires && (
                <div className="muted">until {new Date(expires).toLocaleTimeString()}</div>
            )}
            {distanceMiles !== undefined && (
                <div className="muted">
                {distanceMiles === 0
                    ? "You are inside this alert area"
                    : `${distanceMiles} miles away`}
                </div>
            )}
        </li>
    );
};

export default AlertItem;