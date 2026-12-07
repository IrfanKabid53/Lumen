// Application state, persistence (localStorage) and derived values.
import { SCENE_BY_ID } from "../scenes/library.js";
import { resolveLighting } from "../engine/lighting.js";
import { solve, lensOf } from "../engine/camera.js";
import { depthOfField, fieldOfView, SENSORS } from "../engine/optics.js";
import { apertureIndexOf, shutterIndexFromLabel } from "../engine/exposure.js";
import { clamp } from "./dom.js";

const KEY = "lumen.v1";

export const DEFAULT_STATE = {
  scene: "portrait", lens: "kit", focal: 35, customLens: { fMin: 18, fMax: 200, openMin: 3.5, openMax: 5.6, minN: 22 },
  mode: "M", apIdx: apertureIndexOf(5.6), shIdx: shutterIndexFromLabel("1/250"), iso: 100, isoAuto: false, comp: 0, metering: "evaluative",
  lockOn: false, lockComp: "shutter",
  wb: "auto", wbK: 5200, lightPreset: "cloudy", hour: 12, useHour: false, weather: "sunny", lightEVShift: 0,
  subjD: 2.5, bgD: 25, focusD: 2.5, focusLink: true, sensor: "apsc",
  style: "standard", alo: "off", htp: false, flash: false, fec: 0, redEyeLamp: false, flashSync: "first", tripod: false, pan: false, play: false, grid: "off", clipWarn: false, histMode: "luma", loupe: true, noiseReduction: "std",
};

function load() {
  try { const raw = JSON.parse(localStorage.getItem(KEY) || "null"); if (raw) return raw; } catch { /* corrupted storage is ignored */ }
  return null;
}

const saved = load();
export const data = {
  state: { ...DEFAULT_STATE, ...(saved?.state || {}) },
  experiments: saved?.experiments || [],
  prefs: saved?.prefs || {},
};

const listeners = new Set();
let saveTimer = 0;
export function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { console.warn("Could not save", e); }
  }, 250);
}

export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const getState = () => data.state;

/** Normalise a state against lens / distance limits. */
export function normalise(s) {
  const lens = lensOf(s);
  s.focal = clamp(Math.round(s.focal), lens.fMin, lens.fMax);
  const mf = lens.minFocus ?? 0.3;
  s.subjD = Math.max(s.subjD, 0.1);
  s.bgD = Math.max(s.bgD, s.subjD * 1.01);
  s.focusD = s.focusLink ? s.subjD : Math.max(s.focusD, mf);
  return s;
}

// Undo / redo of camera + scene settings
const undoStack = [], redoStack = [];
export const canUndo = () => undoStack.length > 0;
export const canRedo = () => redoStack.length > 0;

/** Equivalent exposure: when a manual setting changes, move the chosen partner by the opposite number of stops. */
function equivalent(patch) {
  const s = data.state;
  if (!s.lockOn || s.mode !== "M") return patch;
  const out = { ...patch };
  const dAp = "apIdx" in patch ? (patch.apIdx - s.apIdx) / 3 : 0;       // stops of light change (aperture index is 1/3 stop; + = darker)
  const dSh = "shIdx" in patch ? (patch.shIdx - s.shIdx) / 3 : 0;       // + = faster = darker
  const dIso = "iso" in patch ? Math.log2(patch.iso / s.iso) : 0;       // + = brighter
  const net = dAp + dSh - dIso;                                         // net darkening in stops to cancel
  if (!net) return patch;
  const lens = lensOf(s), keys = ["shutter", "aperture", "iso"].filter((k) => !(k === "shutter" && "shIdx" in patch) && !(k === "aperture" && "apIdx" in patch) && !(k === "iso" && "iso" in patch));
  const target = keys.includes(s.lockComp) ? s.lockComp : keys[0];
  if (target === "shutter") out.shIdx = clamp(Math.round(s.shIdx - net * 3), 0, 51);
  else if (target === "aperture") out.apIdx = clamp(Math.round(s.apIdx - net * 3), apertureIndexOf(lens.open[0][1]) , apertureIndexOf(lens.minN));
  else out.iso = 100 * 2 ** clamp(Math.round(Math.log2(s.iso / 100) + net), 0, 6);
  return out;
}

export function set(patch, { history = true } = {}) {
  patch = equivalent(patch);
  if (history) { undoStack.push(JSON.stringify(data.state)); if (undoStack.length > 80) undoStack.shift(); redoStack.length = 0; }
  Object.assign(data.state, patch);
  normalise(data.state);
  persist();
  listeners.forEach((fn) => fn(data.state));
}
export function undo() { if (!undoStack.length) return; redoStack.push(JSON.stringify(data.state)); data.state = JSON.parse(undoStack.pop()); persist(); listeners.forEach((fn) => fn(data.state)); }
export function redo() { if (!redoStack.length) return; undoStack.push(JSON.stringify(data.state)); data.state = JSON.parse(redoStack.pop()); persist(); listeners.forEach((fn) => fn(data.state)); }
export function reset() { set({ ...DEFAULT_STATE, scene: data.state.scene }); }

export function derive(state) {
  const scene = SCENE_BY_ID[state.scene] || SCENE_BY_ID.portrait;
  const light = resolveLighting(state);
  const sol = solve(state, scene, light);
  const dof = depthOfField(sol.focal, sol.N, state.focusD * 1000, sol.sensor.coc);
  const fov = fieldOfView(sol.focal, sol.sensor);
  return { scene, light, sol, dof, fov, sensor: SENSORS[state.sensor] || SENSORS.apsc };
}

// Experiments
export function addExperiment(exp) { data.experiments.unshift(exp); persist(); listeners.forEach((fn) => fn(data.state)); }
export function removeExperiment(id) { data.experiments = data.experiments.filter((e) => e.id !== id); persist(); listeners.forEach((fn) => fn(data.state)); }
export function renameExperiment(id, name) { const e = data.experiments.find((x) => x.id === id); if (e) { e.name = name; persist(); } }

export function exportAll() { return JSON.stringify({ app: "LUMEN", version: 1, exported: new Date().toISOString(), ...data }, null, 2); }
export function importAll(text) {
  const obj = JSON.parse(text);
  if (obj.app !== "LUMEN" || !obj.state) throw new Error("This file is not a LUMEN export.");
  data.state = { ...DEFAULT_STATE, ...obj.state };
  data.experiments = Array.isArray(obj.experiments) ? obj.experiments : [];
  data.prefs = obj.prefs || {};
  normalise(data.state); persist(); listeners.forEach((fn) => fn(data.state));
}
