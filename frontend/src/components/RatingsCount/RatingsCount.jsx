import "./RatingsCount.css";
import { RATINGS, styleForRating } from "../../ratingStyles";

const RatingsCount = ({ total, byMagnitude }) => {
    // How many tornadoes have this rating
    const countFor = (value) => {
        const apiValue = value === -9 ? null : value;
        const row = byMagnitude.find((r) => r.magnitude === apiValue);
        return row ? row.count : 0; // no row means none matched the filters
    };

    // This rating's share of all matching tornadoes, as text like "38%"
    const getPercentage = (count) => {
        if (total === 0) return "0%"; // no matches at all: don't divide by zero
        if (count === 0) return "0%";

        const percentage = count / total * 100;
        if (percentage < 1) return "<1%"; // e.g. 59 of 73,458 would round to a misleading 0%

        return `${Math.round(percentage)}%`;
    };

    // Look up every rating's count once, up front, so we can find the largest
    const rows = RATINGS.map((rating) => ({ ...rating, count: countFor(rating.value) }));

    // The biggest count fills its whole bar; every other bar is sized relative to it
    const maxCount = Math.max(...rows.map((row) => row.count));
    const barWidth = (count) => (maxCount === 0 ? 0 : (count / maxCount) * 100);

    return (
        <div className="ratings-container">
            <div className="header">
                <h2>Tornadoes by rating</h2>
                <p className="muted">All matching tornadoes</p>
            </div>

            <div className="ratings-list">
                <ul className="rating-rows">
                    {rows.map((row) => (
                        <li
                            key={row.value}
                            className="rating-row"
                            // The dot and the bar fill both read this in the CSS
                            style={{ "--rating-color": styleForRating(row.value).color }}
                        >
                            <div className="rating-row__top">
                                <span className="rating-row__dot" aria-hidden="true" />
                                <span className="rating-row__label">
                                    {/* "(E)F" covers both scales: F until Feb 2007, EF after */}
                                    {row.value >= 0 ? `(E)F${row.value}` : row.label}
                                </span>
                                <span className="rating-row__count">{row.count.toLocaleString()}</span>
                                <span className="rating-row__percent">{getPercentage(row.count)}</span>
                            </div>
                            <div className="rating-row__track">
                                <div
                                    className="rating-row__fill"
                                    style={{ width: `${barWidth(row.count)}%` }}
                                />
                            </div>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

export default RatingsCount;