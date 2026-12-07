// Reusable form controls. Each returns { el, update(vm) } so panels can refresh in place (keeps focus while dragging).
import { h, clamp } from "./dom.js";

export function section(title, body, { open = true, id } = {}) {
  return h("details", { class: "sect", open, id }, h("summary", null, title), h("div", { class: "sect-body" }, body));
}

export function range(spec) {
  const id = "r-" + spec.id;
  const input = h("input", { type: "range", id, "aria-label": spec.label });
  const out = h("output", { class: "val", for: id });
  const hint = h("p", { class: "hint" });
  const nudge = (dir) => {
    if (input.disabled) return;
    const v = clamp(+input.value + dir * (spec.nudge || +input.step || 1), +input.min, +input.max);
    input.value = v; spec.set(v);
  };
  input.addEventListener("input", () => spec.set(+input.value));
  const dec = h("button", { class: "step", type: "button", "aria-label": "Decrease " + spec.label, onClick: () => nudge(-1) }, "−");
  const inc = h("button", { class: "step", type: "button", "aria-label": "Increase " + spec.label, onClick: () => nudge(1) }, "+");
  const el = h("div", { class: "ctl", title: spec.info || "" },
    h("div", { class: "ctl-head" }, h("label", { for: id }, spec.label), out),
    h("div", { class: "ctl-row" }, dec, input, inc), hint);
  return {
    el,
    update(vm) {
      input.min = spec.min(vm); input.max = spec.max(vm); input.step = spec.step || 1;
      const dis = !!(spec.disabled && spec.disabled(vm));
      input.disabled = dis; dec.disabled = dis; inc.disabled = dis;
      input.value = spec.get(vm);
      out.textContent = spec.fmt(vm, +input.value);
      hint.textContent = (spec.hint && spec.hint(vm)) || "";
      el.classList.toggle("is-auto", dis);
    },
  };
}

export function select(spec) {
  const id = "s-" + spec.id;
  const sel = h("select", { id, "aria-label": spec.label });
  const build = (opts) => {
    sel.replaceChildren();
    let group = null, groupName = null;
    for (const o of opts) {
      if (o.group && o.group !== groupName) { group = h("optgroup", { label: o.group }); sel.append(group); groupName = o.group; }
      const opt = h("option", { value: o.value }, o.label);
      (o.group ? group : sel).append(opt);
    }
  };
  build(spec.options);
  sel.addEventListener("change", () => spec.set(sel.value));
  const hint = h("p", { class: "hint" });
  const el = h("div", { class: "ctl", title: spec.info || "" }, h("div", { class: "ctl-head" }, h("label", { for: id }, spec.label)), sel, hint);
  return {
    el,
    update(vm) { sel.value = spec.get(vm); sel.disabled = !!(spec.disabled && spec.disabled(vm)); hint.textContent = (spec.hint && spec.hint(vm)) || ""; },
  };
}

/** Segmented radio-style buttons. */
export function seg(spec) {
  const btns = spec.options.map((o) => h("button", { type: "button", class: "seg-btn", "data-v": o.value, title: o.title || "", onClick: () => spec.set(o.value) }, o.label));
  const hint = h("p", { class: "hint" });
  const el = h("div", { class: "ctl", title: spec.info || "" }, h("div", { class: "ctl-head" }, h("label", null, spec.label)), h("div", { class: "seg", role: "group", "aria-label": spec.label }, btns), hint);
  return {
    el,
    update(vm) {
      const cur = String(spec.get(vm)), dis = !!(spec.disabled && spec.disabled(vm));
      btns.forEach((b) => { b.classList.toggle("on", b.dataset.v === cur); b.setAttribute("aria-pressed", String(b.dataset.v === cur)); b.disabled = dis; });
      hint.textContent = (spec.hint && spec.hint(vm)) || "";
    },
  };
}

export function toggle(spec) {
  const id = "t-" + spec.id;
  const cb = h("input", { type: "checkbox", id });
  cb.addEventListener("change", () => spec.set(cb.checked));
  const hint = h("p", { class: "hint" });
  const el = h("div", { class: "ctl toggle", title: spec.info || "" }, h("label", { class: "tg", for: id }, cb, h("span", { class: "tg-box" }), h("span", null, spec.label)), hint);
  return {
    el,
    update(vm) { cb.checked = !!spec.get(vm); cb.disabled = !!(spec.disabled && spec.disabled(vm)); hint.textContent = (spec.hint && spec.hint(vm)) || ""; },
  };
}

/** Logarithmic distance slider: value 0..1000 maps to [lo, hi] metres. */
export function logDistance(spec) {
  const toPos = (d) => Math.round((1000 * Math.log(d / spec.lo)) / Math.log(spec.hi / spec.lo));
  const nice = (d) => (d < 1 ? Math.round(d * 100) / 100 : d < 10 ? Math.round(d * 10) / 10 : d < 100 ? Math.round(d) : d < 1000 ? Math.round(d / 10) * 10 : Math.round(d / 100) * 100);
  return range({
    ...spec, min: () => 0, max: () => 1000, step: 1, nudge: 20,
    get: (vm) => toPos(clamp(spec.value(vm), spec.lo, spec.hi)),
    set: (v) => spec.apply(nice(spec.lo * (spec.hi / spec.lo) ** (v / 1000))),
    fmt: (vm) => fmtDist(spec.value(vm)),
  });
}

export const fmtDist = (m) => (m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1) + " km" : m >= 10 ? m.toFixed(0) + " m" : m >= 1 ? m.toFixed(1) + " m" : (m * 100).toFixed(0) + " cm");
