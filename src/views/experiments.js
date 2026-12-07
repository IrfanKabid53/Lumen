import { h, toast, confirmDialog } from "../ui/dom.js";
import { data, set, removeExperiment, renameExperiment, subscribe, derive, persist } from "../ui/store.js";
import { renderState, copyTo } from "../ui/offscreen.js";
import { W, H } from "../scenes/helpers.js";
import { apertureLabel, shutterLabel, formatStops } from "../engine/exposure.js";
import { toggleFavourite, progress } from "../ui/progress-store.js";
import { saveCurrentExperiment } from "../ui/lab.js";

const CUR = "__current";
const label = (e) => (e.id === CUR ? "Current settings" : e.name);

export function mount(root) {
  let A = CUR, B = null, split = 50, cA, cB;
  const list = h("div", { class: "grid3" });
  const cmpBox = h("div", { class: "card" });
  const presetBox = h("div", { class: "card" });
  const page = h("div", { class: "page" },
    h("header", null, h("h1", null, "Experiments & before/after comparison"), h("p", null, "Save any configuration as an experiment, then compare two of them on the same scene with a draggable divider. Both pictures are re-rendered with the physics engine, so exposure, depth of field, noise and motion differences are real.")),
    h("div", { class: "toolbar", style: "margin-bottom:12px" }, h("button", { class: "btn primary", id: "savecur" }, "Save current settings as experiment"), h("a", { class: "btn", href: "#/simulator" }, "Open the simulator")),
    cmpBox, presetBox, h("h2", { style: "margin-top:18px" }, "Saved experiments"), list);
  root.append(page);

  const getExp = (id) => (id === CUR ? { id: CUR, name: "Current settings", state: data.state } : data.experiments.find((e) => e.id === id));
  page.querySelector("#savecur").addEventListener("click", () => { const s = document.createElement("canvas"); s.width = W; s.height = H; renderState(data.state, { into: s }); saveCurrentExperiment({ snapshot: (k) => { const c = document.createElement("canvas"); c.width = W * k; c.height = H * k; c.getContext("2d").drawImage(s, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.7); } }); draw(); });

  function drawList() {
    list.replaceChildren();
    if (!data.experiments.length) { list.append(h("div", { class: "empty", style: "grid-column:1/-1" }, "No saved experiments yet. Use “Save experiment” in any lab, or the button above.")); return; }
    for (const e of data.experiments) {
      const fav = progress().favourites.some((f) => f.name === e.name);
      list.append(h("div", { class: "card" }, h("img", { src: e.thumb, alt: "", style: "width:100%;border-radius:8px;display:block" }),
        h("input", { type: "text", value: e.name, "aria-label": "Experiment name", style: "margin:8px 0 4px", onChange: (ev) => renameExperiment(e.id, ev.target.value) }),
        h("p", { class: "hint" }, e.summary + " · " + formatStops(e.offset)),
        h("div", { class: "row" },
          h("button", { class: "btn sm", onClick: () => { set({ ...e.state }); location.hash = "#/simulator"; } }, "Load"),
          h("button", { class: "btn sm", onClick: () => { A = e.id; draw(); window.scrollTo(0, 0); } }, "Set as A"),
          h("button", { class: "btn sm", onClick: () => { B = e.id; draw(); } }, "Set as B"),
          h("button", { class: "btn sm", title: "Favourite configuration", onClick: () => { toggleFavourite(e.name, e.state); toast("Favourites updated"); drawList(); } }, fav ? "★" : "☆"),
          h("button", { class: "btn sm danger", onClick: async () => { if (await confirmDialog(`Delete “${e.name}”? This cannot be undone.`)) { removeExperiment(e.id); if (A === e.id) A = CUR; if (B === e.id) B = null; draw(); } } }, "Delete"))));
    }
  }

  function drawCompare() {
    const a = getExp(A), b = getExp(B) || getExp(CUR);
    const sel = (cur, set_) => h("select", { onChange: (e) => { set_(e.target.value); draw(); }, "aria-label": "Choose configuration" }, [CUR, ...data.experiments.map((e) => e.id)].map((id) => h("option", { value: id, selected: id === cur }, label(getExp(id)))));
    const ra = renderState(a.state, { seed: 5, into: (cA ||= document.createElement("canvas")) }), rb = renderState(b.state, { seed: 5, into: (cB ||= document.createElement("canvas")) });
    const view = h("div", { class: "cmp" });
    const ca = h("canvas", { width: W, height: H }), cb = h("canvas", { width: W, height: H });
    copyTo(cA, ca); copyTo(cB, cb);
    const topWrap = h("div", { style: `position:absolute;inset:0;clip-path:inset(0 ${100 - split}% 0 0)` }, ca);
    const handle = h("div", { class: "handle", style: `left:${split}%`, tabindex: "0", role: "slider", "aria-label": "Comparison divider", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": split });
    const move = (x) => { const r = view.getBoundingClientRect(); split = Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100)); topWrap.style.clipPath = `inset(0 ${100 - split}% 0 0)`; handle.style.left = split + "%"; handle.setAttribute("aria-valuenow", Math.round(split)); };
    view.addEventListener("pointerdown", (e) => { view.setPointerCapture(e.pointerId); move(e.clientX); view.onpointermove = (ev) => move(ev.clientX); });
    view.addEventListener("pointerup", () => (view.onpointermove = null));
    handle.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") move(view.getBoundingClientRect().left + ((split - 3) / 100) * view.clientWidth); if (e.key === "ArrowRight") move(view.getBoundingClientRect().left + ((split + 3) / 100) * view.clientWidth); });
    view.append(cb, topWrap, handle, h("span", { class: "lbl", style: "left:8px" }, "A"), h("span", { class: "lbl", style: "right:8px" }, "B"));
    const row = (k, f) => h("tr", null, h("td", null, k), h("td", null, f(ra)), h("td", null, f(rb)));
    const fmtDof = (r) => (r.m.dofTotal === Infinity ? "to ∞" : (r.m.dofTotal / 1000).toFixed(2) + " m");
    cmpBox.replaceChildren(h("div", { class: "grid2" }, h("div", null, h("label", { class: "hint" }, "A (left of divider)"), sel(A, (v) => (A = v))), h("div", null, h("label", { class: "hint" }, "B (right)"), sel(B || CUR, (v) => (B = v)))), view,
      h("table", { style: "margin-top:10px" }, h("tr", null, h("th", null, ""), h("th", null, "A"), h("th", null, "B")),
        row("Scene", (r) => r.d.scene.name), row("Settings", (r) => `${r.d.sol.mode} · ${apertureLabel(r.d.sol.apIdx)} · ${shutterLabel(r.d.sol.shIdx)} · ISO ${r.d.sol.iso} · ${Math.round(r.d.sol.focal)} mm`),
        row("Exposure", (r) => formatStops(r.d.sol.offset)), row("Depth of field", fmtDof), row("Background blur", (r) => r.m.bgBlur.toFixed(1) + " px"),
        row("Noise (SNR)", (r) => r.m.snr.toFixed(0)), row("Motion", (r) => (r.m.hasMover ? (r.m.motionPx < 1 ? "frozen" : r.m.motionPx.toFixed(1) + " px smear") : "no moving subject"))),
      h("div", { class: "toolbar", style: "margin-top:10px" }, h("button", { class: "btn", onClick: () => { const n = prompt("Name this comparison preset:", `${label(a)} vs ${label(b)}`); if (!n) return; (data.prefs.comparisons ||= []).unshift({ id: Date.now(), name: n, A: a.state, B: b.state }); persist(); toast("Comparison preset saved"); drawPresets(); } }, "Save comparison preset")));
  }

  function drawPresets() {
    const cs = data.prefs.comparisons || [];
    presetBox.replaceChildren(h("h3", null, "Comparison presets"), cs.length ? h("div", { class: "grid3" }, cs.map((c) => h("div", { class: "row between", style: "border:1px solid var(--line);border-radius:8px;padding:8px" }, h("span", null, c.name), h("span", { class: "row" }, h("button", { class: "btn sm", onClick: () => { const ia = { id: "pa" + c.id, name: c.name + " (A)", state: c.A }, ib = { id: "pb" + c.id, name: c.name + " (B)", state: c.B }; data.experiments.push({ ...ia, time: Date.now(), thumb: "", summary: "", offset: 0 }, { ...ib, time: Date.now(), thumb: "", summary: "", offset: 0 }); A = ia.id; B = ib.id; persist(); draw(); } }, "Open"), h("button", { class: "btn sm danger", onClick: async () => { if (await confirmDialog("Delete this comparison preset?")) { data.prefs.comparisons = cs.filter((x) => x !== c); persist(); drawPresets(); } } }, "Delete"))))) : h("p", { class: "hint" }, "Save a comparison to reuse it later."));
  }
  function draw() { drawCompare(); drawList(); drawPresets(); }
  draw();
  const un = subscribe(() => {});
  return { destroy: un };
}
