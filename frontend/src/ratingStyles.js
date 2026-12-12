// Every F/EF rating, in display order. -9 means unrated (the API sends unrated as null).
// Shared by the filter chips and the ratings panel.
export const RATINGS = [
  { value: 0, label: "0" },
  { value: 1, label: "1" },
  { value: 2, label: "2" },
  { value: 3, label: "3" },
  { value: 4, label: "4" },
  { value: 5, label: "5" },
  { value: -9, label: "Unrated" },
];

const RATING_STYLES = {
    0: { color: "#fde047", weight: 1.5 },
    1: { color: "#fb923c", weight: 2 },
    2: { color: "#ef4444", weight: 2.5 },
    3: { color: "#f472b6", weight: 3 },
    4: { color: "#c084fc", weight: 3.5 },
    5: { color: "#67e8f9", weight: 4 },
}

const UNRATED_STYLE = { color: "#6b7280", weight: 1 };

export const styleForRating = (magnitude) =>
  RATING_STYLES[magnitude] ?? UNRATED_STYLE;