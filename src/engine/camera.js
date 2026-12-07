// Canon EOS 1100D (Rebel T3) profile, lens profiles and the exposure solver
// (shooting modes, metering, exposure compensation, Auto ISO).

import {
  apertureN, apertureIndexOf, shutterT, shutterIndexOf, ISO_STOPS,
  ev100, isoStops, brightnessOffset, lightStops,
} from "./exposure.js";
import { SENSORS, handheldLimit } from "./optics.js";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Specifications checked against Canon's published spec page (sg.canon / id.canon support 6200097700),
 *  with dpreview / TechRadar / the-digital-picture used as cross-checks. See reference view for the list. */
export const CAMERA_1100D = {
  name: "Canon EOS 1100D (EOS Rebel T3 / EOS Kiss X50)",
  sensor: "APS-C CMOS, 22.2 × 14.7 mm, 12.2 effective megapixels (4272 × 2848)",
  crop: 1.6,
  processor: "DIGIC 4",
  mount: "Canon EF / EF-S",
  iso: { range: [100, 6400], increments: "whole stops (100, 200, 400, 800, 1600, 3200, 6400)", auto: "Auto ISO within 100–6400 (Basic Zone modes: 100–3200 set automatically)", expanded: "None — the 1100D has no expanded (H) ISO setting." },
  shutter: "30 s to 1/4000 s plus Bulb, 1/3 or 1/2-stop steps; X-sync 1/200 s",
  metering: ["Evaluative (linked to all AF points)", "Partial (approx. 10% of viewfinder, centre)", "Centre-weighted average"],
  meteringRange: "EV 1–20 (ISO 100, EF 50mm f/1.4) per Canon",
  af: { points: 9, type: "TTL secondary image-registration, phase detection", modes: ["One-Shot AF", "AI Servo AF", "AI Focus AF", "Manual focus"], note: "9 points, centre point is cross-type. Contrast-detect Live View AF (Quick / Live mode) is slow." },
  expComp: "±2 EV in 1/3 or 1/2-stop steps",
  flash: { builtIn: "Retractable pop-up, guide number approx. 9.2 (m, ISO 100) / 13 at ISO 200", coverage: "approx. 17mm lens angle of view (27mm equivalent)", recycle: "approx. 2 s", eTTL: "E-TTL II", note: "Flash exposure compensation, FE lock, red-eye reduction lamp and high-speed sync indicator appear in Canon's viewfinder information." },
  modes: {
    creative: ["P (Program AE)", "Tv (Shutter priority)", "Av (Aperture priority)", "M (Manual)", "A-DEP (Automatic depth of field)"],
    basic: ["Full Auto", "Flash Off", "Creative Auto", "Portrait", "Landscape", "Close-up", "Sports", "Night Portrait"],
  },
  drive: "Up to 3 fps",
  imageProcessing: ["Auto Lighting Optimizer", "Highlight Tone Priority", "Noise reduction for long exposures and high ISO"],
};

export const LENSES = {
  kit:   { id: "kit",   name: "EF-S 18–55mm (kit zoom)", fMin: 18, fMax: 55, open: [[18, 3.5], [24, 4], [35, 4.5], [45, 5], [55, 5.6]], minN: 22, minFocus: 0.25, note: "Variable maximum aperture f/3.5–5.6. Exact breakpoints differ between lens versions, so these are approximate." },
  tele:  { id: "tele",  name: "EF-S 55–250mm (telephoto zoom)", fMin: 55, fMax: 250, open: [[55, 4], [85, 4.5], [135, 5], [200, 5.6], [250, 5.6]], minN: 32, minFocus: 1.1, note: "Variable maximum aperture f/4–5.6. Breakpoints are approximate." },
  prime: { id: "prime", name: "Generic 50mm f/1.4 prime", fMin: 50, fMax: 50, open: [[50, 1.4]], minN: 22, minFocus: 0.45, note: "Generic lens profile (not a specific Canon model)." },
  wide:  { id: "wide",  name: "Generic wide zoom 10–22mm", fMin: 10, fMax: 22, open: [[10, 3.5], [22, 4.5]], minN: 22, minFocus: 0.25, note: "Generic lens profile." },
  telegen: { id: "telegen", name: "Generic telephoto 70–200mm f/2.8", fMin: 70, fMax: 200, open: [[70, 2.8], [200, 2.8]], minN: 32, minFocus: 1.2, note: "Generic lens profile with constant f/2.8." },
  custom: { id: "custom", name: "Custom lens", fMin: 18, fMax: 200, open: [[18, 3.5], [200, 5.6]], minN: 22, minFocus: 0.3, note: "Edit the limits below." },
};

