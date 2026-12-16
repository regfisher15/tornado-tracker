import { useState } from "react";

import TabBar from "./components/TabBar/TabBar.jsx";
import LivePage from "./pages/LivePage/LivePage.jsx";
import HistoryPage from "./pages/HistoryPage/HistoryPage.jsx";
import SpotlightPage from "./pages/SpotlightPage/SpotlightPage.jsx";

const TABS = [
  { id: "live", label: "Live" },
  { id: "history", label: "History" },
  { id: "spotlight", label: "Spotlight" },
];

const PAGES = {
  live: LivePage,
  history: HistoryPage,
  spotlight: SpotlightPage,
};

const App = () => {
  const [tab, setTab] = useState("live");
  const Page = PAGES[tab];

  return (
    <div className="app">
      <TabBar 
        tabs={TABS}
        active={tab}
        onChange={setTab}
      />
      <div className="page">
        <Page />
      </div>
    </div>
  )
};

export default App;
