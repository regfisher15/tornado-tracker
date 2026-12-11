import { STATES } from "../../states.js";
import "./FilterBar.css";

const FIRST_YEAR = 1950;
const LAST_YEAR = 2025;
const YEARS = Array.from(
  { length: LAST_YEAR - FIRST_YEAR + 1 },
  (_, i) => FIRST_YEAR + i
);

const RATINGS = [
  { value: 0, label: "0" },
  { value: 1, label: "1" },
  { value: 2, label: "2" },
  { value: 3, label: "3" },
  { value: 4, label: "4" },
  { value: 5, label: "5" },
  { value: -9, label: "Unrated" },
];

const FilterBar = ({ filters, onFilterChange }) => {
    const toggleRating = (rating) => {
        const ratings = filters.ratings.includes(rating)
            ? filters.ratings.filter((r) => r !== rating)
            : [...filters.ratings, rating];
        onFilterChange({...filters, ratings });
    };

    return (
        <div className="filter-bar">
            <label className="filter-field">
                <span>From</span>
                <select
                    value={filters.yearMin}
                    onChange={(e) => onFilterChange({...filters, yearMin: e.target.value})}
                >
                    {YEARS.map((year) => (
                        <option key={year} value={year}>{year}</option>
                    ))}
                </select>
            </label>

            <label className="filter-field">
                <span>To</span>
                <select
                    value={filters.yearMax}
                    onChange={(e) => onFilterChange({...filters, yearMax: e.target.value})}
                >
                    {YEARS.map((year) => (
                        <option key={year} value={year}>{year}</option>
                    ))}
                </select>
            </label>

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

            <fieldset className="filter-group">
                <legend>Rating (F/EF)</legend>
                <div className="rating-options">
                    {RATINGS.map((r) => (
                        <label key={r.value} className="rating-option">
                            <input 
                                type="checkbox"
                                checked={filters.ratings.includes(r.value)}
                                onChange={() => toggleRating(r.value)}
                            />
                            {r.label}
                        </label>
                    ))}
                </div>
            </fieldset>
        </div>
    );
};

export default FilterBar;