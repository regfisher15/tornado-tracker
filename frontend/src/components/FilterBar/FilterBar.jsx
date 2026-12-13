import { STATES } from "../../states.js";
import { DEFAULT_FILTERS, FIRST_YEAR, LAST_YEAR, isDefaultFilters } from "../../historyQuery.js";
import { RATINGS, styleForRating } from "../../ratingStyles";
import "./FilterBar.css";

const YEARS = Array.from(
  { length: LAST_YEAR - FIRST_YEAR + 1 },
  (_, i) => FIRST_YEAR + i
);

const FilterBar = ({ filters, onFilterChange }) => {
    // Changes are applied to the latest filters (not the ones from this render), so two
    // quick clicks don't overwrite each other
    const update = (changes) => onFilterChange((prev) => ({ ...prev, ...changes }));

    const toggleRating = (rating) =>
        onFilterChange((prev) => ({
            ...prev,
            ratings: prev.ratings.includes(rating)
                ? prev.ratings.filter((r) => r !== rating)
                : [...prev.ratings, rating],
        }));

    // Each year list only offers years that keep From <= To
    const yearMin = Number(filters.yearMin);
    const yearMax = filters.yearMax === "" ? LAST_YEAR : Number(filters.yearMax);
    const fromYears = YEARS.filter((year) => year <= yearMax);
    const toYears = YEARS.filter((year) => year >= yearMin);

    const selectedCount = filters.ratings.length;

    return (
        <div className="filter-bar">
            <fieldset className="filter-group">
                <legend>Years</legend>
                <div className="year-range">
                    <select
                        aria-label="From year"
                        value={filters.yearMin}
                        onChange={(e) => update({ yearMin: Number(e.target.value) })}
                    >
                        {fromYears.map((year) => (
                            <option key={year} value={year}>{year}</option>
                        ))}
                    </select>
                    <span className="year-range__dash">–</span>
                    <select
                        aria-label="To year"
                        value={filters.yearMax}
                        onChange={(e) =>
                            update({ yearMax: e.target.value === "" ? "" : Number(e.target.value) })
                        }
                    >
                        <option value="">Any</option>
                        {toYears.map((year) => (
                            <option key={year} value={year}>{year}</option>
                        ))}
                    </select>
                </div>
            </fieldset>

            <fieldset className="filter-group">
                <legend>
                    State
                    {/* A tornado that crossed a state line is filed under the state it began in */}
                    <span className="filter-hint"> · where it began</span>
                </legend>
                <select
                    aria-label="State"
                    value={filters.state}
                    onChange={(e) => update({ state: e.target.value })}
                >
                    <option value="">All states</option>
                    {STATES.map((s) => (
                        <option key={s.code} value={s.code}>
                            {s.name}
                        </option>
                    ))}
                </select>
            </fieldset>

            <fieldset className="filter-group">
                <legend>
                    Rating (F/EF)
                    <span className="filter-hint">
                        {selectedCount === 0 ? " · all" : ` · ${selectedCount} selected`}
                    </span>
                </legend>
                <div className="rating-options">
                    {RATINGS.map((r) => (
                        <button
                            key={r.value}
                            type="button"
                            className="rating-chip"
                            aria-pressed={filters.ratings.includes(r.value)}
                            // The swatch matches the track color on the map, so the chips double as its legend
                            style={{ "--chip-color": styleForRating(r.value).color }}
                            onClick={() => toggleRating(r.value)}
                        >
                            <span className="rating-chip__swatch" aria-hidden="true" />
                            {r.label}
                        </button>
                    ))}
                </div>
            </fieldset>

            <button
                type="button"
                className="filter-reset"
                // Hidden rather than removed, so the bar doesn't shift when it appears
                style={{ visibility: isDefaultFilters(filters) ? "hidden" : "visible" }}
                onClick={() => onFilterChange(DEFAULT_FILTERS)}
            >
                Reset
            </button>
        </div>
    );
};

export default FilterBar;
