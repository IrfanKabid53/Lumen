// Control panels built from controls.js. Every control writes to the store; nothing here is decorative.
import { h } from "./dom.js";
import { range, select, seg, toggle, logDistance, section } from "./controls.js";
import { set, data } from "./store.js";
import { APERTURE_LABELS, SHUTTER_LABELS, apertureLabel, shutterLabel, formatStops, apertureIndexOf, shutterIndexFromLabel } from "../engine/exposure.js";
import { LENSES, MODES, METERING, lensOf, CAMERA_1100D } from "../engine/camera.js";
import { LIGHTS, LIGHT_GROUPS, WEATHER, formatHour } from "../engine/lighting.js";
import { WB_PRESETS } from "../engine/whitebalance.js";
import { SENSORS } from "../engine/optics.js";
import { SCENES } from "../scenes/library.js";

const mk = (controls) => ({ el: h("div", { class: "panel-body" }, controls.map((c) => c.el)), update: (vm) => controls.forEach((c) => c.update(vm)) });
const auto = (vm, what) => {
  const m = vm.d.sol.mode;
  if (what === "ap") return m === "Tv" || m === "P" || m === "auto";
  if (what === "sh") return m === "Av" || m === "P" || m === "auto";
  if (what === "iso") return m === "auto" || vm.state.isoAuto;
  return false;
};

export function exposureControls() {
  const c = [];
  c.push(seg({
    id: "mode", label: "Shooting mode", get: (vm) => vm.state.mode, set: (v) => set({ mode: v }),
    options: Object.entries(MODES).map(([k, m]) => ({ value: k, label: m.short, title: m.name })),
    hint: (vm) => MODES[vm.state.mode].name + ": " + MODES[vm.state.mode].desc,
  }));
  c.push(range({
    id: "ap", label: "Aperture", min: (vm) => vm.d.sol.apRange.open, max: (vm) => vm.d.sol.apRange.closed, nudge: 1,
    get: (vm) => vm.d.sol.apIdx, set: (v) => set({ apIdx: v }), disabled: (vm) => auto(vm, "ap"), fmt: (vm, v) => apertureLabel(v),
    hint: (vm) => auto(vm, "ap") ? "Chosen by the camera in this mode." : `${vm.d.sol.lens.name} at ${Math.round(vm.d.sol.focal)} mm opens to ${apertureLabel(vm.d.sol.apRange.open)} (limits shift as you zoom).`,
    info: "Aperture is the size of the lens opening (f-number). Smaller f-number = bigger opening = more light and shallower depth of field.",
  }));
  c.push(range({
    id: "sh", label: "Shutter speed", min: () => 0, max: () => 51, nudge: 1,
    get: (vm) => vm.d.sol.shIdx, set: (v) => set({ shIdx: v }), disabled: (vm) => auto(vm, "sh"), fmt: (vm, v) => shutterLabel(v) + (v > 20 ? " s" : ""),
    hint: (vm) => auto(vm, "sh") ? "Chosen by the camera in this mode." : "1/3-stop steps from 30 s to 1/4000 s (EOS 1100D range).",
    info: "How long the sensor collects light. Longer = more light but more motion blur and shake.",
  }));
  c.push(range({
    id: "iso", label: "ISO", min: () => 0, max: () => 6, nudge: 1,
    get: (vm) => Math.round(Math.log2(vm.d.sol.iso / 100)), set: (v) => set({ iso: 100 * 2 ** v }), disabled: (vm) => auto(vm, "iso"), fmt: (vm, v) => String(100 * 2 ** v),
    hint: (vm) => vm.d.sol.isoAuto ? "Auto ISO on (EOS 1100D allows 100–6400; Basic Zone modes up to 3200)." : "EOS 1100D: ISO 100–6400 in whole stops. No expanded (H) setting on this camera.",
    info: "Sensor sensitivity: amplification applied to the captured signal. It does not change how much light enters the camera.",
  }));
  c.push(toggle({ id: "isoauto", label: "Auto ISO", get: (vm) => vm.state.isoAuto, set: (v) => set({ isoAuto: v }), disabled: (vm) => vm.state.mode === "auto", hint: (vm) => vm.state.mode === "auto" ? "Full Auto always uses Auto ISO." : "" }));
  c.push(toggle({ id: "lock", label: "Keep exposure constant when I change a setting", get: (vm) => vm.state.lockOn, set: (v) => set({ lockOn: v }), hint: () => "Equivalent exposure: changing one setting moves the chosen partner by the opposite number of stops." }));
  c.push(seg({ id: "lockc", label: "Compensate with", get: (vm) => vm.state.lockComp, set: (v) => set({ lockComp: v }), options: [{ value: "shutter", label: "Shutter" }, { value: "aperture", label: "Aperture" }, { value: "iso", label: "ISO" }], disabled: (vm) => !vm.state.lockOn || vm.state.mode !== "M" }));
  c.push(range({
    id: "comp", label: "Exposure compensation", min: () => -6, max: () => 6, nudge: 1, get: (vm) => vm.state.comp, set: (v) => set({ comp: v }), disabled: (vm) => vm.state.mode === "auto",
    fmt: (vm, v) => formatStops(v / 3),
    hint: (vm) => vm.d.sol.compApplies ? "Tells the automatic mode to aim brighter or darker than the meter. ±2 EV on the 1100D." : vm.state.mode === "auto" ? "Not available in Full Auto." : "No effect in Manual: you are already choosing the exposure. (It does work in Manual with Auto ISO.)",
    info: "Exposure compensation biases the camera's automatic exposure. In pure Manual mode there is no automatic parameter to bias.",
  }));
  c.push(select({
    id: "meter", label: "Metering mode", get: (vm) => vm.state.metering, set: (v) => set({ metering: v }), disabled: (vm) => vm.state.mode === "auto",
    options: Object.entries(METERING).map(([k, m]) => ({ value: k, label: m.name })), hint: (vm) => METERING[vm.state.metering].desc,
  }));
  return mk(c);
}

