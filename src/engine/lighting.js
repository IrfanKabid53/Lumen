// Lighting presets. ev = EV100 of an average (18% grey) scene in that light, k = colour temperature (K).
// contrast: 0 flat/diffuse .. 1 hard sun. sunX: -1 (east/left) .. +1 (west/right), null = no direct sun.
// Values are typical photographic figures (sunny-16 family), not measurements of a specific place.

export const LIGHT_GROUPS = ["Daytime", "Sunrise & sunset", "Night", "Indoor"];

export const LIGHTS = [
  { id: "midday",   group: "Daytime", name: "Bright midday sun", ev: 15,   k: 5500, contrast: 0.95, sunX: 0,    haze: 0,    outdoor: true, hour: 12, sky: ["#4a86d6", "#a9cdf0"] },
  { id: "morning",  group: "Daytime", name: "Morning daylight",  ev: 14.3, k: 5000, contrast: 0.8,  sunX: -0.6, haze: 0.05, outdoor: true, hour: 9,  sky: ["#5b94dc", "#bcd8f2"] },
  { id: "afternoon",group: "Daytime", name: "Afternoon sunlight",ev: 14.5, k: 5400, contrast: 0.85, sunX: 0.5,  haze: 0.03, outdoor: true, hour: 15, sky: ["#4d89d8", "#b0d0f0"] },
  { id: "overcast", group: "Daytime", name: "Overcast sky",      ev: 12.5, k: 6500, contrast: 0.2,  sunX: null, haze: 0.1,  outdoor: true, hour: 12, sky: ["#8f98a3", "#c4c9cf"] },
  { id: "cloudy",   group: "Daytime", name: "Cloudy",            ev: 13,   k: 6200, contrast: 0.4,  sunX: null, haze: 0.08, outdoor: true, hour: 12, sky: ["#8aa0b8", "#c8d2dc"] },
  { id: "shade",    group: "Daytime", name: "Open shade",        ev: 12.3, k: 7500, contrast: 0.3,  sunX: null, haze: 0,    outdoor: true, hour: 12, sky: ["#5b86c4", "#9fc0e4"] },
  { id: "partial",  group: "Daytime", name: "Partial sunlight",  ev: 14,   k: 5800, contrast: 0.6,  sunX: 0.3,  haze: 0.05, outdoor: true, hour: 13, sky: ["#5a90d6", "#b4d3ee"] },

  { id: "sunrise",  group: "Sunrise & sunset", name: "Early sunrise",  ev: 9.5, k: 3400, contrast: 0.5, sunX: -1,   haze: 0.2,  outdoor: true, hour: 5.75, sky: ["#4a5f96", "#f2b585"] },
  { id: "golden",   group: "Sunrise & sunset", name: "Golden hour",    ev: 13,  k: 3800, contrast: 0.7, sunX: 0.85, haze: 0.12, outdoor: true, hour: 17.25, sky: ["#6f93cc", "#f0b87c"] },
  { id: "lateaft",  group: "Sunrise & sunset", name: "Late afternoon", ev: 13.7,k: 4800, contrast: 0.8, sunX: 0.7,  haze: 0.08, outdoor: true, hour: 16.25, sky: ["#5a90d6", "#c9d3dc"] },
  { id: "sunset",   group: "Sunrise & sunset", name: "Sunset",         ev: 11,  k: 3000, contrast: 0.45,sunX: 1,    haze: 0.25, outdoor: true, hour: 18.25, sky: ["#3c4382", "#f08a3c"] },
  { id: "blue",     group: "Sunrise & sunset", name: "Blue hour",      ev: 7,   k: 9500, contrast: 0.15,sunX: null, haze: 0.1,  outdoor: true, hour: 18.75, sky: ["#1c2a55", "#5a78b0"] },
  { id: "twilight", group: "Sunrise & sunset", name: "Twilight",       ev: 5,   k: 8000, contrast: 0.1, sunX: null, haze: 0.05, outdoor: true, hour: 19.25, sky: ["#10173a", "#3b4a7c"] },

  { id: "dark",     group: "Night", name: "Dark outdoors",     ev: -3,  k: 4200, contrast: 0.1, sunX: null, haze: 0, outdoor: true, hour: 23, sky: ["#02040a", "#0a1020"] },
  { id: "citylights",group:"Night", name: "City lights",       ev: 3,   k: 3800, contrast: 0.4, sunX: null, haze: 0.1, outdoor: true, hour: 22, sky: ["#070b1c", "#2a2438"] },
  { id: "street",   group: "Night", name: "Streetlights",      ev: 2.5, k: 2800, contrast: 0.5, sunX: null, haze: 0.05,outdoor: true, hour: 23, sky: ["#05070f", "#1a1620"] },
  { id: "moon",     group: "Night", name: "Moonlight",         ev: -3,  k: 4100, contrast: 0.3, sunX: null, haze: 0, outdoor: true, hour: 1, sky: ["#030611", "#101a30"] },
  { id: "lowroom",  group: "Night", name: "Indoor low light",  ev: 4,   k: 3200, contrast: 0.4, sunX: null, haze: 0, outdoor: false, hour: 21, sky: ["#1d1a18", "#2a2420"] },
  { id: "nightportrait", group: "Night", name: "Night portrait scene", ev: 4.5, k: 3500, contrast: 0.45, sunX: null, haze: 0.05, outdoor: true, hour: 22, sky: ["#070b1c", "#2a2438"] },
  { id: "nightland",group: "Night", name: "Night landscape",   ev: -2,  k: 4500, contrast: 0.2, sunX: null, haze: 0, outdoor: true, hour: 0, sky: ["#02040a", "#0b1226"] },

  { id: "window",   group: "Indoor", name: "Window light",     ev: 8.5, k: 6000, contrast: 0.7, sunX: -0.5, haze: 0, outdoor: false, hour: 11, sky: ["#a8b4c0", "#d8dce0"] },
  { id: "fluor",    group: "Indoor", name: "Fluorescent",      ev: 7.5, k: 4100, contrast: 0.3, sunX: null, haze: 0, outdoor: false, hour: 14, gShift: 0.08, sky: ["#b4b8b0", "#d4d8cc"] },
  { id: "tungsten", group: "Indoor", name: "Tungsten bulb",    ev: 6.5, k: 2900, contrast: 0.5, sunX: null, haze: 0, outdoor: false, hour: 20, sky: ["#2c2218", "#3a2c1c"] },
  { id: "led",      group: "Indoor", name: "LED lighting",     ev: 8,   k: 4500, contrast: 0.4, sunX: null, haze: 0, outdoor: false, hour: 14, sky: ["#b8b8b4", "#d8d8d4"] },
  { id: "mixed",    group: "Indoor", name: "Mixed lighting",   ev: 7,   k: 3800, contrast: 0.5, sunX: -0.4, haze: 0, outdoor: false, hour: 17, mixed: true, sky: ["#6a6458", "#8a7e6c"] },
  { id: "studio",   group: "Indoor", name: "Studio flash/strobe-lit", ev: 10, k: 5500, contrast: 0.5, sunX: -0.3, haze: 0, outdoor: false, hour: 12, sky: ["#2a2a2e", "#3a3a40"] },
];

