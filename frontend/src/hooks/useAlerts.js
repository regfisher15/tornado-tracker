import { useEffect, useState } from "react";
import { fetchAlerts } from "../api";
import { REFRESH_MS } from "../constants";

const useAlerts = () => {
  const [data, setData] = useState({ type: "FeatureCollection", features: [] });
  const [error, setError] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);

  // get the alerts and keep fetching every 30 secs
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const fresh = await fetchAlerts();
        if (!cancelled) {
          setData(fresh);
          setUpdatedAt(new Date());
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      }
    };
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return { data, error, updatedAt };
};

export default useAlerts;