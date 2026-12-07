import { h } from "../ui/dom.js";
import { buildLab } from "../ui/lab.js";
import { exposureControls, lensControls, distanceControls, viewControls } from "../ui/panels.js";
import { fovDiagram } from "../ui/diagram.js";
import { set, data } from "../ui/store.js";
import { equivalentFocal, lensClass, cropFactor } from "../engine/optics.js";

const LESSONS = [
  ["thirds", "Rule of thirds", "Place the subject or horizon on one of the four intersections / lines. It creates balance with energy. Try it on the portrait: move the grid overlay on and imagine the eyes on the upper third line."],
  ["diagonal", "Leading lines & diagonals", "Roads, rivers and fences guide the eye toward the subject. Diagonals feel dynamic; use them with the street and waterfall scenes."],
  ["center", "Symmetry", "A centred subject with mirrored sides feels calm and formal. Reflections on the lake scene are ideal."],
  ["frame", "Framing", "Use foreground elements (leaves, arches, doorways) as a frame within the frame to add depth and focus attention."],
  ["thirds", "Negative space", "Empty space around a small subject emphasises isolation and scale. Use a wide angle and put the bird in one corner of the frame."],
  ["off", "Foreground interest", "A near object (flowers, rocks) gives depth to wide landscapes. It must be sharp too: focus about a third into the scene and use f/8–f/11."],
  ["off", "Background separation", "Distance between subject and background, long focal length and wide aperture all increase separation. Try the Depth of Field lab."],
];

export function mount(root) {
  const fov = fovDiagram();
  const persp = h("div", { class: "card" });
  const lessons = h("div", { class: "card" }, h("h3", null, "Composition lessons"), h("div", { class: "grid2" }, LESSONS.map(([g, t, d]) => h("div", null, h("strong", null, t), h("p", { class: "hint" }, d), g !== "off" ? h("button", { class: "btn sm", onClick: () => set({ grid: g }, { history: false }) }, "Show overlay") : null))));
  const keep = (dir) => {
    const st = data.state, lens = (data.state.lens), vm = { f: st.focal };
    // keep the subject the same size on the sensor: distance scales with focal length
    return () => { const newF = Math.max(10, Math.min(250, Math.round(st.focal * (dir > 0 ? 1.6 : 1 / 1.6)))); const ratio = newF / st.focal; const nd = st.subjD * ratio; set({ focal: newF, subjD: nd, bgD: st.bgD + (nd - st.subjD), focusD: nd }); };
  };
  const bar = h("div", { class: "card" }, h("h3", null, "Perspective experiment"), h("p", null, "Perspective depends on where you stand (the camera position), not on the focal length. Zoom in and step back so the subject stays the same size: the subject looks identical, but the background changes. Zoom in without moving: you only crop."),
    h("div", { class: "toolbar" }, h("button", { class: "btn", onClick: () => keep(1)() }, "Zoom in 1.6× and step back"), h("button", { class: "btn", onClick: () => keep(-1)() }, "Zoom out 1.6× and step in"), h("button", { class: "btn", onClick: () => { const st = data.state; set({ focal: Math.round(st.focal * 1.6) }); } }, "Zoom in only (no moving)")));
  const lab = buildLab(root, {
    title: "Lens & composition laboratory",
    intro: "Choose a lens profile, change the focal length and see the field of view and framing change. Then learn why perspective belongs to the camera position, and practise composition with grid overlays.",
    panels: [{ title: "Lens & sensor", panel: lensControls() }, { title: "Distances", panel: distanceControls() }, { title: "Grid overlay", panel: viewControls() }, { title: "Exposure", panel: exposureControls(), open: false }],
    extraMain: [bar, h("div", { class: "grid2" }, fov.el, persp), lessons],
    onVm: (vm) => {
      fov.draw(vm);
      const f = vm.d.sol.focal, s = vm.d.sensor, eq = equivalentFocal(f, s);
      persp.replaceChildren(h("h3", null, "Lens facts"), h("table", null,
        h("tr", null, h("td", null, "Focal length"), h("td", null, `${Math.round(f)} mm → ${eq.toFixed(0)} mm equivalent (crop ${cropFactor(s).toFixed(2)}×)`)),
        h("tr", null, h("td", null, "Class"), h("td", null, lensClass(f, s))),
        h("tr", null, h("td", null, "Field of view"), h("td", null, `${vm.d.fov.h.toFixed(1)}° × ${vm.d.fov.v.toFixed(1)}° (diag ${vm.d.fov.d.toFixed(1)}°)`)),
        h("tr", null, h("td", null, "Distortion"), h("td", null, f < 28 ? "Wide lenses can show barrel distortion and stretch objects near the edges." : f > 120 ? "Telephotos tend to show slight pincushion and compress distances." : "Normal focal lengths are relatively free of visible distortion."))),
        h("p", { class: "note" }, "Not simulated: lens distortion, vignetting and chromatic aberration. Field of view, framing and depth-of-field effects are calculated."));
    },
  });
  return lab;
}
