// Plain-language explanations of what the last change did, based on the numbers the engine produced.
import { apertureLabel, shutterLabel, formatDuration, formatStops, isoStops } from "../engine/exposure.js";
import { midtoneSNR, noiseLabel } from "../engine/noise.js";
import { handheldLimit } from "../engine/optics.js";
import { describeCast } from "../engine/whitebalance.js";
import { LIGHTS } from "../engine/lighting.js";

const fmtDist = (mm) => (mm === Infinity ? "infinity" : mm >= 1000 ? (mm / 1000).toFixed(mm > 20000 ? 0 : 2) + " m" : (mm / 10).toFixed(1) + " cm");
const px = (x) => (x < 0.1 ? "<0.1" : x.toFixed(x < 10 ? 1 : 0)) + " px";

export function metrics(vm) {
  const { d, info, state } = vm;
  const bg = info.layers.find((l) => l.role === "bg") || info.layers[info.layers.length - 1];
  const moving = info.layers.find((l) => l.role === "subject" && l.blurLen !== undefined) || info.layers.find((l) => l.blurLen > 0);
  const mover = d.scene.layers.find((l) => l.motion?.v && l.role === "subject") || d.scene.layers.find((l) => l.motion?.v && l.role !== "bg");
  return {
    N: d.sol.N, t: d.sol.t, iso: d.sol.iso, offset: d.sol.offset, light: d.sol.lightStops,
    bgBlur: bg ? bg.defocusPx : 0, motionPx: mover ? info.layers.find((l) => l.id === mover.id)?.blurLen ?? 0 : null,
    dofTotal: d.dof.total, near: d.dof.near, far: d.dof.far, snr: midtoneSNR(d.sol.lightStops, d.sol.iso),
    focal: d.sol.focal, state: JSON.parse(JSON.stringify(state)), d, hasMover: !!mover, cast: info.cast,
  };
}