export function lensOf(state) {
  const base = LENSES[state.lens] || LENSES.kit;
  if (base.id !== "custom") return base;
  const c = state.customLens || {};
  const fMin = c.fMin ?? 18, fMax = Math.max(c.fMax ?? 200, fMin);
  return { ...base, fMin, fMax, open: [[fMin, c.openMin ?? 3.5], [fMax, c.openMax ?? 5.6]], minN: c.minN ?? 22 };
}

/** Widest aperture (f-number) at a focal length — interpolated in log space between the lens breakpoints. */
export function maxApertureN(lens, f) {
  const pts = lens.open;
  if (pts.length === 1 || f <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (f <= pts[i][0]) {
      const [f0, n0] = pts[i - 1], [f1, n1] = pts[i];
      const t = (Math.log(f) - Math.log(f0)) / (Math.log(f1) - Math.log(f0));
      return Math.exp(Math.log(n0) + t * (Math.log(n1) - Math.log(n0)));
    }
  }
  return pts[pts.length - 1][1];
}

export function apertureRange(lens, f) {
  return { open: Math.ceil(apertureIndexOf(maxApertureN(lens, f)) - 0.4), closed: apertureIndexOf(lens.minN) };
}

export const MODES = {
  auto: { name: "Auto", short: "A+", desc: "Full Auto: the camera chooses aperture, shutter speed and ISO (up to ISO 3200), uses evaluative metering and offers no exposure compensation." },
  P:    { name: "Program AE", short: "P", desc: "The camera picks both aperture and shutter speed along a 'program line'. You still control ISO, metering and exposure compensation." },
  Tv:   { name: "Shutter priority", short: "Tv", desc: "You pick the shutter speed to control motion; the camera chooses the aperture that gives correct exposure." },
  Av:   { name: "Aperture priority", short: "Av", desc: "You pick the aperture to control depth of field; the camera chooses the shutter speed that gives correct exposure." },
  M:    { name: "Manual", short: "M", desc: "You pick aperture, shutter speed and ISO yourself; the exposure level indicator shows how far you are from the meter's suggestion." },
};

/** Metering: scene.zones gives the subject and surround brightness in stops relative to an 18% grey card. */
export const METERING = {
  evaluative: { name: "Evaluative", desc: "Divides the frame into 63 zones and weighs them intelligently; it tries to detect backlighting and favours the subject area." },
  partial:    { name: "Partial", desc: "Reads only about 10% of the frame at the centre. Good for backlit subjects, but it ignores everything else." },
  cwa:        { name: "Centre-weighted average", desc: "Averages the whole frame but gives the most weight to the centre." },
};

export function meterReading(L, zones, mode) {
  const s = zones?.subject ?? 0, b = zones?.surround ?? 0;
  let ws;
  if (zones?.ws && zones.ws[mode] !== undefined) ws = zones.ws[mode]; // scene override (e.g. tiny bright Moon)
  else if (mode === "partial") ws = 1;
  else if (mode === "cwa") ws = 0.65;
  else ws = b - s >= 1.5 ? 0.8 : b - s <= -1.5 ? 0.7 : 0.6; // evaluative leans toward the subject when it detects contrast
  return L + ws * s + (1 - ws) * b;
}

const SYNC_IDX = 38; // 1/200
const MAX_SHUTTER_IDX = 51; // 1/4000
const MIN_SHUTTER_IDX = 0;  // 30 s

/**
 * Solve exposure for the given state. Returns the effective N, t, ISO and what the camera did.
 */
