// White balance. Uses a blackbody-colour approximation (Tanner Helland) converted to linear RGB.
// The colour cast applied to the image = illuminant colour / white-balance setting colour.
// If both match, the cast is neutral (1,1,1).

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

export function kelvinToRGB(K) {
  const t = Math.max(1000, Math.min(40000, K)) / 100;
  let r, g, b;
  r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492;
  b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const c = [r, g, b].map((v) => toLin(clamp01(v / 255)));
  const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return c.map((v) => v / y); // luminance-normalised linear RGB
}

/** Canon-style presets (Kelvin values are the figures Canon documents for the EOS line). */
export const WB_PRESETS = {
  auto:      { name: "Auto (AWB)",        k: null, g: 0, note: "Camera estimates the light; usually slightly under-corrects strong casts." },
  daylight:  { name: "Daylight",          k: 5200, g: 0, note: "Approx. 5200 K" },
  shade:     { name: "Shade",             k: 7000, g: 0, note: "Approx. 7000 K – warms the blue cast of open shade." },
  cloudy:    { name: "Cloudy",            k: 6000, g: 0, note: "Approx. 6000 K" },
  tungsten:  { name: "Tungsten light",    k: 3200, g: 0, note: "Approx. 3200 K – cools the orange cast of bulbs." },
  fluor:     { name: "White fluorescent", k: 4000, g: 0.08, note: "Approx. 4000 K with green-magenta correction." },
  flash:     { name: "Flash",             k: 6000, g: 0, note: "Approx. 6000 K" },
  custom:    { name: "Custom (use Kelvin)", k: null, g: 0, note: "Set the Kelvin slider yourself. (On the camera, Custom WB is set from a photo of a white/grey reference.)" },
};

const mired = (k) => 1e6 / k;

/** Colour temperature the camera applies for a given state & scene light. */
export function wbKelvin(state, light) {
  if (state.wb === "auto") {
    // AWB: corrects most (not all) of the cast, in mired space. Mixed light leaves more residual cast.
    const keep = light.mixed ? 0.45 : 0.9;
    const m = keep * mired(light.k) + (1 - keep) * mired(5500);
    return 1e6 / m;
  }
  if (state.wb === "custom") return state.wbK;
  return WB_PRESETS[state.wb].k;
}

export function wbGreen(state, light) {
  if (state.wb === "auto") return (light.gShift || 0) * 0.85;
  if (state.wb === "custom") return 0;
  return WB_PRESETS[state.wb].g;
}

/** Returns linear RGB multipliers that the pipeline applies to the (illuminated) scene. */
export function colourCast(state, light) {
  const ill = kelvinToRGB(light.k);
  const wb = kelvinToRGB(wbKelvin(state, light));
  const gi = 1 + (light.gShift || 0), gw = 1 + wbGreen(state, light);
  const m = [ill[0] / wb[0], (ill[1] * gi) / (wb[1] * gw), ill[2] / wb[2]];
  const y = 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
  return m.map((v) => v / y);
}

export function describeCast(m) {
  const warm = m[0] / m[2];
  if (warm > 1.35) return "strong warm (orange) cast";
  if (warm > 1.12) return "warm cast";
  if (warm < 0.74) return "strong cool (blue) cast";
  if (warm < 0.9) return "cool cast";
  return "close to neutral";
}