export function explain(prev, cur) {
  const out = [];
  const a = prev.state, b = cur.state;
  if (a.scene !== b.scene) out.push(`New scene: ${cur.d.scene.name}. Your camera settings stay as they were — notice whether the exposure is still right for this light.`);
  if (a.mode !== b.mode) out.push(`Mode ${a.mode} → ${b.mode}: ${cur.d.sol.mode === "M" ? "you now control all three exposure settings" : "the camera now sets part of the exposure for you, to keep the meter at its target"}.`);

  const dN = 2 * Math.log2(prev.N / cur.N);
  if (Math.abs(dN) > 0.1) {
    out.push(`Aperture ${apertureLabel(a.mode === "M" || a.mode === "Av" ? a.apIdx : prev.d.sol.apIdx)} → ${apertureLabel(cur.d.sol.apIdx)}: the opening is ${Math.abs(dN).toFixed(1)} stop${Math.abs(dN) > 1.05 ? "s" : ""} ${dN > 0 ? "wider (more light)" : "narrower (less light)"}.`);
    out.push(`Depth of field: ${fmtDist(prev.dofTotal)} → ${fmtDist(cur.dofTotal)} deep. Background blur disc: ${px(prev.bgBlur)} → ${px(cur.bgBlur)}. ${dN > 0 ? "A wider aperture makes the sharp zone thinner, so the subject separates from the background." : "A narrower aperture deepens the sharp zone and also adds a little diffraction softness."}`);
  }
  const dT = Math.log2(cur.t / prev.t);
  if (Math.abs(dT) > 0.1) {
    out.push(`Shutter ${formatDuration(prev.t)} → ${formatDuration(cur.t)}: ${Math.abs(dT).toFixed(1)} stop${Math.abs(dT) > 1.05 ? "s" : ""} ${dT > 0 ? "longer, so more light but more blur" : "shorter, so less light but sharper movement"}.`);
    if (cur.hasMover) out.push(`The moving subject smears across ${px(cur.motionPx)} during the exposure (was ${px(prev.motionPx)}).${cur.motionPx < 1 ? " That is effectively frozen." : cur.motionPx > 8 ? " That is clearly visible motion blur." : ""}`);
    const lim = handheldLimit(cur.focal, cur.d.sensor);
    if (!cur.state.tripod && cur.t > lim) out.push(`Handheld risk: at ${cur.focal} mm (${(cur.focal * cur.d.sensor.w / 22.2 * 1.6).toFixed(0)} mm-equivalent) the 'reciprocal rule' suggests ${formatDuration(lim)} or faster. Your whole picture may shake. Try the Tripod toggle.`);
  }
  if (prev.iso !== cur.iso) {
    const ds = isoStops(cur.iso) - isoStops(prev.iso);
    out.push(`ISO ${prev.iso} → ${cur.iso}: the sensor signal is amplified by ${Math.abs(ds)} stop${Math.abs(ds) > 1 ? "s" : ""} ${ds > 0 ? "more" : "less"}. ISO does not collect more light — it multiplies what was captured.`);
    const snrEq = midtoneSNR(prev.light - ds, cur.iso); // light captured if overall brightness is held constant
    out.push(ds > 0
      ? `The trade-off: to keep the picture at the same brightness with ${cur.iso} you would have to capture ${ds} stop${ds > 1 ? "s" : ""} less light (faster shutter or narrower aperture), and the signal-to-noise ratio would fall from ${prev.snr.toFixed(0)} to about ${snrEq.toFixed(0)} (${noiseLabel(snrEq)}). Noise comes from capturing less light, not from the ISO number itself. (Try Av/Tv/P mode, or tick 'Keep exposure constant', to see it.)`
      : `Lower ISO means less amplification: for the same brightness you may now capture ${-ds} more stop${ds < -1 ? "s" : ""} of light (slower shutter or wider aperture), improving signal-to-noise from ${prev.snr.toFixed(0)} to about ${snrEq.toFixed(0)}.`);
  } else if (Math.abs(cur.snr - prev.snr) > prev.snr * 0.12 && Math.abs(cur.light - prev.light) > 0.25) {
    out.push(`Light captured changed by ${formatStops(cur.light - prev.light)}, so the mid-grey signal-to-noise ratio went from ${prev.snr.toFixed(0)} to ${cur.snr.toFixed(0)} (${noiseLabel(cur.snr)}).`);
  }
  if (a.comp !== b.comp) out.push(cur.d.sol.compApplies ? `Exposure compensation ${formatStops(a.comp / 3)} → ${formatStops(b.comp / 3)}: you asked the automatic mode to aim for a ${b.comp > a.comp ? "brighter" : "darker"} picture than the meter thinks is average.` : "Exposure compensation has no effect here: the camera is not choosing exposure for you (Manual without Auto ISO, or Full Auto).");
  if (a.focal !== b.focal) out.push(`Focal length ${a.focal} → ${b.focal} mm: field of view ${cur.d.fov.h.toFixed(0)}° wide. Depth of field and background blur change because the same f-number now covers a different physical aperture diameter (${(b.focal / cur.N).toFixed(1)} mm). Perspective did not change — only your framing; move the camera to change perspective.`);
  if (a.subjD !== b.subjD || a.bgD !== b.bgD || a.focusD !== b.focusD) out.push(`Focus ${fmtDist(b.focusD * 1000)}, subject ${fmtDist(b.subjD * 1000)}, background ${fmtDist(b.bgD * 1000)}. Sharp zone: ${fmtDist(cur.near)} to ${fmtDist(cur.far)}. Background blur disc ${px(cur.bgBlur)}.`);
  if (a.lightPreset !== b.lightPreset || a.hour !== b.hour || a.weather !== b.weather || a.useHour !== b.useHour) out.push(`Light: ${cur.d.light.name}${cur.d.light.weather ? " (" + cur.d.light.weather + ")" : ""}, about EV ${cur.d.light.ev.toFixed(1)} at ISO 100 and ${Math.round(cur.d.light.k)} K. ${Math.abs(cur.d.sol.offset) > 0.7 ? "The exposure is now off — your settings were chosen for different light." : ""}`);
  if (a.wb !== b.wb || a.wbK !== b.wbK) out.push(`White balance: the colour cast is now ${describeCast(cur.cast || [1, 1, 1])}.`);
  if (a.metering !== b.metering) out.push(`Metering ${a.metering} → ${b.metering}: the camera reads a different part of the scene; the meter reading is now EV ${cur.d.sol.meterEV.toFixed(1)}.`);
  if (a.tripod !== b.tripod) out.push(b.tripod ? "Tripod on: camera shake is removed." : "Handheld: small camera movements are added during the exposure.");
  if (a.pan !== b.pan) out.push(b.pan ? "Panning on: the camera follows the subject, so it stays sharp while the background streaks." : "Panning off: the camera is held still.");
  if (out.length && Math.abs(cur.offset) > 0.01) {
    const o = cur.offset;
    out.push(`Net result: ${Math.abs(o) < 0.35 ? "well exposed" : o > 0 ? `about ${o.toFixed(1)} stops overexposed` : `about ${(-o).toFixed(1)} stops underexposed`}.`);
  }
  return out;
}

export const lightByName = (id) => LIGHTS.find((l) => l.id === id);
