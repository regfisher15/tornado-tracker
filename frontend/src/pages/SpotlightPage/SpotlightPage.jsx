import SpotlightCard from "../../components/SpotlightCard/SpotlightCard.jsx";
import { TOP_TEN } from "../../spotlight.js";
import "./SpotlightPage.css";

const SpotlightPage = () => {
    return (
        <div className="spotlight">
            <div className="spotlight__inner">
                <header className="spotlight__intro">
                    <h1>Spotlight</h1>
                    <p>The tornadoes that got me hooked: my personal top 10, in no particular order.</p>
                </header>

                <section aria-labelledby="top-ten">
                    <h2 id="top-ten" className="spotlight__heading">My top 10</h2>
                    <div className="spotlight__grid">
                        {TOP_TEN.map((tornado) => (
                            <SpotlightCard key={tornado.id} tornado={tornado} />
                        ))}
                    </div>
                </section>
            </div>
        </div>
    );
};

export default SpotlightPage;