export const WEATHER = {
  sunny:  { name: "Sunny",  ev: 0,    k: 0,   contrast: 1,   haze: 0 },
  cloudy: { name: "Cloudy", ev: -1.5, k: 700, contrast: 0.5, haze: 0.05 },
  foggy:  { name: "Foggy",  ev: -2,   k: 300, contrast: 0.3, haze: 0.6 },
  rainy:  { name: "Rainy",  ev: -3,   k: 900, contrast: 0.3, haze: 0.3 },
  snowy:  { name: "Snowy",  ev: -1,   k: 500, contrast: 0.45,haze: 0.35 },
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;

/** Sun elevation (degrees) for a generic mid-latitude equinox day. Negative = below horizon. */
export const sunElevation = (hour) => 62 * Math.sin((Math.PI * (hour - 6)) / 12);

/** Continuous time-of-day model used by the hour slider. */
export function lightFromHour(hour) {
  const elev = sunElevation(hour);
  let ev, k, contrast;
  if (elev >= 0) {
    const s = Math.sin((elev * Math.PI) / 180);
    ev = 8.5 + 6.5 * Math.pow(s, 0.55);
    k = 3000 + 2500 * Math.pow(s, 0.5);
    contrast = clamp(0.2 + 0.8 * s * 1.1, 0.2, 0.95);
  } else if (elev > -6) {
    const t = -elev / 6;
    ev = lerp(8.5, 5, t); k = lerp(3000, 9000, t); contrast = lerp(0.25, 0.1, t);
  } else if (elev > -18) {
    const t = (-elev - 6) / 12;
    ev = lerp(5, -3, t); k = lerp(9000, 4300, t); contrast = 0.1;
  } else { ev = -3; k = 4200; contrast = 0.1; }
  const day = clamp((elev + 6) / 12, 0, 1);
  const sky = day > 0.6 ? ["#4d88d6", "#b0d0ee"] : day > 0.2 ? ["#4a5f96", "#f0b37f"] : day > 0.05 ? ["#1c2a55", "#5a78b0"] : ["#02040a", "#0a1020"];
  return {
    id: "custom", name: `Sun model ${formatHour(hour)}`, ev, k, contrast, sunX: elev > 0 ? -Math.cos((Math.PI * (hour - 6)) / 12) : null,
    haze: elev > 0 && elev < 12 ? 0.15 : 0.03, outdoor: true, hour, sky, gShift: 0,
  };
}

export function formatHour(h) {
  const hh = Math.floor(h) % 24, mm = Math.round((h - Math.floor(h)) * 60);
  return String(hh).padStart(2, "0") + ":" + String(mm === 60 ? 0 : mm).padStart(2, "0");
}

/** Resolve state -> final lighting description (weather applied to outdoor lights only). */
export function resolveLighting(state) {
  const base = state.useHour ? lightFromHour(state.hour) : (LIGHTS.find((l) => l.id === state.lightPreset) || LIGHTS[0]);
  const w = WEATHER[state.weather] || WEATHER.sunny;
  const applies = base.outdoor && w !== WEATHER.sunny && base.ev > 4;
  const out = { ...base, gShift: base.gShift || 0 };
  if (applies) {
    out.ev = base.ev + w.ev; out.k = base.k + w.k; out.contrast = base.contrast * w.contrast;
    out.haze = Math.min(0.85, base.haze + w.haze); out.sunX = w.contrast < 0.5 ? null : base.sunX;
    out.weather = state.weather;
  }
  out.ev += state.lightEVShift || 0;
  return out;
}
