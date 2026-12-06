export const EVENT_STYLES = {
  "Tornado Warning": { color: "#d62828", label: "Tornado Warning", rank: 1 },
  "Flash Flood Warning": { color: "#2a9d8f", label: "Flash Flood Warning", rank: 2 },
  "Severe Thunderstorm Warning": { color: "#7b2cbf", label: "T-Storm Warning", rank: 3 },
  "Tornado Watch": { color: "#f4a100", label: "Tornado Watch", rank: 4 },
  "Severe Thunderstorm Watch": { color: "#3a86ff", label: "T-Storm Watch", rank: 5 },
};

export const styleFor = (event) => EVENT_STYLES[event]?.color ?? "#555";
export const labelFor = (event) => EVENT_STYLES[event]?.label ?? event;

export const rankFor = (event) => EVENT_STYLES[event]?.rank ?? 99;
export const isWatch = (event) => event.endsWith("Watch");