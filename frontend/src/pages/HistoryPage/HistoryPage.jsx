
import "./HistoryPage.css";
import useHistoryStats from "../../hooks/useHistoryStats";
import StatCard from "../../components/StatCard/StatCard";


const HistoryPage = () => {

    const {stats, loading, error } = useHistoryStats();

    if (loading) {
        return <p className="muted" style={{ padding: 16 }}>Loading history...</p>
    }
    if (error) {
        return <p className="error" style={{ padding: 16 }}>Could not load error: {error}</p>
    }

    const violent = stats.by_magnitude
        .filter((row) => row.magnitude >= 4)
        .reduce((sum, row) => sum + row.count, 0);

    return (
        <div className="history">
            <div className="stat-row">
                <StatCard label="Tornadoes" value={stats.total} />
                <StatCard label="Deaths" value={stats.fatalities} />
                <StatCard label="Injuries" value={stats.injuries} />
                <StatCard label="Violent (F/EF4-5" value={violent} />
            </div>
        </div>
    )
}

export default HistoryPage;