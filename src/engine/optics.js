// Optics: sensor formats, field of view, depth of field, defocus blur, diffraction, motion blur.
// All lengths in millimetres unless stated.

export const SENSORS = {
  apsc:  { id: "apsc",  name: "APS-C Canon (EOS 1100D) 22.2×14.7", w: 22.2, h: 14.7, coc: 0.019 },
  ff:    { id: "ff",    name: "Full frame 36×24",                  w: 36,   h: 24,   coc: 0.029 },
  mft:   { id: "mft",   name: "Micro Four Thirds 17.3×13",         w: 17.3, h: 13,   coc: 0.015 },
  oneinch:{ id: "oneinch", name: "1-inch 13.2×8.8",               w: 13.2, h: 8.8,  coc: 0.011 },
};

export const FF_DIAGONAL = Math.hypot(36, 24);
export const diagonal = (s) => Math.hypot(s.w, s.h);
export const cropFactor = (s) => FF_DIAGONAL / diagonal(s);

/** Angles of view in degrees for a rectilinear lens focused at infinity. */
export function fieldOfView(f, sensor) {
  const a = (len) => (2 * Math.atan(len / (2 * f)) * 180) / Math.PI;
  return { h: a(sensor.w), v: a(sensor.h), d: a(diagonal(sensor)) };
}

export const equivalentFocal = (f, sensor) => f * cropFactor(sensor);

export function lensClass(f, sensor) {
  const eq = equivalentFocal(f, sensor);
  if (eq < 24) return "ultra-wide";
  if (eq < 40) return "wide-angle";
  if (eq < 70) return "normal";
  if (eq < 135) return "short telephoto";
  return "telephoto";
}

export const hyperfocal = (f, N, c) => (f * f) / (N * c) + f;

/**
 * Depth of field for a lens focused at s (mm).
 * Returns near/far limits in mm (far = Infinity beyond the hyperfocal distance).
 */
export function depthOfField(f, N, s, c) {
  const H = hyperfocal(f, N, c);
  const near = (s * (H - f)) / (H + s - 2 * f);
  const far = s >= H ? Infinity : (s * (H - f)) / (H - s);
  return { H, near, far, total: far === Infinity ? Infinity : far - near };
}

/**
 * Diameter (mm, on the sensor) of the blur disc for an object at distance d when focused at s.
 * b = f^2 |d - s| / ( N (s - f) d )
 */
export function blurDiscMM(f, N, s, d) {
  if (s <= f) return 0;
  return (f * f * Math.abs(d - s)) / (N * (s - f) * d);
}

/** Diameter of the Airy disc (mm) for green light: 2.44 * lambda * N */
export const airyDiscMM = (N) => 2.44 * 0.00055 * N;

/** mm on sensor -> pixels of an output image of width widthPx. */
export const mmToPx = (mm, sensor, widthPx) => (mm / sensor.w) * widthPx;

/**
 * Image-plane speed (mm/s) of a subject moving across the frame at v (m/s) at distance d (m).
 * Camera pan rate omega (rad/s) is subtracted.
 */
export const imageSpeedMM = (f, v, d, omega = 0) => f * (v / d - omega);

/** Handheld shake: angular jitter rate (rad/s). Approximation used by the simulator. */
export const SHAKE_RATE = 0.05;
export const shakeBlurMM = (f, t) => f * SHAKE_RATE * t;

/** Classic reciprocal rule (using 35mm-equivalent focal length). */
export const handheldLimit = (f, sensor) => 1 / Math.max(equivalentFocal(f, sensor), 1);

export const metersToMM = (m) => m * 1000;
