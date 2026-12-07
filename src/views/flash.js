import { h } from "../ui/dom.js";
import { buildLab } from "../ui/lab.js";
import { exposureControls, distanceControls, lightControls } from "../ui/panels.js";
import { range, toggle, seg } from "../ui/controls.js";
import { set, data } from "../ui/store.js";
import { SCENE_BY_ID } from "../scenes/library.js";
import { apertureIndexOf, shutterIndexFromLabel, formatStops } from "../engine/exposure.js";
import { GN_100, flashRange } from "../engine/flash.js";

const SCEN = [
  ["Bright daylight (fill)", { scene: "portrait", lightPreset: "midday", mode: "Av", apIdx: apertureIndexOf(5.6), iso: 100, flash: true, subjD: 2.5 }],
  ["Backlit portrait", { scene: "portrait-back", lightPreset: "golden", mode: "Av", apIdx: apertureIndexOf(5.6), iso: 100, flash: true, subjD: 2 }],
  ["Indoor", { scene: "portrait", lightPreset: "lowroom", mode: "Av", apIdx: apertureIndexOf(4), iso: 400, flash: true, subjD: 2.5 }],
  ["Night, subject + city", { scene: "portrait", lightPreset: "nightportrait", mode: "Av", apIdx: apertureIndexOf(4), iso: 800, flash: true, subjD: 2.5 }],
];

