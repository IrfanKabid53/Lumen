// Noise model. Shot noise follows the number of photons actually captured (light, not ISO).
// Read noise is added in the electronics and is expressed in electrons, falling as ISO rises
// (the gain amplifies the signal before most downstream noise is added).
// Constants are plausible for a 2011 APS-C CMOS sensor; they are approximations, not measurements.

export const MIDGREY_ELECTRONS_ISO100 = 4000; // electrons for an 18% grey pixel at correct exposure, ISO 100
const READ_NOISE_E = { 100: 9, 200: 7, 400: 5.5, 800: 4.5, 1600: 3.8, 3200: 3.4, 6400: 3.2 };

export function readNoise(iso) {
  const keys = Object.keys(READ_NOISE_E).map(Number);
  const nearest = keys.reduce((a, b) => (Math.abs(b - iso) < Math.abs(a - iso) ? b : a));
  return READ_NOISE_E[nearest];
}

/** Photons (electrons) in a pixel with linear scene value `base` (0.18 = mid grey) given captured light stops. */
export const electrons = (base, lightStops) => MIDGREY_ELECTRONS_ISO100 * (Math.max(base, 1e-4) / 0.18) * 2 ** lightStops;

/** Relative noise (1/SNR) of a pixel. */
export function relNoise(base, lightStops, iso, nrFactor = 1) {
  const n = electrons(base, lightStops);
  const r = readNoise(iso);
  return (Math.sqrt(n + r * r) / n) * nrFactor;
}

/** Signal-to-noise ratio of a mid-grey patch (for the UI readout). */
export function midtoneSNR(lightStops, iso) {
  const n = electrons(0.18, lightStops);
  return n / Math.sqrt(n + readNoise(iso) ** 2);
}

/** Qualitative noise description from SNR. */
export function noiseLabel(snr) {
  if (snr > 40) return "very clean";
  if (snr > 20) return "clean";
  if (snr > 12) return "slightly noisy";
  if (snr > 7) return "noisy";
  return "very noisy";
}

/** Deterministic RNG (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Approximately gaussian (sum of 3 uniforms, unit variance). */
export const gauss = (r) => (r() + r() + r() - 1.5) * 2;
