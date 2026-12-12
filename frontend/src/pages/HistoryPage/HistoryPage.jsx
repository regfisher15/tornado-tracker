
import { useState } from "react";
import "./HistoryPage.css";
import useHistoryStats from "../../hooks/useHistoryStats.js";
import useHistoryTracks from "../../hooks/useHistoryTracks.js";
import StatCard from "../../components/StatCard/StatCard.jsx";
import FilterBar from "../../components/FilterBar/FilterBar.jsx";
import HistoryMap from "../../components/HistoryMap/HistoryMap.jsx";
import RatingsCount from "../../components/RatingsCount/RatingsCount.jsx";
import { DEFAULT_FILTERS } from "../../historyQuery.js";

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

    const violent = stats.by_magnitude
        .filter((row) => row.magnitude >= 4)
        .reduce((sum, row) => sum + row.count, 0);

    return (
        <div className="history">
            <FilterBar filters={filters} onFilterChange={setFilters}/>
            <div className="stat-row">
                <StatCard label="Tornadoes" value={stats.total} />
                <StatCard label="Deaths" value={stats.fatalities} />
                <StatCard label="Injuries" value={stats.injuries} />
                <StatCard label="Violent (F/EF4-5)" value={violent} />
            </div>

            <div className="map-and-ratings">
                <HistoryMap tracks={tracks} updating={tracksLoading} state={filters.state}/>
                <RatingsCount total={stats.total} byMagnitude={stats.by_magnitude}/>
            </div>
        </div>
    )
}

export default HistoryPage;