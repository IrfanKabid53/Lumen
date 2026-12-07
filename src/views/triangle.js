import { h } from "../ui/dom.js";
import { buildLab } from "../ui/lab.js";
import { exposureControls, lensControls } from "../ui/panels.js";
import { set, data } from "../ui/store.js";
import { apertureLabel, shutterLabel, apertureIndexOf, formatStops, isoStops, shutterT, apertureN } from "../engine/exposure.js";
import { depthOfField } from "../engine/optics.js";
import { midtoneSNR } from "../engine/noise.js";
import { apertureRange } from "../engine/camera.js";

export function mount(root) {
  const svgNS = "http://www.w3.org/2000/svg";
  const tri = h("div", { class: "card" });
  const demo = h("div", { class: "card" });
  const eqs = h("div", { class: "card" });

  const setM = (patch) => set({ mode: "M", ...patch });
  const oneStop = (what, dir) => () => { // dir = +1 for one stop MORE light
    const st = data.state;
    if (what === "ap") setM({ apIdx: st.apIdx - 3 * dir });
    if (what === "sh") setM({ shIdx: st.shIdx - 3 * dir });
    if (what === "iso") setM({ iso: Math.max(100, Math.min(6400, st.iso * 2 ** dir)) });
  };
  demo.append(h("h3", null, "One-stop demonstrations"), h("p", { class: "hint" }, "A stop is a doubling or halving of brightness. These buttons switch to Manual and move a single setting by exactly one stop — watch the exposure meter and histogram."),
    h("div", { class: "grid3" },
      h("div", null, h("strong", null, "Aperture"), h("p", { class: "hint" }, "f/4 → f/2.8 lets in about twice as much light (area ×2)."), h("div", { class: "row" }, h("button", { class: "btn sm", onClick: oneStop("ap", 1) }, "+1 stop (wider)"), h("button", { class: "btn sm", onClick: oneStop("ap", -1) }, "−1 stop"))),
      h("div", null, h("strong", null, "Shutter"), h("p", { class: "hint" }, "1/250 → 1/125 doubles the exposure time."), h("div", { class: "row" }, h("button", { class: "btn sm", onClick: oneStop("sh", 1) }, "+1 stop (slower)"), h("button", { class: "btn sm", onClick: oneStop("sh", -1) }, "−1 stop"))),
      h("div", null, h("strong", null, "ISO"), h("p", { class: "hint" }, "ISO 100 → 200 doubles the amplification — not the light."), h("div", { class: "row" }, h("button", { class: "btn sm", onClick: oneStop("iso", 1) }, "+1 stop"), h("button", { class: "btn sm", onClick: oneStop("iso", -1) }, "−1 stop")))));

  const lab = buildLab(root, {
    title: "Exposure triangle",
    intro: "Aperture, shutter speed and ISO all trade off against one another. Each full stop in one can be cancelled by an opposite stop in another. The same exposure can look completely different depending on which combination you choose.",
    panels: [{ title: "Exposure", panel: exposureControls() }, { title: "Lens", panel: lensControls(), open: false }],
    extraMain: [tri, demo, eqs],
    onVm: (vm) => {
      const sol = vm.d.sol;
      const ev = vm.d.light.ev;
      // Triangle: three bars (stops of light each setting contributes relative to f/1 · 1 s · ISO100)
      const apS = -2 * Math.log2(sol.N), shS = Math.log2(sol.t), isS = isoStops(sol.iso);
      const total = apS + shS + isS;
      const row = (label, val, col, text, sub) => h("div", { style: "margin:8px 0" }, h("div", { class: "row between" }, h("strong", null, label), h("span", { class: "val" }, text)), h("div", { class: "progress" }, h("i", { style: `width:${Math.max(3, Math.min(100, val))}%;background:${col}` })), h("span", { class: "hint" }, sub));
      tri.replaceChildren(h("h3", null, "Your triangle"),
        h("div", { class: "grid2" }, h("svg", { viewBox: "0 0 300 240", style: "width:100%;max-width:340px" }, (() => {
          const g = document.createElementNS(svgNS, "g");
          g.innerHTML = `<polygon points="150,20 280,220 20,220" fill="none" stroke="#e8a33d" stroke-width="2"/>
          <circle cx="150" cy="20" r="6" fill="#e8a33d"/><circle cx="280" cy="220" r="6" fill="#5b86c4"/><circle cx="20" cy="220" r="6" fill="#5cc27a"/>
          <text x="150" y="12" text-anchor="middle" fill="#e8e6e1" font-size="13">Aperture ${apertureLabel(sol.apIdx)}</text>
          <text x="282" y="240" text-anchor="end" fill="#e8e6e1" font-size="13">Shutter ${shutterLabel(sol.shIdx)}</text>
          <text x="18" y="240" fill="#e8e6e1" font-size="13">ISO ${sol.iso}</text>
          <text x="150" y="130" text-anchor="middle" fill="${Math.abs(sol.offset) < 0.5 ? "#5cc27a" : "#e25b55"}" font-size="26" font-weight="700">${Math.abs(sol.offset) < 0.35 ? "balanced" : formatStops(sol.offset)}</text>
          <text x="150" y="152" text-anchor="middle" fill="#9a9aa0" font-size="12">exposure vs. meter</text>`;
          return g;
        })()),
          h("div", null,
            row("Aperture → light & depth of field", (apS + 10) * 7, "#e8a33d", apertureLabel(sol.apIdx), "Controls how much light enters AND how deep the sharp zone is."),
            row("Shutter → time & motion", (shS + 12) * 5, "#5b86c4", shutterLabel(sol.shIdx), "Controls how long light is collected AND how much movement is blurred."),
            row("ISO → amplification & noise", isS * 16.6 + 4, "#5cc27a", "ISO " + sol.iso, "Does not add light. It multiplies the signal, and noise grows when less light was captured."))),
        h("p", { class: "note" }, `Scene light is EV ${ev.toFixed(1)}. Your settings are equal to EV ${(sol.ev - isoStops(sol.iso)).toFixed(1)} at ISO 100 (after ISO: EV ${(sol.ev - isoStops(sol.iso)).toFixed(1)} − ${isoStops(sol.iso).toFixed(0)}); "balanced" means these agree. Exposure (light captured) and brightness (after ISO amplification) are different ideas.`));

      // Equivalent exposure table: all aperture/shutter pairs that produce the current brightness at current ISO
      const rowsT = [];
      const { open, closed } = sol.apRange;
      for (let a = open; a <= closed; a += 3) {
        const N = apertureN(a);
        const targetT = (N * N) / 2 ** (sol.ev - sol.offset); // shutter that keeps current brightness
        const idx = Math.round(15 - 3 * Math.log2(targetT));
        if (idx < 0 || idx > 51) continue;
        const dof = depthOfField(sol.focal, N, vm.state.focusD * 1000, sol.sensor.coc).total;
        const mv = vm.m.hasMover ? vm.info.layers.find((l) => l.role === "subject" && l.blurLen !== undefined) : null;
        rowsT.push(h("tr", null, h("td", null, apertureLabel(a)), h("td", null, shutterLabel(idx) + (idx > 20 ? " s" : "")), h("td", null, dof === Infinity ? "very deep" : (dof / 1000).toFixed(2) + " m"), h("td", null, idx > 36 ? "freezes motion" : idx > 28 ? "needs steady hands" : "motion blur / tripod"), h("td", null, h("button", { class: "btn sm", onClick: () => setM({ apIdx: a, shIdx: idx }) }, "Use"))));
      }
      eqs.replaceChildren(h("h3", null, "Equivalent exposures at ISO " + sol.iso), h("p", { class: "hint" }, "Every row gives the same image brightness. They differ in depth of field and motion — this is where creativity enters."), h("table", null, h("tr", null, ["Aperture", "Shutter", "Depth of field", "Motion", ""].map((x) => h("th", null, x))), rowsT));
    },
  });
  return lab;
}
