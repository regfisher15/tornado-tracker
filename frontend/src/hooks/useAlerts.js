import { useEffect, useState } from "react";

const RECONNECT_MS = 3_000;

const socketUrl = () => {
  const protocol = window.location.protocol === "https:" ? "wss" : "ws";
  return `${protocol}://${window.location.host}/ws/alerts`;
};

const useAlerts = () => {
  const [data, setData] = useState({ type: "FeatureCollection", features: [] });
  const [connected, setConnected] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    let socket;
    let retryTimer;
    let closedByUs = false;

    const connect = () => {
      socket = new WebSocket(socketUrl());

      socket.onopen = () => setConnected(true);

      socket.onmessage = (event) => {
        setData(JSON.parse(event.data));
        setUpdatedAt(new Date());
      };

      socket.onclose = () => {
        setConnected(false);
        if (!closedByUs) retryTimer = setTimeout(connect, RECONNECT_MS);
      };
    };

    connect();

    return () => {
      closedByUs = true;
      clearTimeout(retryTimer);
      socket.close();
    };
  }, []);

  return { data, connected, updatedAt };
};

export default useAlerts;