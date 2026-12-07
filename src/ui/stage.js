// The Stage: central photographic scene + live readouts + histogram + "What happens if…" explanation.
// Every lab view (Simulator, DoF, Lighting, Focus, White balance) reuses one Stage with different control panels.
import { h, clear } from "./dom.js";
import { Renderer } from "../render/renderer.js";
import { data, derive, subscribe, getState } from "./store.js";
import { metrics, explain } from "./explain.js";
import { apertureLabel, shutterLabel, formatDuration, formatStops } from "../engine/exposure.js";
import { midtoneSNR, noiseLabel } from "../engine/noise.js";
import { describeHistogram } from "../engine/histogram.js";
import { describeCast } from "../engine/whitebalance.js";
import { W, H } from "../scenes/helpers.js";

const GRIDS = {
  thirds: (c) => { for (const k of [1, 2]) { c.moveTo((W * k) / 3, 0); c.lineTo((W * k) / 3, H); c.moveTo(0, (H * k) / 3); c.lineTo(W, (H * k) / 3); } },
  center: (c) => { c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.moveTo(0, H / 2); c.lineTo(W, H / 2); },
  diagonal: (c) => { c.moveTo(0, H); c.lineTo(W, 0); c.moveTo(0, 0); c.lineTo(W, H); },
  golden: (c) => { const a = W * 0.382, b = W * 0.618, e = H * 0.382, f = H * 0.618; c.moveTo(a, 0); c.lineTo(a, H); c.moveTo(b, 0); c.lineTo(b, H); c.moveTo(0, e); c.lineTo(W, e); c.moveTo(0, f); c.lineTo(W, f); },
  frame: (c) => { c.rect(W * 0.08, H * 0.08, W * 0.84, H * 0.84); },
};
export const GRID_NAMES = { off: "No grid", thirds: "Rule of thirds", center: "Centre cross", diagonal: "Diagonals", golden: "Golden ratio", frame: "Frame inside frame" };

export const AF_POINTS = [[0.5, 0.5], [0.3, 0.5], [0.7, 0.5], [0.5, 0.28], [0.5, 0.72], [0.18, 0.5], [0.82, 0.5], [0.36, 0.34], [0.64, 0.66]]; // 9-point layout

