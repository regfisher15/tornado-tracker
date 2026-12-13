
import { useState } from "react";
import "./HistoryPage.css";
import useHistoryStats from "../../hooks/useHistoryStats.js";
import useHistoryTracks from "../../hooks/useHistoryTracks.js";
import StatCard from "../../components/StatCard/StatCard.jsx";
import FilterBar from "../../components/FilterBar/FilterBar.jsx";
import HistoryMap from "../../components/HistoryMap/HistoryMap.jsx";
import RatingsCount from "../../components/RatingsCount/RatingsCount.jsx";
import { DEFAULT_FILTERS } from "../../historyQuery.js";
import { STATES } from "../../states.js";
import { Bandage, Ribbon, Route, Tornado } from "lucide-react";

const HistoryPage = () => {
    const [filters, setFilters] = useState(DEFAULT_FILTERS);
    const { stats, loading, error } = useHistoryStats(filters);
    const { tracks, loading: tracksLoading } = useHistoryTracks(filters);

    if (loading) {
        return <p className="muted" style={{ padding: 16 }}>Loading history...</p>
    }
    if (error) {
        return <p className="error" style={{ padding: 16 }}>Could not load history: {error}</p>
    }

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
        </div>
    )
}

export default HistoryPage;