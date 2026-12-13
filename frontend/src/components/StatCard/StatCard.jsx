import './StatCard.css';

// value can be a number (formatted with commas) or ready-made text like "168.5 mi".
// detail is an optional small line under the label. icon is an optional lucide icon
// component, shown in the top-right corner.
const StatCard = ({ label, value, detail, icon: Icon }) => {
    return (
        <div className="stat-card">
            {Icon && <Icon className="stat-icon" size={20} strokeWidth={1.75} aria-hidden="true" />}
            <span className="stat-value">{value.toLocaleString()}</span>
            <span className="stat-label">{label}</span>
            {detail && <span className="stat-detail">{detail}</span>}
        </div>
    );
}

export default StatCard;
