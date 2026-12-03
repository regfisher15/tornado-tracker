import { useEffect, useState } from "react";
import { fetchAlertsNear } from "../api";
import { REFRESH_MS } from "../constants";

const NEAR_RADIUS_MILES = 25;

const useNearMe = () => {
  const [me, setMe] = useState(null); // user lat and lon
  const [nearby, setNearby] = useState(null); // nearby alerts
  const [locError, setLocError] = useState(null);

  // once we know where the user is, fetch nearby alerts now and keep refreshing
  useEffect(() => {
    if (!me) return;
    let cancelled = false;
    const refresh = async () => {
      try {
        const result = await fetchAlertsNear(me.lat, me.lon, NEAR_RADIUS_MILES);
        if (!cancelled) {
          setNearby(result);
          setLocError(null);
        }
      } catch (e) {
        if (!cancelled) setLocError(e.message);
      }
    };
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [me]);

  // get user's location
  const locate = () => {
    if (!navigator.geolocation) {
      setLocError("Your browser doesn't support location.");
      return;
    }
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => setMe({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => setLocError("Couldn't get your location. Check your browser's permission."),
    );
  };

  const clear = () => {
    setMe(null);
    setNearby(null);
    setLocError(null);
  };

  return { me, nearby, locError, locate, clear, radiusMiles: NEAR_RADIUS_MILES };
};

export default useNearMe;