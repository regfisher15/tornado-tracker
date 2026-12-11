import { useState, useEffect } from "react";

const buildQuery = (filters) => {
    const params = new URLSearchParams();
    params.set("year_min", filters.yearMin);

    if (filters.yearMax) {
        params.set("year_max", filters.yearMax);
    }
    filters.ratings.forEach((rating) => params.append("magnitude", rating)); // can't pass list into url params

    if (filters.state) {
        params.append("state", filters.state);
    }

    return params.toString();
};

const useHistoryStats = (filters) => {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const query = buildQuery(filters);

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            try {
                const res = await fetch(`/api/history/stats?${query}`);

                if (!res.ok) {
                    throw new Error(`Request failed with status ${res.status}`);
                }
                const data = await res.json();
                if (!cancelled) {
                    setStats(data);
                    setError(null);
                }
            } catch (err) {
                if (!cancelled) setError(err.message);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        load();
        return () => {
            cancelled = true;
        }
    }, [query]);

    return { stats, loading, error };
};

export default useHistoryStats;