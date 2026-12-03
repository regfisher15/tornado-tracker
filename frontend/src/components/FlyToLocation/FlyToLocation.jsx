import { useEffect } from "react";
import { useMap } from "react-leaflet";

const FlyToLocation = ({ position }) => {
    const map = useMap();

    useEffect(() => {
        if (position) map.flyTo([position.lat, position.lon], 9);
    }, [position, map]);

    return null;
};

export default FlyToLocation;