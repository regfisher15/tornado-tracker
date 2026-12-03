export const EVENT_STYLES = {
  "Tornado Warning": { color: "#d62828", label: "Tornado Warning" },
  "Tornado Watch": { color: "#f4a100", label: "Tornado Watch" },
  "Severe Thunderstorm Warning": { color: "#7b2cbf", label: "T-Storm Warning" },
  "Severe Thunderstorm Watch": { color: "#3a86ff", label: "T-Storm Watch" },
  "Flash Flood Warning": { color: "#2a9d8f", label: "Flash Flood Warning" },
};

export const styleFor = (event) => EVENT_STYLES[event]?.color ?? "#555";
export const labelFor = (event) => EVENT_STYLES[event]?.label ?? event;