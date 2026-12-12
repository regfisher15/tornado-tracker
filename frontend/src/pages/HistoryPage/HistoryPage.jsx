
import { useState } from "react";
import "./HistoryPage.css";
import useHistoryStats from "../../hooks/useHistoryStats.js";
import useHistoryTracks from "../../hooks/useHistoryTracks.js";
import StatCard from "../../components/StatCard/StatCard.jsx";
import FilterBar from "../../components/FilterBar/FilterBar.jsx";
import HistoryMap from "../../components/HistoryMap/HistoryMap.jsx";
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

            <HistoryMap tracks={tracks} updating={tracksLoading} state={filters.state}/>
            {tracks &&
                <p className="muted">
                    Showing {tracks.returned.toLocaleString()} of {tracks.matched.toLocaleString()} tornadoes
                </p>
            }
        </div>
    )
}

export default HistoryPage;