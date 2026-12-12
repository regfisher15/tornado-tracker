import { styleFor, labelFor } from "../../alertStyles";
import "./FilterList.css";

const FilterList = ({ eventTypes, counts, hidden, onToggle }) => {
    return (
        <ul className="filter-list">
            {eventTypes.map((event) => (
                <li key={event}>
                    <label>
                        <input
                            type="checkbox"
                            checked={!hidden.has(event)}
                            onChange={() => onToggle(event)}
                        />
                        <span className="swatch" style={{ "--swatch-color": styleFor(event) }} />
                        {labelFor(event)} ({counts[event] ?? 0})
                    </label>
                </li>
            ))}
        </ul>
    );
};

export default FilterList;