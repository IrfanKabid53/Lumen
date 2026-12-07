// Exposure math. Everything is expressed in stops (powers of two).
// Apertures are indexed in 1/3-stop steps from f/1.0:  N = 2^(i/6)
// Shutter speeds are indexed in 1/3-stop steps from 30" (true 32 s): t = 2^((15-i)/3)
// Labels are the nominal numbers printed on a camera; calculations use the true values.

export const APERTURE_LABELS = ["1.0","1.1","1.2","1.4","1.6","1.8","2","2.2","2.5","2.8","3.2","3.5","4","4.5","5","5.6","6.3","7.1","8","9","10","11","13","14","16","18","20","22","25","29","32"];

export const SHUTTER_LABELS = [
  '30"','25"','20"','15"','13"','10"','8"','6"','5"','4"','3.2"','2.5"','2"','1.6"','1.3"','1"','0.8"','0.6"','0.5"','0.4"','0.3"',
  "1/4","1/5","1/6","1/8","1/10","1/13","1/15","1/20","1/25","1/30","1/40","1/50","1/60","1/80","1/100","1/125","1/160","1/200",
  "1/250","1/320","1/400","1/500","1/640","1/800","1/1000","1/1250","1/1600","1/2000","1/2500","1/3200","1/4000",
];

export const ISO_STOPS = [100, 200, 400, 800, 1600, 3200, 6400];

export const apertureN = (i) => 2 ** (i / 6);
export const apertureLabel = (i) => "f/" + APERTURE_LABELS[Math.max(0, Math.min(APERTURE_LABELS.length - 1, i))];
export const apertureIndexOf = (N) => Math.round(6 * Math.log2(N));
export const shutterT = (i) => 2 ** ((15 - i) / 3);
export const shutterIndexOf = (t) => Math.max(0, Math.min(SHUTTER_LABELS.length - 1, Math.round(15 - 3 * Math.log2(t))));
export const shutterLabel = (i) => SHUTTER_LABELS[Math.max(0, Math.min(SHUTTER_LABELS.length - 1, i))];
export const shutterIndexFromLabel = (s) => SHUTTER_LABELS.indexOf(s);

/** EV at ISO 100 for an aperture/shutter pair: EV = log2(N^2 / t) */
export const ev100 = (N, t) => Math.log2((N * N) / t);

export const isoStops = (iso) => Math.log2(iso / 100);

/** Light reaching the sensor, in stops relative to the "ISO-100 correct" reference. */
export const lightStops = (sceneEV, N, t) => sceneEV - ev100(N, t);

/** Image brightness offset in stops: captured light + ISO amplification. 0 = correctly exposed. */
export function brightnessOffset(sceneEV, N, t, iso) {
  return lightStops(sceneEV, N, t) + isoStops(iso);
}

/** Relative light through an aperture compared with f/1 (1 = f/1, 0.5 = f/1.4 ...). */
export const relativeLight = (N) => 1 / (N * N);

export function formatStops(x) {
  const r = Math.round(x * 3) / 3;
  const sign = r > 0 ? "+" : r < 0 ? "−" : "";
  const a = Math.abs(r);
  const whole = Math.floor(a + 1e-9);
  const frac = Math.round((a - whole) * 3);
  const f = frac === 0 ? "" : frac === 1 ? "⅓" : "⅔";
  const body = (whole === 0 && f) ? f : String(whole) + f;
  return (r === 0 ? "0" : sign + body) + " EV";
}

export function formatDuration(t) {
  if (t >= 1) return t.toFixed(t >= 10 ? 0 : 1) + " s";
  return "1/" + Math.round(1 / t) + " s";
}
