import { useState, useEffect } from "react";
import { buildQuery } from "../historyQuery";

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