export function lensControls() {
  const c = [];
  c.push(select({
    id: "lens", label: "Lens profile", get: (vm) => vm.state.lens, set: (v) => { const l = lensOf({ ...data.state, lens: v }); set({ lens: v, focal: Math.max(l.fMin, Math.min(l.fMax, data.state.focal)) }); },
    options: Object.values(LENSES).map((l) => ({ value: l.id, label: l.name })), hint: (vm) => vm.d.sol.lens.note + (vm.d.sol.lens.minFocus ? ` Minimum focus ≈ ${vm.d.sol.lens.minFocus} m.` : ""),
  }));
  c.push(range({
    id: "focal", label: "Focal length", min: (vm) => vm.d.sol.lens.fMin, max: (vm) => vm.d.sol.lens.fMax, nudge: 1, get: (vm) => Math.round(vm.d.sol.focal), set: (v) => set({ focal: v }),
    disabled: (vm) => vm.d.sol.lens.fMin === vm.d.sol.lens.fMax, fmt: (vm, v) => `${v} mm (${(v * 1.6).toFixed(0)} mm eq.)`,
    hint: (vm) => `Field of view ${vm.d.fov.h.toFixed(0)}° × ${vm.d.fov.v.toFixed(0)}° · ${vm.d.fov.d.toFixed(0)}° diagonal. Changing the focal length changes framing; perspective only changes if you move.`,
  }));
  c.push(select({ id: "sensor", label: "Sensor format", get: (vm) => vm.state.sensor, set: (v) => set({ sensor: v }), options: Object.values(SENSORS).map((s) => ({ value: s.id, label: s.name })), hint: (vm) => vm.state.sensor === "apsc" ? "Canon EOS 1100D: 22.2 × 14.7 mm, crop factor 1.6×." : "Hypothetical sensor for learning — not an 1100D option." }));
  c.push(toggle({ id: "tripod", label: "Tripod (no camera shake)", get: (vm) => vm.state.tripod, set: (v) => set({ tripod: v }) }));
  return mk(c);
}

export function distanceControls() {
  const c = [];
  c.push(logDistance({ id: "subj", label: "Subject distance", lo: 0.2, hi: 200, value: (vm) => vm.state.subjD, apply: (v) => set({ subjD: v }) }));
  c.push(logDistance({ id: "bg", label: "Background distance", lo: 0.5, hi: 20000, value: (vm) => vm.state.bgD, apply: (v) => set({ bgD: v }) }));
  c.push(toggle({ id: "flink", label: "Focus on the subject (auto)", get: (vm) => vm.state.focusLink, set: (v) => set({ focusLink: v }), hint: () => "Turn off to focus anywhere and see front/back-focus errors." }));
  c.push(logDistance({ id: "focus", label: "Focus distance", lo: 0.2, hi: 20000, value: (vm) => vm.state.focusD, apply: (v) => set({ focusD: v, focusLink: false }), disabled: (vm) => vm.state.focusLink, hint: (vm) => { const mf = vm.d.sol.lens.minFocus; return mf && vm.state.focusD < mf ? `Closer than this lens can focus (${mf} m).` : ""; } }));
  return mk(c);
}