export function solve(state, scene, light) {
  const lens = lensOf(state);
  const f = clamp(state.focal, lens.fMin, lens.fMax);
  const sensor = SENSORS[state.sensor] || SENSORS.apsc;
  const { open, closed } = apertureRange(lens, f);
  const L = light.ev;
  const mode = state.mode;
  const meteringMode = mode === "auto" ? "evaluative" : state.metering;
  const meterEV = meterReading(L, scene?.zones, meteringMode);

  const isoAuto = mode === "auto" || state.isoAuto;
  const maxISO = mode === "auto" ? 3200 : 6400;
  const compApplies = mode === "P" || mode === "Tv" || mode === "Av" || (mode === "M" && isoAuto);
  const comp = compApplies ? state.comp / 3 : 0;
  const tLimit = state.tripod ? Infinity : handheldLimit(f, sensor);

  const minIso = state.htp ? 200 : 100;
  const userAp = clamp(state.apIdx, open, closed);
  const userSh = clamp(state.shIdx, MIN_SHUTTER_IDX, MAX_SHUTTER_IDX);
  const notes = [];

  const attempt = (iso) => {
    const target = meterEV - comp + isoStops(iso); // EV (ISO 100 scale) the camera aims for
    let ap = userAp, sh = userSh, ok = true;
    if (mode === "Av") {
      sh = shutterIndexOf(ap2(ap) ** 2 / 2 ** target);
      const t = shutterT(sh);
      ok = state.tripod || t <= tLimit || sh >= MAX_SHUTTER_IDX;
      if (!ok && sh === MIN_SHUTTER_IDX) ok = true;
    } else if (mode === "Tv") {
      const N = Math.sqrt(shutterT(sh) * 2 ** target);
      ap = clamp(apertureIndexOf(N), open - 100, closed + 100);
      ok = ap >= open; // too dim for this shutter speed at the widest aperture -> try higher ISO
    } else if (mode === "P" || mode === "auto") {
      ap = clamp(Math.round(1.2 * target + 1.5), open, closed);
      sh = shutterIndexOf(ap2(ap) ** 2 / 2 ** target);
      if (!state.tripod && shutterT(sh) > tLimit) { ap = open; sh = shutterIndexOf(ap2(ap) ** 2 / 2 ** target); }
      ok = state.tripod || shutterT(sh) <= tLimit || sh >= MAX_SHUTTER_IDX;
    }
    return { ap, sh, ok };
  };

  let iso = Math.max(state.iso, minIso), res;
  if (mode === "M") {
    res = { ap: userAp, sh: userSh };
    if (isoAuto) {
      const need = ev100(apertureN(res.ap), shutterT(res.sh)) - meterEV + comp;
      iso = 100 * 2 ** clamp(Math.round(need), Math.round(Math.log2(minIso / 100)), Math.round(Math.log2(maxISO / 100)));
    }
  } else if (isoAuto) {
    const list = ISO_STOPS.filter((i) => i <= maxISO && i >= minIso);
    for (const cand of list) { iso = cand; res = attempt(cand); if (res.ok) break; }
  } else {
    res = attempt(iso);
  }

  let ap = res.ap, sh = res.sh;
  const apClamped = ap < open || ap > closed;
  ap = clamp(ap, open, closed);
  sh = clamp(sh, MIN_SHUTTER_IDX, MAX_SHUTTER_IDX);
  if (state.flash && mode !== "M") sh = Math.max(sh, SYNC_IDX); // built-in flash: shutter cannot be faster than 1/200 s (X-sync)
  const N = apertureN(ap), t = shutterT(sh);

  const lightSt = lightStops(L, N, t);
  const offset = brightnessOffset(L, N, t, iso);
  const targetEV = meterEV - comp + isoStops(iso);
  const meterLevel = targetEV - ev100(N, t); // viewfinder-style indicator: + = brighter than the meter wants

  if (mode !== "M" && Math.abs(meterLevel) > 0.5 && !state.flash) {
    if (meterLevel > 0) notes.push(sh === MIN_SHUTTER_IDX ? "Even 30 s isn't slow enough here — the image will be overexposed." : "Aperture/shutter limits reached: the image will be overexposed.");
    else notes.push(sh === MAX_SHUTTER_IDX || apClamped ? "The camera has run out of range (fastest shutter / smallest aperture): the image will be underexposed." : "The camera can't gather enough light: the image will be underexposed.");
  }
  if (mode === "Tv" && ap <= open && meterLevel > 0.3) notes.push("The widest aperture of the lens is blinking in the real viewfinder: it cannot let in enough light for this shutter speed.");

  return {
    focal: f, lens, sensor, apIdx: ap, shIdx: sh, N, t, iso, isoAuto, mode,
    apRange: { open, closed }, comp, compApplies, meterEV, meteringMode, meterLevel,
    sceneEV: L, lightStops: lightSt, offset, ev: ev100(N, t), tLimit, notes,
  };
}

function ap2(i) { return apertureN(i); }
