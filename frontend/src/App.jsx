import { useState } from "react";

import TabBar from "./components/TabBar/TabBar.jsx";
import LivePage from "./pages/LivePage/LivePage.jsx";
import HistoryPage from "./pages/HistoryPage/HistoryPage.jsx";

const TABS = [
  { id: "live", label: "Live" },
  { id: "history", label: "History" }
];

const App = () => {
  const [tab, setTab] = useState("live");

  return (
    <div className="app">
      <TabBar 
        tabs={TABS}
        active={tab}
        onChange={setTab}
      />
      <div className="page">
        {tab === "live" ? <LivePage /> : <HistoryPage /> }
      </div>
    </div>
  )
};

export default App;
