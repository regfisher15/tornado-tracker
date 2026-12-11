export const buildQuery = (filters) => {
  const params = new URLSearchParams();
  params.set("year_min", filters.yearMin);
  if (filters.yearMax) params.set("year_max", filters.yearMax);
  filters.ratings.forEach((rating) => params.append("magnitude", rating));
  if (filters.state) params.append("state", filters.state);
  return params.toString();
};