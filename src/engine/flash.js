// Built-in flash model for the EOS 1100D (E-TTL II, guide number ~9.2 m at ISO 100 per Canon's spec page).
// Flash output is expressed relative to "correct exposure" for the current aperture/ISO, which makes it
// independent of shutter speed (flash duration is far shorter than any shutter speed) — the physical reason
// why shutter speed controls ambient light but not flash brightness.

export const GN_100 = 9.2;           // metres, ISO 100
export const X_SYNC = 1 / 200;       // fastest shutter speed that exposes the whole frame with the built-in flash
export const RECYCLE_S = 2;

/** Maximum flash exposure at distance d (m) relative to "correct exposure" (1 = exactly right). */
export const maxFlashRel = (N, iso, d) => ((GN_100 * Math.sqrt(iso / 100)) / (N * d)) ** 2;

/** Max distance (m) at which full power still gives correct exposure. */
export const flashRange = (N, iso) => (GN_100 * Math.sqrt(iso / 100)) / N;

/**
 * Flash contribution at the subject.
 * ambientSubject: ambient light on the subject relative to correct exposure (2^stops).
 * E-TTL II aims for a correct total exposure on the subject: it adds what ambient is missing, scaled by FEC.
 */
export function flashAtSubject({ N, iso, d, ambientSubject, fec = 0 }) {
  const max = maxFlashRel(N, iso, d);
  const wanted = Math.max(0, 1 - ambientSubject) * 2 ** fec + (fec > 0 ? Math.min(ambientSubject, 1) * (2 ** fec - 1) * 0.5 : 0);
  const rel = Math.min(max, wanted);
  return { rel, max, wanted, limited: wanted > max, output: max > 0 ? rel / max : 0, range: flashRange(N, iso) };
}

/** Fraction of the frame height that receives flash light when shutter t is faster than X-sync (focal-plane shutter). */
export const litFraction = (t) => (t >= X_SYNC ? 1 : Math.max(0.04, t / X_SYNC));

/** Inverse-square: how much light a layer at distance d receives compared with the subject at ds. */
export const falloff = (ds, d) => Math.min(25, (ds / d) ** 2);
