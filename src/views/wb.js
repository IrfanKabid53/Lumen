import { h } from "../ui/dom.js";
import { buildLab } from "../ui/lab.js";
import { exposureControls, lightControls, wbControls } from "../ui/panels.js";
import { data, derive } from "../ui/store.js";
import { Renderer } from "../render/renderer.js";
import { W, H } from "../scenes/helpers.js";
import { WB_PRESETS, colourCast, describeCast, wbKelvin } from "../engine/whitebalance.js";

export function mount(root) {
  const ids = ["auto", "daylight", "shade", "cloudy", "tungsten", "fluor", "flash"];
  const canvases = ids.map((id) => h("canvas", { width: 320, height: 180, style: "width:100%;border-radius:8px;border:1px solid var(--line);display:block" }));
  const caps = ids.map(() => h("div", { class: "hint" }));
  const off = document.createElement("canvas"); const rr = new Renderer(off);
  let pending = 0;
  const grid = h("div", { class: "grid3" }, ids.map((id, i) => h("div", null, canvases[i], h("div", { class: "row between", style: "margin-top:4px" }, h("strong", null, WB_PRESETS[id].name), h("span", { class: "tag gen" }, WB_PRESETS[id].k ? WB_PRESETS[id].k + " K" : "auto")), caps[i])));
  const card = h("div", { class: "card" }, h("h3", null, "Side by side: the same scene, every white-balance preset"), h("p", { class: "hint" }, "Only the white balance changes between the tiles. The correct preset is the one whose Kelvin value is closest to the light's temperature (shown above)."), grid);
  function renderAll() {
    pending = 0;
    ids.forEach((id, i) => {
      const st = { ...data.state, wb: id, histMode: "luma", clipWarn: false };
      const d = derive(st);
      rr.render({ scene: d.scene, state: st, sol: d.sol, light: d.light, clock: 0, seed: 3 });
      canvases[i].getContext("2d").drawImage(off, 0, 0, 320, 180);
      const cast = colourCast(st, d.light);
      caps[i].textContent = `Result: ${describeCast(cast)}.`;
    });
  }
  const lab = buildLab(root, {
    title: "White balance laboratory",
    intro: "Light has a colour temperature. White balance tells the camera what colour of light to treat as white. A mismatch produces warm (orange) or cool (blue) casts. On the EOS 1100D white balance is a processing step: shooting RAW lets you change it later without penalty.",
    panels: [{ title: "White balance", panel: wbControls() }, { title: "Light", panel: lightControls() }, { title: "Exposure", panel: exposureControls(), open: false }],
    extraMain: [card],
    onVm: () => { clearTimeout(pending); pending = setTimeout(renderAll, 200); },
  });
  const orig = lab.destroy; lab.destroy = () => { clearTimeout(pending); orig(); };
  return lab;
}