export function createStage({ showHistogram = true, overlays = {} } = {}) {
  const canvas = h("canvas", { class: "scene-canvas", "aria-label": "Simulated photograph" });
  const overlay = h("canvas", { class: "overlay-canvas", width: W, height: H });
  const loupe = h("div", { class: "loupe", hidden: true }, h("canvas", { width: 160, height: 160 }), h("span", null, "3× detail"));
  const badge = h("div", { class: "scene-badge" });
  const warn = h("div", { class: "scene-warn", role: "status" });
  const wrap = h("div", { class: "scene-wrap" }, canvas, overlay, badge, warn, loupe);
  const readouts = h("div", { class: "readouts" });
  const meter = h("div", { class: "exp-meter" });
  const histCanvas = h("canvas", { class: "hist", width: 256, height: 110, "aria-label": "Live histogram" });
  const histNote = h("p", { class: "hint" });
  const histTabs = ["luma", "rgb"].map((m) => h("button", { class: "mini", type: "button", "data-m": m, onClick: () => { data.state.histMode = m; window.dispatchEvent(new Event("lumen-rerender")); } }, m === "luma" ? "Luminance" : "RGB"));
  const histBox = h("div", { class: "hist-box" }, h("div", { class: "row between" }, h("strong", null, "Histogram"), h("div", { class: "row" }, histTabs)), histCanvas, histNote);
  const explainBox = h("div", { class: "explain" });
  const el = h("div", { class: "stage" }, wrap, h("div", { class: "under" }, readouts, meter), showHistogram ? histBox : null);

  const renderer = new Renderer(canvas);
  let prev = null, last = null, raf = 0, clock = 0, seed = 1, lastT = 0, ticking = false, dirty = true;
  const hooks = { onRender: [] };
  let lastExplain = [];

  function drawOverlay(vm) {
    const c = overlay.getContext("2d");
    c.clearRect(0, 0, W, H);
    const st = vm.state;
    if (st.grid && st.grid !== "off" && GRIDS[st.grid]) { c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = 1.2; c.beginPath(); GRIDS[st.grid](c); c.stroke(); }
    if (overlays.afPoints) overlays.afPoints(c, vm);
    if (overlays.extra) overlays.extra(c, vm);
  }

  function drawHist(hs, mode) {
    const c = histCanvas.getContext("2d"), w = histCanvas.width, ht = histCanvas.height;
    c.clearRect(0, 0, w, ht);
    const css = getComputedStyle(document.documentElement);
    c.fillStyle = css.getPropertyValue("--panel-2") || "#1a1a1d"; c.fillRect(0, 0, w, ht);
    c.strokeStyle = "rgba(255,255,255,.07)"; c.lineWidth = 1; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo((w * i) / 4, 0); c.lineTo((w * i) / 4, ht); c.stroke(); }
    const series = mode === "rgb" ? [[hs.r, "rgba(255,90,80,.75)"], [hs.g, "rgba(90,220,110,.75)"], [hs.b, "rgba(90,150,255,.75)"]] : [[hs.luma, "rgba(235,235,235,.85)"]];
    let mx = 1; for (const [a] of series) for (let i = 2; i < 254; i++) mx = Math.max(mx, a[i]);
    c.globalCompositeOperation = "lighter";
    for (const [a, col] of series) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, ht);
      for (let i = 0; i < 256; i++) c.lineTo(i, ht - Math.min(1, Math.sqrt(a[i] / mx)) * (ht - 4));
      c.lineTo(255, ht); c.closePath(); c.fill();
    }
    c.globalCompositeOperation = "source-over";
    if (hs.clipHigh > 0.01) { c.fillStyle = "#ff3b50"; c.fillRect(w - 6, 0, 6, 6); }
    if (hs.clipLow > 0.1) { c.fillStyle = "#3b7bff"; c.fillRect(0, 0, 6, 6); }
  }

  function readoutsFor(vm, info) {
    const { sol, dof, light, fov, scene } = vm.d, m = vm.m, st = vm.state;
    const cells = [
      ["Aperture", apertureLabel(sol.apIdx), sol.mode === "Tv" || sol.mode === "P" || sol.mode === "auto" ? "auto" : ""],
      ["Shutter", shutterLabel(sol.shIdx) + (sol.t >= 1 ? "" : " s"), sol.mode === "Av" || sol.mode === "P" || sol.mode === "auto" ? "auto" : ""],
      ["ISO", String(sol.iso), sol.isoAuto ? "auto" : ""],
      ["Focal", Math.round(sol.focal) + " mm", `${(sol.focal * 1.6).toFixed(0)} mm eq.`],
      ["Light", `EV ${light.ev.toFixed(1)}`, `${Math.round(light.k)} K`],
      ["Depth of field", m.dofTotal === Infinity ? "to ∞" : fmt(m.dofTotal), fmt(m.near) + " – " + fmt(m.far)],
      ["Noise", noiseLabel(m.snr), `SNR ${m.snr.toFixed(0)}`],
      ["Colour", describeCast(info.cast), st.wb === "auto" ? "AWB" : "WB " + st.wb],
    ];
    if (vm.m.hasMover) cells.splice(6, 0, ["Motion blur", vm.m.motionPx < 1 ? "frozen" : fmtPx(vm.m.motionPx), "smear during exposure"]);
    return cells.map(([k, v, s]) => h("div", { class: "rd" }, h("span", { class: "rd-k" }, k), h("span", { class: "rd-v" }, v), h("span", { class: "rd-s" }, s)));
  }
  const fmt = (mm) => (mm === Infinity ? "∞" : mm >= 1000 ? (mm / 1000).toFixed(mm >= 20000 ? 0 : 2) + " m" : (mm / 10).toFixed(1) + " cm");
  const fmtPx = (x) => (x < 10 ? x.toFixed(1) : Math.round(x)) + " px";

  function meterBar(sol) {
    const v = Math.max(-3, Math.min(3, sol.meterLevel * (sol.mode === "M" ? -1 : 1))); // Manual: viewfinder shows (setting − meter)
    const lvl = sol.mode === "M" ? Math.max(-3, Math.min(3, -(sol.meterLevel))) : Math.max(-3, Math.min(3, sol.offset));
    const pos = (x) => ((x + 3) / 6) * 100;
    const tick = [];
    for (let i = -3; i <= 3; i++) tick.push(h("i", { style: `left:${pos(i)}%`, class: i === 0 ? "zero" : "" }, i === 0 || Math.abs(i) === 3 ? (i > 0 ? "+" + i : String(i)) : ""));
    return [h("div", { class: "meter-title" }, sol.mode === "M" ? "Exposure level (setting vs. meter)" : "Image brightness vs. correct exposure", h("em", null, Math.abs(sol.offset) < 0.35 ? "correct" : formatStops(sol.offset))), h("div", { class: "meter-bar" }, tick, h("b", { style: `left:${pos(Math.max(-3, Math.min(3, sol.offset)))}%`, class: Math.abs(sol.offset) < 0.5 ? "ok" : Math.abs(sol.offset) < 1.5 ? "mid" : "bad" })), h("span", { class: "hint" }, `Meter (${sol.meteringMeter || sol.meteringMode}) reads EV ${sol.meterEV.toFixed(1)}${sol.comp ? `, compensation ${formatStops(sol.comp)}` : ""}.`)];
  }

  function paint() {
    dirty = false;
    const vm = { state: data.state, d: derive(data.state) };
    const info = renderer.render({ scene: vm.d.scene, state: data.state, sol: vm.d.sol, light: vm.d.light, clock, seed });
    vm.info = info; vm.m = metrics({ d: vm.d, info, state: data.state });
    badge.textContent = `${vm.d.scene.name} · ${vm.d.light.name}${vm.d.light.weather ? " · " + vm.d.light.weather : ""}`;
    clear(readouts).append(...readoutsFor(vm, info));
    clear(meter).append(...meterBar(vm.d.sol));
    warn.replaceChildren(...[...vm.d.sol.notes, ...(info.hist.clipHigh > 0.08 ? [`Highlights clipped (${(info.hist.clipHigh * 100).toFixed(0)}% of pixels)`] : [])].map((t) => h("div", null, "⚠ " + t)));
    if (showHistogram) {
      drawHist(info.hist, data.state.histMode);
      histNote.textContent = describeHistogram(info.hist);
      histTabs.forEach((b) => b.classList.toggle("on", b.dataset.m === data.state.histMode));
    }
    drawOverlay(vm);
    last = vm;
    if (prev) {
      const ex = explain(prev, vm.m);
      if (ex.length) { lastExplain = ex; renderExplain(); }
    } else renderExplain();
    prev = vm.m;
    hooks.onRender.forEach((f) => f(vm));
    updateLoupe();
  }

  function renderExplain() {
    clear(explainBox).append(
      h("div", { class: "row between" }, h("strong", null, "What happens if…"), h("span", { class: "tag" }, "live explanation")),
      lastExplain.length ? h("ul", null, lastExplain.map((t) => h("li", null, t))) : h("p", { class: "hint" }, "Change any setting and this panel explains, with real numbers, what changed in the picture and why."));
  }
  renderExplain();

  function schedule() {
    dirty = true;
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; if (dirty) paint(); });
  }

  // Animation (scenes with motion): a slow clock at ~12 fps keeps weak laptops usable
  function tick(t) {
    if (!ticking) return;
    if (t - lastT > 85) { clock += (t - lastT) / 1000 * (data.state.speed || 1); lastT = t; seed = (seed + 1) % 9973; paint(); }
    requestAnimationFrame(tick);
  }
  function setPlaying(on) { if (on && !ticking) { ticking = true; lastT = performance.now(); requestAnimationFrame(tick); } if (!on) { ticking = false; } }

  // Loupe: zoomable detail (3x) following the pointer so that noise / blur differences can be inspected
  let mouse = null;
  wrap.addEventListener("pointermove", (e) => { const r = canvas.getBoundingClientRect(); mouse = [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; updateLoupe(); });
  wrap.addEventListener("pointerleave", () => { mouse = null; loupe.hidden = true; });
  function updateLoupe() {
    if (!mouse || !data.state.loupe) { loupe.hidden = true; return; }
    loupe.hidden = false;
    const c = loupe.firstChild.getContext("2d"); c.imageSmoothingEnabled = false;
    c.drawImage(canvas, mouse[0] - 26.6, mouse[1] - 26.6, 53.3, 53.3, 0, 0, 160, 160);
  }

  // Click-to-focus (sets focus distance to the layer under the pointer)
  wrap.addEventListener("click", (e) => { if (overlays.onClick) { const r = canvas.getBoundingClientRect(); overlays.onClick(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H, last); } });

  const unsub = subscribe(schedule);
  window.addEventListener("lumen-rerender", schedule);
  schedule();

  return {
    el, explainBox, canvas, schedule, setPlaying, hooks,
    get last() { return last; },
    destroy() { unsub(); ticking = false; window.removeEventListener("lumen-rerender", schedule); cancelAnimationFrame(raf); },
    snapshot(scale = 0.5) { const c = document.createElement("canvas"); c.width = W * scale; c.height = H * scale; c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.7); },
    resetExplain() { lastExplain = []; prev = null; renderExplain(); },
    get clock() { return clock; }, setClock(v) { clock = v; },
  };
}
