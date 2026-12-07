// Canvas diagrams: focus-distance bar (log scale) and field-of-view plan view.
import { h } from "./dom.js";

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const fmt = (m) => (m === Infinity ? "∞" : m >= 1000 ? (m / 1000).toFixed(1) + " km" : m >= 10 ? m.toFixed(0) + " m" : m >= 1 ? m.toFixed(1) + " m" : (m * 100).toFixed(0) + " cm");

export function focusDiagram() {
  const c = h("canvas", { width: 900, height: 170, class: "diagram", role: "img", "aria-label": "Focus distance diagram" });
  c.style.cssText = "width:100%;height:auto;background:var(--panel);border:1px solid var(--line);border-radius:10px";
  function draw(vm) {
    const g = c.getContext("2d"), W = c.width, H = c.height;
    g.clearRect(0, 0, W, H);
    const lo = 0.2, hi = 20000, X = (m) => 40 + ((Math.log(Math.min(hi, Math.max(lo, m))) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * (W - 80);
    const { dof, sol } = vm.d, st = vm.state, f = css("--silver") || "#ccc", amb = css("--amber") || "#e8a33d";
    g.font = "12px system-ui"; g.textAlign = "center";
    g.strokeStyle = "#3a3a40"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(40, 100); g.lineTo(W - 40, 100); g.stroke();
    for (const m of [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 500, 2000, 20000]) { g.beginPath(); g.moveTo(X(m), 96); g.lineTo(X(m), 106); g.stroke(); g.fillStyle = "#8a8a92"; g.fillText(fmt(m), X(m), 122); }
    // sharp zone
    const nearM = dof.near / 1000, farM = dof.far === Infinity ? hi : dof.far / 1000;
    g.fillStyle = "rgba(232,163,61,.22)"; g.fillRect(X(nearM), 70, X(farM) - X(nearM), 60);
    g.strokeStyle = amb; g.lineWidth = 2; g.strokeRect(X(nearM), 70, X(farM) - X(nearM), 60);
    // focus plane
    g.strokeStyle = "#fff"; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(X(st.focusD), 46); g.lineTo(X(st.focusD), 140); g.stroke(); g.setLineDash([]);
    g.fillStyle = "#fff"; g.fillText("focus " + fmt(st.focusD), X(st.focusD), 40);
    // hyperfocal
    const hyp = dof.H / 1000; if (hyp < hi) { g.fillStyle = "#79a8ff"; g.beginPath(); g.moveTo(X(hyp), 100); g.lineTo(X(hyp) - 5, 90); g.lineTo(X(hyp) + 5, 90); g.fill(); g.fillText("hyperfocal " + fmt(hyp), X(hyp), 62); }
    // subject and background
    const mk = (m, col, label, y) => { g.fillStyle = col; g.beginPath(); g.arc(X(m), 100, 6, 0, 7); g.fill(); g.fillText(label + " " + fmt(m), X(m), y); };
    mk(st.subjD, "#5cc27a", "subject", 154); mk(st.bgD, "#d36bd1", "background", 154);
    // camera
    g.fillStyle = f; g.fillRect(20, 92, 14, 16); g.fillText("camera", 28, 78);
    g.textAlign = "left"; g.fillStyle = amb; g.fillText(`sharp zone ${fmt(nearM)} – ${farM >= hi ? "∞" : fmt(farM)}`, 46, 16);
    g.fillStyle = "#8a8a92"; g.fillText(`f/${sol.N.toFixed(1)} · ${Math.round(sol.focal)} mm · circle of confusion ${sol.sensor.coc * 1000} µm`, 46, 32);
  }
  return { el: c, draw };
}

export function fovDiagram() {
  const c = h("canvas", { width: 520, height: 260, class: "diagram" });
  c.style.cssText = "width:100%;height:auto;background:var(--panel);border:1px solid var(--line);border-radius:10px";
  function draw(vm) {
    const g = c.getContext("2d"), W = c.width, H = c.height; g.clearRect(0, 0, W, H);
    const half = (vm.d.fov.h * Math.PI) / 360, L = 210, cx = 40, cy = H / 2;
    g.fillStyle = "rgba(232,163,61,.2)"; g.strokeStyle = "#e8a33d"; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(half) * 460, cy - Math.sin(half) * 460); g.lineTo(cx + Math.cos(half) * 460, cy + Math.sin(half) * 460); g.closePath(); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.fill(); g.stroke(); g.restore();
    g.fillStyle = "#ccc"; g.fillRect(cx - 18, cy - 9, 18, 18);
    const d = vm.state.subjD, X = cx + 30 + Math.min(1, Math.log(d / 0.2) / Math.log(200 / 0.2)) * (W - 90);
    g.fillStyle = "#5cc27a"; g.beginPath(); g.arc(X, cy, 7, 0, 7); g.fill();
    const width = 2 * d * Math.tan(half);
    g.fillStyle = "#e8e6e1"; g.font = "13px system-ui"; g.fillText(`Angle of view ${vm.d.fov.h.toFixed(1)}° (horizontal)`, 56, 20);
    g.fillText(`At ${d >= 10 ? d.toFixed(0) : d.toFixed(1)} m the frame is ${width >= 10 ? width.toFixed(0) : width.toFixed(2)} m wide`, 56, 40);
  }
  return { el: c, draw };
}
