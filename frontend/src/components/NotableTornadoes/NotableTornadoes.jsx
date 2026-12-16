import { styleForRating } from "../../ratingStyles.js";
import "../ChartPanel/ChartPanel.css";
import "./NotableTornadoes.css";

// The US switched from the Fujita (F) to the Enhanced Fujita (EF) scale on Feb 1, 2007.
// The dates are "YYYY-MM-DD" strings, which compare correctly as plain text.
const ratingLabel = (tornado) => {
    if (tornado.magnitude === null) return "Unrated";
    const scale = tornado.date >= "2007-02-01" ? "EF" : "F";
    return `${scale}${tornado.magnitude}`;
};

// "2011-05-22" -> "May 22, 2011". Read as UTC and shown in UTC: otherwise the browser
// shifts midnight UTC into US time, which is still the day before.
const formatDate = (date) =>
    new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
    });

const NotableTornadoes = ({ tornadoes, placeName }) => {
    return (
        <section className="chart-panel notable">
            <div className="chart-panel__header">
                <h2>Notable tornadoes</h2>
                <p className="chart-panel__readout">Ranked by deaths, then injuries</p>
            </div>

            {tornadoes.length === 0 ? (
                <p className="notable__empty">No matching tornadoes</p>
            ) : (
                <ol className="notable__list">
                    {tornadoes.map((tornado, i) => (
                        <li key={tornado.id} className="notable__row">
                            <span className="notable__rank" aria-hidden="true">{i + 1}</span>

                            <span
                                className="notable__rating"
                                style={{ "--rating-color": styleForRating(tornado.magnitude).color }}
                            >
                                {ratingLabel(tornado)}
                            </span>

                            <div className="notable__name">
                                <strong>{placeName(tornado)}</strong>
                                <span>{formatDate(tornado.date)}</span>
                            </div>

                            <div className="notable__stats">
                                <span><b>{tornado.fatalities.toLocaleString()}</b> deaths</span>
                                <span><b>{tornado.injuries.toLocaleString()}</b> injured</span>
                                <span><b>{tornado.length_miles.toFixed(1)}</b> mi</span>
                            </div>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
};

export default NotableTornadoes;
