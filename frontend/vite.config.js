import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In Docker the backend is reachable at http://backend:8000; locally at localhost.
const apiTarget = process.env.VITE_API_PROXY || "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { 
      "/api": apiTarget,
      "/ws": { target: apiTarget, ws: true},
    },
    watch: { usePolling: true, interval: 300 },
  },
});
