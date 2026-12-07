import { h } from "../ui/dom.js";
import { buildLab } from "../ui/lab.js";
import { exposureControls, lensControls, distanceControls } from "../ui/panels.js";
import { focusDiagram } from "../ui/diagram.js";
import { set, data } from "../ui/store.js";
import { SCENE_BY_ID } from "../scenes/library.js";
import { apertureIndexOf } from "../engine/exposure.js";

const fmt = (mm) => (mm === Infinity ? "∞" : mm >= 1000 ? (mm / 1000).toFixed(2) + " m" : (mm / 10).toFixed(1) + " cm");

export function mount(root) {
  const diag = focusDiagram();
  const facts = h("div", { class: "card" });
  const presets = [
    ["Portrait: isolate", "portrait", { mode: "Av", lens: "kit", focal: 55, apIdx: apertureIndexOf(5.6) }],
    ["Landscape: front-to-back", "landscape", { mode: "Av", lens: "kit", focal: 18, apIdx: apertureIndexOf(11) }],
    ["Macro: razor-thin", "macro", { mode: "Av", lens: "kit", focal: 55, apIdx: apertureIndexOf(8) }],
    ["Bird: long lens", "bird", { mode: "Av", lens: "tele", focal: 250, apIdx: apertureIndexOf(8) }],
  ];
  const bar = h("div", { class: "toolbar" }, h("span", { class: "hint" }, "Try a scenario:"), presets.map(([label, scene, patch]) => h("button", { class: "btn sm", onClick: () => { const s = SCENE_BY_ID[scene]; set({ scene, subjD: s.ref.subjD, bgD: s.ref.bgD, focusD: s.ref.subjD, focusLink: true, ...patch, shIdx: data.state.shIdx }); } }, label)));
  const lab = buildLab(root, {
    title: "Depth of field laboratory",
    intro: "Depth of field is calculated from focal length, f-number, focus distance and sensor size (thin-lens circle-of-confusion model). Every scene layer is blurred by its own defocus disc, so moving the background further away or opening the aperture changes exactly what physics says it should.",
    panels: [
      { title: "Aperture & exposure", panel: exposureControls() },
      { title: "Focal length, lens & sensor", panel: lensControls() },
      { title: "Distances & focus", panel: distanceControls() },
    ],
    extraMain: [bar, diag.el, facts],
    onVm: (vm) => {
      diag.draw(vm);
      const { dof, sol, sensor } = vm.d, m = vm.m, ls = vm.info.layers;
      const bg = ls.find((l) => l.role === "bg"), fg = ls.find((l) => l.role === "fg");
      facts.replaceChildren(
        h("h3", null, "The numbers behind the picture"),
        h("table", null,
          h("tr", null, h("th", null, "Quantity"), h("th", null, "Value"), h("th", null, "Meaning")),
          h("tr", null, h("td", null, "Sharp zone"), h("td", null, `${fmt(dof.near)} → ${fmt(dof.far)}`), h("td", null, dof.far === Infinity ? "Focused beyond the hyperfocal distance: sharp to infinity." : `Total depth ${fmt(dof.total)}. About 1/3 lies in front of the focus plane and 2/3 behind it at typical distances.`)),
          h("tr", null, h("td", null, "Hyperfocal distance"), h("td", null, fmt(dof.H)), h("td", null, "Focus here and everything from half this distance to infinity is acceptably sharp.")),
          h("tr", null, h("td", null, "Background blur disc"), h("td", null, bg ? bg.defocusPx.toFixed(1) + " px" : "—"), h("td", null, "Diameter of a point of light, as pixels of this preview. Bigger = creamier bokeh.")),
          h("tr", null, h("td", null, "Foreground blur disc"), h("td", null, fg ? fg.defocusPx.toFixed(1) + " px" : "—"), h("td", null, "Objects closer than the focus plane blur too.")),
          h("tr", null, h("td", null, "Entrance pupil"), h("td", null, `${(sol.focal / sol.N).toFixed(1)} mm`), h("td", null, "Focal length ÷ f-number: the physical aperture diameter that controls blur.")),
          h("tr", null, h("td", null, "Sensor / crop"), h("td", null, `${sensor.w}×${sensor.h} mm · ${(36 / sensor.w).toFixed(2)}×`), h("td", null, `A smaller sensor needs a shorter focal length for the same framing, which increases depth of field at the same f-number.`))),
        h("p", { class: "note", style: "margin-top:10px" }, "Approximation notice: blur is rendered per depth layer (not per pixel) with a Gaussian of the calculated diameter, so bokeh shape is not simulated except for point lights, which become discs. Circle of confusion is 0.019 mm for the 1100D (about 1/1500 of the sensor diagonal)."));
    },
  });
  return lab;
}
