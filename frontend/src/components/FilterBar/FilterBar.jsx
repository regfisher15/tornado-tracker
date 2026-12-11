import { STATES } from "../../states.js";
import "./FilterBar.css";

const FilterBar = ({ filters, onFilterChange }) => {
    return (
        <div className="filter-bar">
            <label className="filter-field">
                <span>State</span>
                <select 
                    value={filters.state}
                    onChange={(e) => onFilterChange({ ...filters, state: e.target.value })}
                >
                    <option value="">All states</option>
                    {STATES.map((s) => (
                        <option key={s.code} value={s.code}>
                            {s.name}
                        </option>
                    ))}
                </select>
            </label>
        </div>
    );
};

export default FilterBar;