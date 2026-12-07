import { h } from "../ui/dom.js";
import { range, select, seg, toggle } from "../ui/controls.js";
import { set, data } from "../ui/store.js";

const MODES = {
  oneshot: "One-Shot AF — focuses once and locks while the shutter button is half-pressed. Best for still subjects.",
  servo: "AI Servo AF — keeps refocusing, predicting subject movement, for as long as the button is half-pressed. Best for moving subjects.",
  aifocus: "AI Focus AF — starts as One-Shot, but switches to AI Servo automatically if the subject starts moving.",
  manual: "Manual focus — you turn the focus ring (set the lens switch to MF). Focus confirmation light still works in the viewfinder.",
};

export function controlsFor(FS, { pressHalf, release }) {
  const rerender = () => window.dispatchEvent(new Event("lumen-rerender"));
  const c = [];
  c.push(select({ id: "scene", label: "Subject", get: () => (data.state.scene), set: (v) => c.setScene && c.setScene(v), options: [{ value: "runner", label: "Sprinting athlete (moving)" }, { value: "portrait", label: "Person (still)" }, { value: "bird", label: "Bird in flight (fast)" }, { value: "macro", label: "Flower (very shallow focus)" }] }));
  c.push(seg({ id: "subj", label: "Subject movement", get: () => FS.subject, set: (v) => { FS.subject = v; rerender(); }, options: [{ value: "static", label: "Still" }, { value: "approach", label: "Walking toward / away" }, { value: "fast", label: "Fast" }] }));
  c.push(seg({ id: "afm", label: "Focus mode", get: () => FS.af, set: (v) => { FS.af = v; FS.locked = false; FS.aiServo = false; if (v === "manual") set({ focusLink: false }, { history: false }); rerender(); }, options: [{ value: "oneshot", label: "One-Shot" }, { value: "servo", label: "AI Servo" }, { value: "aifocus", label: "AI Focus" }, { value: "manual", label: "MF" }], hint: () => MODES[FS.af] }));
  c.push(seg({ id: "pts", label: "AF point selection", get: () => FS.pts, set: (v) => { FS.pts = v; rerender(); }, disabled: () => FS.af === "manual", options: [{ value: "auto", label: "Automatic (9 points)" }, { value: "manual", label: "Manual (1 point)" }], hint: () => FS.pts === "manual" ? "Click an AF point in the picture. A point over the background focuses on the background." : "The camera picks from all 9 points (usually the closest subject). Point selection is separate from the AF mode." }));
  c.push(range({ id: "mf", label: "Manual focus distance", min: () => 0, max: () => 1000, step: 1, nudge: 15, get: (vm) => Math.round(1000 * Math.log(vm.state.focusD / 0.5) / Math.log(400 / 0.5)), set: (v) => set({ focusD: Math.round(0.5 * (400 / 0.5) ** (v / 1000) * 10) / 10, focusLink: false }, { history: false }), disabled: () => FS.af !== "manual", fmt: (vm) => vm.state.focusD.toFixed(1) + " m" }));
  c.push(range({ id: "off", label: "Focus error (educational)", min: () => -20, max: () => 20, step: 1, nudge: 1, get: () => Math.round(FS.offset * 100), set: (v) => { FS.offset = v / 100; if (FS.half) { FS.locked = false; } rerender(); }, fmt: () => (FS.offset > 0 ? "+" : "") + Math.round(FS.offset * 100) + "%", hint: () => FS.offset < 0 ? "Front focus: focus lands in front of the subject." : FS.offset > 0 ? "Back focus: focus lands behind the subject." : "Perfect AF accuracy." }));
  const btn = h("div", { class: "row" },
    h("button", { class: "btn primary", onClick: pressHalf }, "Half-press shutter (focus)"), h("button", { class: "btn", onClick: release }, "Release"));
  const el = h("div", { class: "panel-body" }, btn, ...c.map((x) => x.el));
  return { el, update: (vm) => c.forEach((x) => x.update(vm || { state: data.state, d: {} })) };
}
