import { Camera, CirclePlay } from "lucide-react";
import { styleForRating } from "../../ratingStyles.js";
import "./SpotlightCard.css";


const SpotlightCard = ({ tornado }) => {
    const { title, date, magnitude, rating, note, image, videoUrl } = tornado;

    return (
        <article
            className="spotlight-card"
            style={{ "--rating-color": styleForRating(magnitude).color }}
        >
            <div className="spotlight-card__photo">
                {image ? (
                    <img src={image} alt={`The ${title} tornado`} loading="lazy" />
                ) : (
                    <div className="spotlight-card__placeholder" aria-hidden="true">
                        <Camera size={28} strokeWidth={1.5} />
                        <span>Photo coming soon</span>
                    </div>
                )}
            </div>

            <div className="spotlight-card__body">
                <div className="spotlight-card__meta">
                    <span className="spotlight-card__rating">{rating}</span>
                    <span>{date}</span>
                </div>
                <h3>{title}</h3>
                <p className={`spotlight-card__note${note ? "" : " is-pending"}`}>
                    {note ?? "Notes coming soon."}
                </p>

                {videoUrl ? (
                    <a
                        className="spotlight-card__video"
                        href={videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <CirclePlay size={18} strokeWidth={1.75} aria-hidden="true" />
                        Watch footage
                    </a>
                ) : (
                    <span className="spotlight-card__video is-disabled">
                        <CirclePlay size={18} strokeWidth={1.75} aria-hidden="true" />
                        Footage coming soon
                    </span>
                )}
            </div>
        </article>
    );
};

export default SpotlightCard;