export function mount(root) {
  const info = h("div", { class: "card" });
  const c = [
    toggle({ id: "fl", label: "Built-in flash fires", get: (vm) => vm.state.flash, set: (v) => set({ flash: v }), hint: () => "The EOS 1100D pop-up flash: E-TTL II, guide number ≈ 9.2 m at ISO 100, covers about a 17 mm lens (27 mm equivalent), recycles in about 2 s." }),
    range({ id: "fec", label: "Flash exposure compensation", min: () => -6, max: () => 6, nudge: 1, get: (vm) => vm.state.fec, set: (v) => set({ fec: v }), fmt: (vm, v) => formatStops(v / 3), disabled: (vm) => !vm.state.flash, hint: () => "±2 EV in 1/3-stop steps. Dial down for natural fill, up for a brighter subject." }),
    toggle({ id: "rel", label: "Red-eye reduction lamp", get: (vm) => vm.state.redEyeLamp, set: (v) => set({ redEyeLamp: v }), disabled: (vm) => !vm.state.flash, hint: () => "A lamp shines before exposure so pupils contract. Without it, direct on-axis flash at close range can give red pupils." }),
    seg({ id: "sync", label: "Flash synchronisation", get: (vm) => vm.state.flashSync, set: (v) => set({ flashSync: v }), disabled: (vm) => !vm.state.flash, options: [{ value: "first", label: "1st curtain" }, { value: "second", label: "2nd curtain" }], hint: (vm) => vm.state.flashSync === "second" ? "Flash fires at the END of the exposure so a subject's ambient-light trail is behind it (not drawn in the preview)." : "Flash fires at the START of the exposure. With slow shutters a moving subject's trail can appear in front of it (trail order is not drawn)." }),
  ];
  const panel = { el: h("div", { class: "panel-body" }, c.map((x) => x.el)), update: (vm) => c.forEach((x) => x.update(vm)) };
  const scen = h("div", { class: "toolbar" }, h("span", { class: "hint" }, "Situation:"), SCEN.map(([l, p]) => h("button", { class: "btn sm", onClick: () => { const s = SCENE_BY_ID[p.scene]; set({ ...p, lens: "kit", focal: 35, focusD: p.subjD, bgD: s.ref.bgD, focusLink: true, shIdx: shutterIndexFromLabel("1/125"), tripod: false }); } }, l)));
  const lab = buildLab(root, {
    title: "Built-in flash laboratory",
    intro: "Flash is its own light source: its brightness depends on aperture, ISO and distance (inverse-square law), not on shutter speed. See how flash fills shadows, how far it reaches, why backgrounds go dark, and what happens above the 1/200 s sync speed.",
    sceneSwitcher: false,
    panels: [{ title: "Flash", panel: panel }, { title: "Exposure", panel: exposureControls() }, { title: "Distances", panel: distanceControls(), open: false }, { title: "Light", panel: lightControls(), open: false }],
    extraMain: [scen, info],
    onVm: (vm) => {
      const f = vm.info.flash, sol = vm.d.sol;
      if (!f) { info.replaceChildren(h("h3", null, "Flash is off"), h("p", null, "Turn the flash on, or pick a situation above. Notice how little a flash helps beyond a few metres.")); return; }
      const amb = Math.min(1, f.ambientSubject), fla = Math.min(1, f.rel), tot = Math.max(0.0001, amb + fla), bgFlash = (vm.state.subjD / vm.state.bgD) ** 2 * f.rel;
      info.replaceChildren(
        h("div", { class: "row between" }, h("h3", null, "Ambient vs flash on the subject"), h("span", { class: "tag " + (f.limited ? "warn" : "ok") }, f.limited ? "flash at full power" : "E-TTL II output " + Math.round(f.output * 100) + "%")),
        h("div", { style: "display:flex;height:18px;border-radius:9px;overflow:hidden;border:1px solid var(--line)" }, h("i", { style: `width:${(amb / tot) * 100}%;background:#5b86c4` }), h("i", { style: `width:${(fla / tot) * 100}%;background:var(--amber)` })),
        h("div", { class: "row between hint" }, h("span", null, `ambient ${Math.round((amb / tot) * 100)}%`), h("span", null, `flash ${Math.round((fla / tot) * 100)}%`)),
        h("table", { style: "margin-top:8px" },
          h("tr", null, h("td", null, "Flash reach"), h("td", null, `${f.range.toFixed(1)} m`), h("td", null, `At ${"f/" + sol.N.toFixed(1)} and ISO ${sol.iso}, full power exposes correctly up to ${f.range.toFixed(1)} m (GN ${GN_100} × √(ISO/100) ÷ f-number). Subject is at ${vm.state.subjD.toFixed(1)} m.`)),
          h("tr", null, h("td", null, "Background"), h("td", null, `${(bgFlash * 100).toFixed(1)}% of correct`), h("td", null, `The background is ${(vm.state.bgD / vm.state.subjD).toFixed(0)}× farther, so it receives ${(((vm.state.subjD / vm.state.bgD) ** 2) * 100).toFixed(2)}% of the flash light (inverse-square law) and mostly falls to ambient exposure.`)),
          h("tr", null, h("td", null, "Shutter / sync"), h("td", null, vm.d.sol.t < 1 / 200 ? "above X-sync!" : "OK"), h("td", null, vm.d.sol.t < 1 / 200 ? `At ${Math.round(1 / vm.d.sol.t) ? "1/" + Math.round(1 / vm.d.sol.t) : ""} s the shutter slit never fully opens, so only ${(f.lit * 100).toFixed(0)}% of the frame is lit (dark band). The 1100D syncs the built-in flash at 1/200 s or slower; in Tv/Av/P the camera limits it automatically, in M you can exceed it.` : "At or below 1/200 s the whole frame is exposed when the flash fires. Shutter speed changes only the ambient light, not the flash.")),
          h("tr", null, h("td", null, "Shadows"), h("td", null, "hard, behind subject"), h("td", null, "The built-in flash sits just above the lens, so light is direct and flat, producing a sharp shadow behind the subject and little modelling on the face. Bounced or off-camera flash (external Speedlite) softens this.")),
          h("tr", null, h("td", null, "Red-eye"), h("td", null, vm.state.redEyeLamp ? "reduced" : f.limited || vm.state.subjD > 6 ? "unlikely" : "likely in dim light"), h("td", null, "Red pupils happen when flash hits the retina through a dilated pupil, on-axis and at close range."))));
    },
  });
  return lab;
}
