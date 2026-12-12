// The archive's first and last years
export const FIRST_YEAR = 1950;
export const LAST_YEAR = 2025;

// Every filter at "show everything". yearMax "" means no end year; ratings [] means all ratings.
export const DEFAULT_FILTERS = {
  yearMin: FIRST_YEAR,
  yearMax: "",
  ratings: [],
  state: "",
};

export const isDefaultFilters = (filters) =>
  Number(filters.yearMin) === DEFAULT_FILTERS.yearMin &&
  filters.yearMax === DEFAULT_FILTERS.yearMax &&
  filters.ratings.length === 0 &&
  filters.state === DEFAULT_FILTERS.state;

export const buildQuery = (filters) => {
  const params = new URLSearchParams();
  params.set("year_min", filters.yearMin);
  if (filters.yearMax) params.set("year_max", filters.yearMax);
  filters.ratings.forEach((rating) => params.append("magnitude", rating));
  if (filters.state) params.append("state", filters.state);
  return params.toString();
};