import './StatCard.css';

// value can be a number (formatted with commas) or ready-made text like "168.5 mi".
// detail is an optional small line under the label.
const StatCard = ({ label, value, detail }) => {
    return (
        <div className="stat-card">
            <span className="stat-value">{value.toLocaleString()}</span>
            <span className="stat-label">{label}</span>
            {detail && <span className="stat-detail">{detail}</span>}
        </div>
    );
}

export default StatCard;
