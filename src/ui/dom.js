// Tiny DOM helper: h("div", {class:"x", onClick: fn}, child, child...)
const PROPS = new Set(["value", "checked", "disabled", "selected", "min", "max", "step"]);

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function toast(msg, ms = 2400) {
  let box = document.getElementById("toasts");
  if (!box) { box = h("div", { id: "toasts", "aria-live": "polite" }); document.body.append(box); }
  const t = h("div", { class: "toast" }, msg);
  box.append(t);
  setTimeout(() => t.remove(), ms);
}

export function confirmDialog(message, okLabel = "Delete") {
  return new Promise((resolve) => {
    const dlg = h("dialog", { class: "dlg" },
      h("p", null, message),
      h("div", { class: "row end" },
        h("button", { class: "btn", onClick: () => { dlg.close(); resolve(false); } }, "Cancel"),
        h("button", { class: "btn danger", onClick: () => { dlg.close(); resolve(true); } }, okLabel)));
    dlg.addEventListener("close", () => { dlg.remove(); resolve(false); });
    document.body.append(dlg);
    dlg.showModal();
  });
}
