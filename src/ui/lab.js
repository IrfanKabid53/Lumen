// Shared helper that assembles a standard lab page: Stage on the left, panels on the right.
import { h } from "./dom.js";
import { createStage } from "./stage.js";
import { section } from "./controls.js";
import { data, derive, subscribe, set, reset, undo, redo, canUndo, canRedo, addExperiment } from "./store.js";
import { sceneList } from "./panels.js";
import { toast } from "./dom.js";
import { SCENE_BY_ID } from "../scenes/library.js";
import { apertureLabel, shutterLabel } from "../engine/exposure.js";
import { markEvent } from "./progress-store.js";

export function settingsSummary(st, d) {
  return `${d.sol.mode} · ${apertureLabel(d.sol.apIdx)} · ${shutterLabel(d.sol.shIdx)}${d.sol.t < 1 ? "" : " s"} · ISO ${d.sol.iso} · ${Math.round(d.sol.focal)} mm`;
}

export function saveCurrentExperiment(stage, name) {
  const st = JSON.parse(JSON.stringify(data.state)), d = derive(st);
  const id = "e" + Date.now().toString(36);
  addExperiment({ id, name: name || `${d.scene.name} — ${settingsSummary(st, d)}`, time: Date.now(), state: st, thumb: stage.snapshot(0.4), summary: settingsSummary(st, d), offset: d.sol.offset });
  markEvent("experiment");
  toast("Experiment saved");
}

/**
 * opts: { title, intro, panels: [{title, panel, open}], stageOpts, sceneSwitcher, extraMain: [el], extraSide: [el], onVm }
 */
export function buildLab(root, opts) {
  const stage = createStage(opts.stageOpts || {});
  const panels = [];
  const side = h("div", { class: "lab-side" });

  const bar = h("div", { class: "toolbar" },
    h("button", { class: "btn", id: "undo", onClick: undo }, "↶ Undo"), h("button", { class: "btn", id: "redo", onClick: redo }, "↷ Redo"),
    h("button", { class: "btn", onClick: () => { reset(); stage.resetExplain(); toast("Settings reset"); } }, "Reset settings"),
    h("button", { class: "btn primary", onClick: () => saveCurrentExperiment(stage) }, "Save experiment"),
    ...(opts.toolbar || []));
  if (opts.sceneSwitcher !== false) {
    const sl = sceneList((s) => { const st = data.state; set({ scene: s.id, subjD: s.ref.subjD, bgD: s.ref.bgD, focusD: s.ref.subjD, focusLink: true, lightPreset: st.useHour ? st.lightPreset : s.suggestLight || st.lightPreset }); sl.update(); });
    panels.push({ update: () => sl.update() });
    side.append(h("details", { class: "sect", open: opts.sceneOpen ?? false }, h("summary", null, "Scene library"), h("div", { class: "sect-body" }, sl.el)));
  }
  for (const p of opts.panels) { side.append(section(p.title, p.panel.el, { open: p.open !== false })); panels.push(p.panel); }
  if (opts.extraSide) side.append(...opts.extraSide);

  const main = h("div", { class: "lab-main" }, bar, stage.el, stage.explainBox, ...(opts.extraMain || []));
  const el = h("div", { class: "page" },
    h("header", null, h("h1", null, opts.title), opts.intro ? h("p", null, opts.intro) : null),
    h("div", { class: "lab" }, main, side));
  root.append(el);

  const refresh = (vm) => {
    panels.forEach((p) => p.update(vm));
    root.querySelector("#undo").disabled = !canUndo(); root.querySelector("#redo").disabled = !canRedo();
    opts.onVm && opts.onVm(vm);
    stage.setPlaying(!!data.state.play);
  };
  stage.hooks.onRender.push(refresh);
  return { stage, el, destroy: () => stage.destroy() };
}