export function lightControls() {
  const c = [];
  const opts = LIGHTS.map((l) => ({ value: l.id, label: l.name, group: l.group }));
  c.push(select({ id: "light", label: "Lighting condition", get: (vm) => vm.state.lightPreset, set: (v) => set({ lightPreset: v, useHour: false }), options: opts, hint: (vm) => `≈ EV ${vm.d.light.ev.toFixed(1)} at ISO 100 and ${Math.round(vm.d.light.k)} K. Contrast ${(vm.d.light.contrast * 100).toFixed(0)}%.` }));
  c.push(toggle({ id: "usehour", label: "Use time-of-day instead of preset", get: (vm) => vm.state.useHour, set: (v) => set({ useHour: v }) }));
  c.push(range({ id: "hour", label: "Time of day", min: () => 0, max: () => 47, get: (vm) => Math.round(vm.state.hour * 2), set: (v) => set({ hour: v / 2, useHour: true }), fmt: (vm, v) => formatHour(v / 2), hint: () => "Sun-height model for a mid-latitude equinox day (approximation)." }));
  c.push(select({ id: "weather", label: "Weather", get: (vm) => vm.state.weather, set: (v) => set({ weather: v }), options: Object.entries(WEATHER).map(([k, w]) => ({ value: k, label: w.name })), hint: (vm) => vm.d.light.outdoor ? "" : "Weather only changes outdoor light." }));
  c.push(range({ id: "evs", label: "Ambient light adjust", min: () => -3, max: () => 3, step: 0.5, nudge: 0.5, get: (vm) => vm.state.lightEVShift, set: (v) => set({ lightEVShift: v }), fmt: (vm, v) => formatStops(v), hint: () => "Dim or brighten the scene light (e.g. sun behind cloud)." }));
  return mk(c);
}

export function wbControls() {
  const c = [];
  c.push(select({ id: "wb", label: "White balance", get: (vm) => vm.state.wb, set: (v) => set({ wb: v }), options: Object.entries(WB_PRESETS).map(([k, w]) => ({ value: k, label: w.name })), hint: (vm) => WB_PRESETS[vm.state.wb].note }));
  c.push(range({ id: "wbk", label: "Kelvin (educational)", min: () => 2500, max: () => 10000, step: 100, nudge: 100, get: (vm) => vm.state.wbK, set: (v) => set({ wb: "custom", wbK: v }), fmt: (vm, v) => v + " K", hint: () => "Moving this switches to Custom. Set it to the light's colour temperature for a neutral result." }));
  return mk(c);
}

export function viewControls() {
  const c = [];
  c.push(select({ id: "grid", label: "Composition grid", get: (vm) => vm.state.grid, set: (v) => set({ grid: v }, { history: false }), options: [["off", "No grid"], ["thirds", "Rule of thirds"], ["center", "Centre cross"], ["diagonal", "Diagonals"], ["golden", "Golden ratio"], ["frame", "Frame inside frame"]].map(([v, l]) => ({ value: v, label: l })) }));
  c.push(toggle({ id: "clip", label: "Clipping warning (red = highlights, blue = shadows)", get: (vm) => vm.state.clipWarn, set: (v) => set({ clipWarn: v }, { history: false }) }));
  c.push(toggle({ id: "loupe", label: "3× loupe on hover", get: (vm) => vm.state.loupe, set: (v) => set({ loupe: v }, { history: false }) }));
  c.push(toggle({ id: "play", label: "Animate subjects", get: (vm) => vm.state.play, set: (v) => set({ play: v }, { history: false }) }));
  c.push(toggle({ id: "pan", label: "Pan with subject", get: (vm) => vm.state.pan, set: (v) => set({ pan: v }), hint: () => "Camera follows the moving subject (use a slow shutter for streaked backgrounds)." }));
  c.push(select({ id: "nr", label: "High-ISO noise reduction", get: (vm) => vm.state.noiseReduction, set: (v) => set({ noiseReduction: v }), options: [["off", "Off"], ["low", "Low"], ["std", "Standard"], ["strong", "Strong"]].map(([v, l]) => ({ value: v, label: l })), hint: () => "The 1100D has Standard / Low / Strong / Disable. Reduces noise at the cost of fine detail (in-camera JPEG processing)." }));
  return mk(c);
}

export function sceneList(onPick) {
  const groups = {};
  SCENES.forEach((s) => (groups[s.group] ||= []).push(s));
  const el = h("div", { class: "scene-list" });
  const render = () => {
    el.replaceChildren(...Object.entries(groups).map(([g, list]) => h("div", null, h("div", { class: "grp" }, g), list.map((s) => h("button", { class: "scene-btn" + (s.id === data.state.scene ? " on" : ""), onClick: () => onPick(s) }, h("strong", null, s.name), h("span", null, s.desc))))));
  };
  render();
  return { el, update: render };
}
