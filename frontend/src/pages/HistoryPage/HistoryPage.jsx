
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

    // null when no tornado since the cutoff matches the filters (e.g. years 1950-1970)
    const longest = stats.longest_path;
    const stateName = (code) => STATES.find((s) => s.code === code)?.name ?? code;
    // Famous tornadoes have their known name. Others get a town estimated from the
    // track, hence "near". No town nearby: just the state.
    const placeName = (t) => {
        if (!t.place) return stateName(t.state);
        const town = `${t.place}, ${t.place_state}`;
        return t.place_known ? town : `Near ${town}`;
    };

    return (
        <div className="history">
            <FilterBar filters={filters} onFilterChange={setFilters}/>
            <div className="stat-row">
                <StatCard label="Tornadoes" value={stats.total} />
                <StatCard label="Deaths" value={stats.fatalities} />
                <StatCard label="Injuries" value={stats.injuries} />
                <StatCard
                    label={`Longest path since ${stats.longest_path_since}`}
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