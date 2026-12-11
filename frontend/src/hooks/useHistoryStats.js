import { useState, useEffect } from "react";

const useHistoryStats = () => {

    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);


    useEffect(() => {
        const load = async () => {
            try {
                const res = await fetch("/api/history/stats");

                if (!res.ok) {
                    throw new Error(`Request failed with status ${res.status}`);
                }
                setStats(await res.json());
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        load();
    }, []);

    return { stats, loading, error };
};

export default useHistoryStats;