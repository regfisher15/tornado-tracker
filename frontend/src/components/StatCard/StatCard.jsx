import './StatCard.css';

const StatCard = ({ label, value} ) => {
    return (
        <div className="stat-card">
            <span className="stat-value">{value.toLocaleString()}</span>
            <span className="stat-label">{label}</span>
        </div>
    );
}

export default StatCard;