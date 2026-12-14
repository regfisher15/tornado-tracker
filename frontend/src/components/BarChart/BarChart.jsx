import { useState } from "react";
import "../ChartPanel/ChartPanel.css";
import "./BarChart.css";

// A vertical bar chart. bars is a list of { key, label, name, value }:
//   label is the short text under the bar ("Jan", or "" for none), name the full one for
//   the header ("January").
// The header shows one bar's details: the tallest by default, or the bar being hovered,
// tapped, or focused with the keyboard.
const BarChart = ({ title, bars, unit = "tornadoes" }) => {
    const [activeKey, setActiveKey] = useState(null);

    const total = bars.reduce((sum, bar) => sum + bar.value, 0);
    const max = Math.max(0, ...bars.map((bar) => bar.value));
    const peak = bars.find((bar) => bar.value === max);
    const active = bars.find((bar) => bar.key === activeKey) ?? peak;

    const share = (value) => (total === 0 ? 0 : Math.round((value / total) * 100));

    return (
        <section className="chart-panel bar-chart">
            <div className="chart-panel__header">
                <h2>{title}</h2>
                <p className="chart-panel__readout" aria-live="polite">
                    {total === 0 || !active
                        ? "No matching tornadoes"
                        : <>
                            <strong>{active.name}</strong>
                            {` · ${active.value.toLocaleString()} ${unit} (${share(active.value)}%)`}
                            {active === peak && " · peak"}
                          </>}
                </p>
            </div>

            <div
                className={`bar-chart__bars${bars.length > 12 ? " is-dense" : ""}`}
                onMouseLeave={() => setActiveKey(null)}
            >
                {bars.map((bar) => (
                    <button
                        key={bar.key}
                        type="button"
                        className={`bar-chart__bar${bar === active ? " is-active" : ""}`}
                        aria-label={`${bar.name}: ${bar.value.toLocaleString()} ${unit}`}
                        onMouseEnter={() => setActiveKey(bar.key)}
                        onFocus={() => setActiveKey(bar.key)}
                        onClick={() => setActiveKey(bar.key)}
                    >
                        <span className="bar-chart__track">
                            <span
                                className="bar-chart__fill"
                                // Sized against the tallest bar, so the peak fills the chart
                                style={{ height: `${max === 0 ? 0 : (bar.value / max) * 100}%` }}
                            />
                        </span>
                        <span className="bar-chart__label">{bar.label}</span>
                    </button>
                ))}
            </div>
        </section>
    );
};

export default BarChart;
