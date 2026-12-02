import { useState } from "react";
import { fetchAlertsNear } from "../api";

const NEAR_RADIUS_MILES = 50;

const useNearMe = () => {
  const [me, setMe] = useState(null); // user lat and lon
  const [nearby, setNearby] = useState(null); // nearby alerts
  const [locError, setLocError] = useState(null);

  // get user's location
  const locate = () => {
    if (!navigator.geolocation) {
      setLocError("Your browser doesn't support location.");
      return;
    }
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const result = await fetchAlertsNear(latitude, longitude, NEAR_RADIUS_MILES);
          setMe({ lat: latitude, lon: longitude });
          setNearby(result);
        } catch (e) {
          setLocError(e.message);
        }
      },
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