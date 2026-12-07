import { h } from "../ui/dom.js";
import { buildLab } from "../ui/lab.js";
import { exposureControls, lightControls, wbControls, viewControls } from "../ui/panels.js";
import { set } from "../ui/store.js";
import { LIGHTS, LIGHT_GROUPS } from "../engine/lighting.js";
import { kelvinToRGB } from "../engine/whitebalance.js";
import { formatStops } from "../engine/exposure.js";

export function mount(root) {
  const info = h("div", { class: "card" });
  const strip = h("div", { class: "grid3" });
  const lab = buildLab(root, {
    title: "Lighting laboratory",
    intro: "Each lighting condition has its own brightness (EV), colour temperature, contrast and sun direction. Keep your camera settings and move through the day: exposure, colour cast and noise all follow.",
    panels: [{ title: "Light & weather", panel: lightControls() }, { title: "Exposure", panel: exposureControls() }, { title: "White balance", panel: wbControls(), open: false }, { title: "View & processing", panel: viewControls(), open: false }],
    extraMain: [info, h("div", { class: "card" }, h("h3", null, "Jump to a condition"), strip)],
    onVm: (vm) => {
      const L = vm.d.light, sol = vm.d.sol;
      const rgb = kelvinToRGB(L.k).map((v) => Math.round(Math.min(255, 255 * Math.pow(Math.max(0, v) / 1.6, 1 / 2.2))));
      info.replaceChildren(
        h("div", { class: "row between" }, h("h3", null, L.name + (L.weather ? ` · ${L.weather}` : "")), h("span", { style: `width:22px;height:22px;border-radius:50%;background:rgb(${rgb});border:1px solid #555;display:inline-block`, title: Math.round(L.k) + " K" })),
        h("table", null,
          h("tr", null, h("td", null, "Available light"), h("td", null, `EV ${L.ev.toFixed(1)} (ISO 100)`), h("td", null, "Higher EV = brighter. Full sun ≈ 15, a lit living room ≈ 6–7, moonlight ≈ −3.")),
          h("tr", null, h("td", null, "Colour temperature"), h("td", null, Math.round(L.k) + " K"), h("td", null, L.k < 4000 ? "Warm, orange light — daylight white balance will look orange." : L.k > 6500 ? "Cool, bluish light — daylight white balance will look blue." : "Close to daylight.")),
          h("tr", null, h("td", null, "Contrast / shadows"), h("td", null, `${Math.round(L.contrast * 100)}%`), h("td", null, L.contrast > 0.7 ? "Hard direct light: dark shadows and bright highlights that may clip." : L.contrast < 0.35 ? "Soft diffuse light: gentle shadows, small tonal range." : "Moderate contrast.")),
          h("tr", null, h("td", null, "Your exposure"), h("td", null, formatStops(sol.offset)), h("td", null, Math.abs(sol.offset) < 0.35 ? "Correct for this light." : sol.offset > 0 ? "Too bright for this light: close the aperture, shorten the shutter or lower ISO." : "Too dark for this light: open up, slow down or raise ISO.")),
          h("tr", null, h("td", null, "Noise"), h("td", null, `SNR ${vm.m.snr.toFixed(0)}`), h("td", null, "Dim light means fewer photons are captured, so noise rises even if you compensate with ISO."))));
      if (!strip.children.length) {
        strip.append(...LIGHTS.map((l) => h("button", { class: "btn", style: "text-align:left", onClick: () => set({ lightPreset: l.id, useHour: false }) }, h("strong", { style: "display:block" }, l.name), h("span", { class: "hint" }, `${l.group} · EV ${l.ev} · ${l.k} K`))));
      }
    },
  });
  return lab;
}
