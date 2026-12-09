import './TabBar.css';

const TabBar = ({ tabs, active, onChange }) => {
    return (
        <nav className="tab-bar">
            {tabs.map((tab) => (
                <button
                    key={tab.id}
                    className={tab.id === active ? "tab tab-active" : "tab"}
                    aria-current={tab.id === active ? "page" : undefined}
                    onClick={() => onChange(tab.id)}
                >
                    {tab.label}
                </button>
            ))}
        </nav>
    );
};

export default TabBar;