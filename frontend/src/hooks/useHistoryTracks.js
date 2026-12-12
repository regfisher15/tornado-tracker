
import { useEffect, useRef, useState } from "react";
import { buildQuery } from "../historyQuery";

const TRACK_LIMIT = 2000;

const useHistoryTracks = (filters) => {
    const [tracks, setTracks] = useState(null);
    const [error, setError] = useState(null);
    // True while a request is in flight. The old tracks stay on the map until the new ones arrive.
    const [loading, setLoading] = useState(true);
    const loads = useRef(0);

    const query = `${buildQuery(filters)}&limit=${TRACK_LIMIT}`;

    useEffect(() => {
        let cancelled = false;
        setLoading(true);

        const load = async () => {
            try {
                const res = await fetch(`/api/history/tornadoes?${query}`);
                if (!res.ok) {
                    throw new Error(`Request failed with status ${res.status}`);
                }

                const data = await res.json()
                if (!cancelled) {
                    loads.current += 1
                    setTracks({ ...data, version: loads.current });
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
        };
    }, [query]);

    return { tracks, error, loading };
};

export default useHistoryTracks;