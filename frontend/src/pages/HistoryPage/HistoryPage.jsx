
import { useState } from "react";
import "./HistoryPage.css";
import useHistoryStats from "../../hooks/useHistoryStats.js";
import useHistoryTracks from "../../hooks/useHistoryTracks.js";
import StatCard from "../../components/StatCard/StatCard.jsx";
import FilterBar from "../../components/FilterBar/FilterBar.jsx";
import HistoryMap from "../../components/HistoryMap/HistoryMap.jsx";
import RatingsCount from "../../components/RatingsCount/RatingsCount.jsx";
import BarChart from "../../components/BarChart/BarChart.jsx";
import LineChart from "../../components/LineChart/LineChart.jsx";
import NotableTornadoes from "../../components/NotableTornadoes/NotableTornadoes.jsx";
import { DEFAULT_FILTERS } from "../../historyQuery.js";
import { STATES } from "../../states.js";
import { Bandage, Ribbon, Route, Tornado } from "lucide-react";

const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

// 0 -> "12 AM", 13 -> "1 PM"
const formatHour = (hour) => `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;

const HistoryPage = () => {
    const [filters, setFilters] = useState(DEFAULT_FILTERS);
    const { stats, loading, error } = useHistoryStats(filters);
    const { tracks, loading: tracksLoading } = useHistoryTracks(filters);


    if (loading) {
        return (
            <div className="history" aria-busy="true">
                <FilterBar filters={filters} onFilterChange={setFilters}/>
                <p className="visually-hidden">Loading history...</p>
                <div className="stat-row">
                    {[1, 2, 3, 4].map((n) => <div key={n} className="skeleton skeleton--stat" />)}
                </div>
                <div className="map-and-ratings">
                    <div className="skeleton history-map" />
                    <div className="skeleton skeleton--ratings" />
                </div>
                <div className="skeleton skeleton--chart" />
                <div className="chart-row">
                    <div className="skeleton skeleton--chart" />
                    <div className="skeleton skeleton--chart" />
                </div>
                <div className="skeleton skeleton--notable" />
            </div>
        );
    }
    if (error) {
        return (
            <div className="history">
                <p className="error history-message">Could not load history: {error}</p>
            </div>
        );
    }

    // All 12 months, in order. The API leaves out months with no tornadoes, so those get 0.
    const monthBars = MONTH_NAMES.map((name, i) => ({
        key: i + 1,
        label: name.slice(0, 3),
        name,
        value: stats.by_month.find((row) => row.month === i + 1)?.count ?? 0,
    }));

    // All 24 hours. Only every 3rd bar gets a label ("3 PM" -> "3p") so they don't crowd.
    const hourBars = Array.from({ length: 24 }, (_, hour) => ({
        key: hour,
        label: hour % 3 === 0 ? formatHour(hour).replace(" AM", "a").replace(" PM", "p") : "",
        name: `${formatHour(hour)}–${formatHour((hour + 1) % 24)} CST`,
        value: stats.by_hour.find((row) => row.hour === hour)?.count ?? 0,
    }));

    // Every year from the first to the last with a tornado. The API leaves out years with
    // none (common with a state or rating filter), so those are filled in with 0.
    const years = stats.by_year.map((row) => row.year);
    const firstYear = Math.min(...years);
    const yearPoints = years.length === 0 ? [] : Array.from(
        { length: Math.max(...years) - firstYear + 1 },
        (_, i) => {
            const year = firstYear + i;
            return {
                key: year,
                label: String(year),
                value: stats.by_year.find((row) => row.year === year)?.count ?? 0,
            };
        },
    );
    // x-axis labels every 10 years for long ranges, every 5 or every year for short ones
    const span = yearPoints.length;
    const tickEvery = span > 25 ? 10 : span > 8 ? 5 : 1;
    const yearTicks = yearPoints.map((p) => p.key).filter((year) => year % tickEvery === 0);

    // The year with the most tornadoes
    const getPeakYear = (byYear) => {
        let peak = null;

        for (const row of byYear) {
            if (peak === null || row.count > peak.count) {
                peak = row;
            }
        }
        return peak;
    };

    // Each is null when no tornado qualifies: none since the cutoff (e.g. years 1950-1970),
    // or no deaths / injuries at all under these filters
    const longest = stats.longest_path;
    const deadliest = stats.deadliest_tornado;
    const mostInjuries = stats.most_injuries;
    const peakYear = getPeakYear(stats.by_year);
    const stateName = (code) => STATES.find((s) => s.code === code)?.name ?? code;
    // Famous tornadoes have their known name. Others get a town estimated from the
    // track, hence "near". No town nearby: just the state.
    const placeName = (t) => {
        if (!t.place) return stateName(t.state);
        let town = `${t.place}, ${t.place_state}`;
        if (!t.place_known) town = `Near ${town}`;
        // The state filter goes by where a tornado began, so say so when its town is in
        // another state (Mayfield, KY began in TN and is filed under Tennessee)
        if (t.state !== t.place_state) town += ` (began in ${t.state})`;
        return town;
    };

    return (
        <div className="history">
            <FilterBar filters={filters} onFilterChange={setFilters}/>
            <div className="stat-row">
                <StatCard
                    label="Tornadoes"
                    icon={Tornado}
                    value={stats.total}
                    detail={peakYear
                        ? `Peak year: ${peakYear.year} (${peakYear.count.toLocaleString()})`
                        : "No tornadoes"}
                />
                <StatCard
                    label="Deaths"
                    icon={Ribbon}
                    value={stats.fatalities}
                    detail={deadliest
                        ? `Deadliest: ${placeName(deadliest)} · ${deadliest.year} (${deadliest.fatalities.toLocaleString()})`
                        : "No deaths"}
                />
                <StatCard
                    label="Injuries"
                    icon={Bandage}
                    value={stats.injuries}
                    detail={mostInjuries
                        ? `Most: ${placeName(mostInjuries)} · ${mostInjuries.year} (${mostInjuries.injuries.toLocaleString()})`
                        : "No injuries"}
                />
                <StatCard
                    label={`Longest path since ${stats.longest_path_since}`}
                    icon={Route}
                    value={longest ? `${longest.length_miles.toFixed(1)} mi` : "—"}
                    detail={longest
                        ? `${placeName(longest)} · ${longest.year}`
                        : "No matching tornadoes"}
                />
            </div>

            <div className="map-and-ratings">
                <HistoryMap tracks={tracks} updating={tracksLoading} state={filters.state}/>
                <RatingsCount total={stats.total} byMagnitude={stats.by_magnitude}/>
            </div>

            <LineChart
                title="Tornadoes by year"
                note="Part of the rise is better detection: radar and storm spotters catch far more weak tornadoes than in the 1950s."
                points={yearPoints}
                ticks={yearTicks}
            />

            <div className="chart-row">
                <BarChart title="Tornadoes by month" bars={monthBars} />
                <BarChart title="Time of day" bars={hourBars} />
            </div>

            <NotableTornadoes tornadoes={stats.notable} placeName={placeName} />
        </div>
    )
}

export default HistoryPage;