import { h } from "../ui/dom.js";
import { buildLab } from "../ui/lab.js";
import { exposureControls, lensControls } from "../ui/panels.js";
import { controlsFor } from "./focus-controls.js";
import { set, data } from "../ui/store.js";
import { AF_POINTS } from "../ui/stage.js";
import { SCENE_BY_ID } from "../scenes/library.js";
import { focusDiagram } from "../ui/diagram.js";
import { toast } from "../ui/dom.js";

const FS = { af: "oneshot", pts: "auto", pt: 0, subject: "static", locked: false, half: false, aiServo: false, offset: 0, t: 0, last: 0, status: "Press the shutter button halfway to focus." };
const onSubject = (p) => Math.abs(p[0] - 0.5) < 0.2 && Math.abs(p[1] - 0.5) < 0.26;

export function mount(root) {
  FS.half = false; FS.locked = false; FS.aiServo = false; FS.t = 0;
  const diag = focusDiagram();
  const ctl = controlsFor(FS, { pressHalf, release });
  const info = h("div", { class: "card" });
  let timer = 0, base = 12;

  function targetDist() { // what the active AF point sees
    const st = data.state;
    if (FS.af === "manual") return st.focusD;
    if (FS.pts === "auto") return st.subjD; // automatic selection locks on the closest subject (approximation)
    return onSubject(AF_POINTS[FS.pt]) ? st.subjD : st.bgD;
  }
  function pressHalf() { FS.half = true; FS.locked = false; FS.aiServo = false; FS.startD = data.state.subjD; acquire(true); }
  function release() { FS.half = false; FS.locked = false; FS.aiServo = false; FS.status = "Focus released."; ctl.update(); }
  function acquire(first) {
    const st = data.state, tgt = targetDist();
    if (FS.af === "manual") return;
    if (FS.af === "oneshot") { if (first || !FS.locked) { set({ focusD: tgt * (1 + FS.offset), focusLink: false }, { history: false }); FS.locked = true; FS.status = "One-Shot AF: focus locked at " + tgt.toFixed(1) + " m (beep, AF point lit). It will not follow the subject."; } return; }
    if (FS.af === "servo") { FS.status = "AI Servo AF: continuously tracking the subject while the button is held."; set({ focusD: tgt * (1 + FS.offset), focusLink: false }, { history: false }); return; }
    if (FS.af === "aifocus") {
      if (first) { set({ focusD: tgt * (1 + FS.offset), focusLink: false }, { history: false }); FS.status = "AI Focus AF: started as One-Shot (subject looked still)."; }
      else if (!FS.aiServo && Math.abs(tgt - FS.startD) / FS.startD > 0.04) { FS.aiServo = true; FS.status = "AI Focus AF: subject began to move, so the camera switched to AI Servo and now tracks it."; }
      if (FS.aiServo) set({ focusD: tgt * (1 + FS.offset), focusLink: false }, { history: false });
    }
  }
  function tick() {
    const st = data.state;
    if (FS.subject !== "static") {
      FS.t += 0.12; const amp = FS.subject === "fast" ? 5 : 2.5, per = FS.subject === "fast" ? 5 : 9;
      const d = Math.max(2, base + amp * Math.sin((2 * Math.PI * FS.t) / per));
      set({ subjD: d, bgD: Math.max(st.bgD, d * 3) }, { history: false });
    }
    if (FS.half) { if (FS.af === "servo" || (FS.af === "aifocus")) acquire(false); }
    ctl.update();
  }
  function setScene(id, d) { const s = SCENE_BY_ID[id]; base = d ?? s.ref.subjD; set({ scene: id, subjD: base, bgD: s.ref.bgD, focusD: base, focusLink: false, mode: "Av" }); FS.half = false; FS.locked = false; }
  ctl.setScene = setScene;

  const lab = buildLab(root, {
    title: "Autofocus & focus laboratory",
    intro: "Compare One-Shot, AI Servo and AI Focus AF on static and moving subjects, choose AF points, and see what front- and back-focus errors do. The sharp zone follows the real depth-of-field calculation.",
    sceneSwitcher: false,
    stageOpts: {
      overlays: {
        afPoints: (c, vm) => {
          const W = 800, H = 450;
          AF_POINTS.forEach((p, i) => {
            const x = p[0] * W, y = p[1] * H, selected = FS.pts === "manual" ? i === FS.pt : onSubject(p), lit = FS.half && selected && FS.af !== "manual";
            c.lineWidth = 2; c.strokeStyle = lit ? (inFocus(vm) ? "#5cc27a" : "#e25b55") : selected ? "#e8a33d" : "rgba(255,255,255,.55)";
            c.strokeRect(x - 15, y - 11, 30, 22);
            if (i === 0) { c.beginPath(); c.moveTo(x - 20, y); c.lineTo(x + 20, y); c.moveTo(x, y - 15); c.lineTo(x, y + 15); c.lineWidth = 1; c.stroke(); }
            if (lit) { c.fillStyle = inFocus(vm) ? "rgba(92,194,122,.35)" : "rgba(226,91,85,.3)"; c.fillRect(x - 15, y - 11, 30, 22); }
          });
        },
        onClick: (x, y) => {
          if (FS.pts !== "manual") { toast("Switch to manual AF point selection to choose a point."); return; }
          let best = 0, bd = 1e9; AF_POINTS.forEach((p, i) => { const d = (p[0] * 800 - x) ** 2 + (p[1] * 450 - y) ** 2; if (d < bd) { bd = d; best = i; } });
          FS.pt = best; if (FS.half) acquire(true); window.dispatchEvent(new Event("lumen-rerender"));
        },
      },
    },
    panels: [
      { title: "Autofocus", panel: ctl },
      { title: "Exposure", panel: exposureControls(), open: false },
      { title: "Lens", panel: lensControls(), open: false },
    ],
    extraMain: [diag.el, info],
    onVm: (vm) => {
      diag.draw(vm);
      const ok = inFocus(vm), d = vm.d.dof;
      info.replaceChildren(
        h("div", { class: "row between" }, h("h3", null, "Focus confirmation"), h("span", { class: "tag " + (ok ? "ok" : "warn") }, ok ? "● in focus" : "out of focus")),
        h("p", null, FS.status),
        h("p", { class: "hint" }, `Subject at ${vm.state.subjD.toFixed(1)} m · focused at ${vm.state.focusD.toFixed(1)} m · sharp zone ${(d.near / 1000).toFixed(1)}–${d.far === Infinity ? "∞" : (d.far / 1000).toFixed(1)} m. ${vm.state.focusD < vm.state.subjD * 0.98 && !ok ? "This is FRONT focus: the plane of focus is in front of the subject." : vm.state.focusD > vm.state.subjD * 1.02 && !ok ? "This is BACK focus: the plane of focus is behind the subject." : ""}`),
        h("table", null,
          h("tr", null, h("th", null, "Canon EOS 1100D (camera-specific)"), h("th", null, "General photography concept")),
          h("tr", null, h("td", null, "9 AF points (centre point is cross-type). You can select one point manually or let the camera choose automatically. AF modes: One-Shot, AI Servo, AI Focus, plus manual focus (MF)."), h("td", null, "Focus tracking, front/back focus, predictive AF and continuous AF are general ideas. The 1100D has no zone AF or subject-tracking modes: those exist on other cameras.")),
          h("tr", null, h("td", null, "Live View AF (Quick / Live mode) uses a separate system and is slower; no AF during movie recording."), h("td", null, "Back-focus errors from lens/camera mismatch are real in practice; this simulator lets you add an offset to demonstrate them."))));
    },
  });
  setScene("runner", 12);
  timer = setInterval(tick, 120);
  const orig = lab.destroy; lab.destroy = () => { clearInterval(timer); orig(); };
  return lab;
}

function inFocus(vm) {
  const d = vm.d.dof, s = vm.state.subjD * 1000;
  return s >= d.near - 1 && s <= d.far + 1;
}
