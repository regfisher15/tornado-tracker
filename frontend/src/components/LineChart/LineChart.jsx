import { useState } from "react";
import "../ChartPanel/ChartPanel.css";
import "./LineChart.css";

// Rounds up to a tidy top for the y axis: 1,817 -> 2,000, 230 -> 400. The steps are all
// even, so the halfway gridline is a whole number too.
const niceCeil = (value) => {
    if (value <= 2) return 2;
    const power = 10 ** Math.floor(Math.log10(value));
    const step = [1, 2, 4, 6, 8, 10].find((s) => s * power >= value);
    return step * power;
};

// A line over time. points is a list of { key, label, value } in order: label names the
// point in the readout ("2004"), and every point whose key is in ticks gets an x-axis label.
// Like BarChart, the header shows one point: the highest by default, or the one under the
// pointer, tapped, or picked with the arrow keys.
const LineChart = ({ title, note, points, ticks = [], unit = "tornadoes" }) => {
    const [activeIndex, setActiveIndex] = useState(null);

    const count = points.length;
    const values = points.map((p) => p.value);
    const top = niceCeil(Math.max(0, ...values));
    const peakIndex = values.indexOf(Math.max(...values));
    const shown = activeIndex ?? peakIndex;
    const active = points[shown];

    // Positions are percentages of the plot, so the chart stretches to any width
    const x = (i) => (count === 1 ? 50 : (i / (count - 1)) * 100);
    const y = (value) => 100 - (value / top) * 100;

    const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ");
    // The same line, closed along the bottom, for the soft fill underneath
    const area = `${x(0)},100 ${line} ${x(count - 1)},100`;

    // Snap to the point nearest the pointer, so you aim at a year, not at a 2px line
    const pickFromPointer = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const fraction = (e.clientX - rect.left) / rect.width;
        const index = Math.round(fraction * (count - 1));
        setActiveIndex(Math.min(count - 1, Math.max(0, index)));
    };

    const pickFromKeys = (e) => {
        const moves = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
        if (!(e.key in moves)) return;
        e.preventDefault();
        const next = shown + moves[e.key];
        setActiveIndex(Math.min(count - 1, Math.max(0, next)));
    };

    if (count === 0) {
        return (
            <section className="chart-panel line-chart">
                <div className="chart-panel__header">
                    <h2>{title}</h2>
                    <p className="chart-panel__readout">No matching tornadoes</p>
                </div>
            </section>
        );
    }

    return (
        <section className="chart-panel line-chart">
            <div className="chart-panel__header">
                <h2>{title}</h2>
                <p className="chart-panel__readout" aria-live="polite">
                    <strong>{active.label}</strong>
                    {` · ${active.value.toLocaleString()} ${unit}`}
                    {shown === peakIndex && " · peak"}
                </p>
                {note && <p className="line-chart__note">{note}</p>}
            </div>

            {/* The padding leaves room for the y labels on the left and years below */}
            <div className="line-chart__body">
                <div
                    className="line-chart__plot"
                    tabIndex={0}
                    role="group"
                    aria-label={`${title}. Use the left and right arrow keys to move between points.`}
                    onPointerMove={pickFromPointer}
                    onPointerDown={pickFromPointer}
                    // Mouse only: on touch, lifting the finger counts as leaving, which
                    // would clear the point you just tapped
                    onPointerLeave={(e) => e.pointerType === "mouse" && setActiveIndex(null)}
                    onKeyDown={pickFromKeys}
                    onBlur={() => setActiveIndex(null)}
                >
                    {/* y-axis labels and gridlines: 0, half, top */}
                    {[top, top / 2, 0].map((value) => (
                        <div key={value} className="line-chart__grid" style={{ top: `${y(value)}%` }}>
                            <span>{value.toLocaleString()}</span>
                        </div>
                    ))}

                    {/* viewBox 0-100 in both directions, stretched to fit the box.
                        non-scaling-stroke keeps the line 2px however it's stretched. */}
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                        <defs>
                            <linearGradient id="line-chart-fill" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
                                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
                            </linearGradient>
                        </defs>
                        <polygon points={area} fill="url(#line-chart-fill)" />
                        <polyline className="line-chart__line" points={line} vectorEffect="non-scaling-stroke" />
                    </svg>

                    {/* Crosshair and dot are HTML, so the dot stays round when the svg stretches */}
                    <div className="line-chart__crosshair" style={{ left: `${x(shown)}%` }} />
                    <div
                        className="line-chart__dot"
                        style={{ left: `${x(shown)}%`, top: `${y(active.value)}%` }}
                    />

                    {points.map((p, i) => ticks.includes(p.key) && (
                        <span key={p.key} className="line-chart__tick" style={{ left: `${x(i)}%` }}>
                            {p.label}
                        </span>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default LineChart;
