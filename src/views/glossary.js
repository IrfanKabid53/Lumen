import { h } from "../ui/dom.js";
import { GLOSSARY } from "../data/glossary.js";

export function mount(root) {
  const list = h("div", { class: "grid2" });
  const q = h("input", { type: "search", placeholder: "Search terms, e.g. 'noise', 'bokeh', 'EV'", "aria-label": "Search glossary" });
  const count = h("span", { class: "hint" });
  function draw() {
    const s = q.value.trim().toLowerCase();
    const rows = GLOSSARY.filter((g) => !s || g.join(" ").toLowerCase().includes(s)).sort((a, b) => a[0].localeCompare(b[0]));
    count.textContent = `${rows.length} of ${GLOSSARY.length} terms`;
    list.replaceChildren(...(rows.length ? rows.map(([t, simple, tech, ex, rel]) => h("div", { class: "card", id: "g-" + t.toLowerCase().replace(/\W+/g, "-") }, h("h3", null, t), h("p", null, simple), h("p", { class: "hint" }, h("strong", null, "Technical: "), tech), h("p", { class: "hint" }, h("strong", null, "Example: "), ex), h("p", { class: "hint" }, h("strong", null, "Related settings: "), rel))) : [h("div", { class: "empty", style: "grid-column:1/-1" }, "No matching terms. Try a shorter search.")]));
  }
  q.addEventListener("input", draw);
  root.append(h("div", { class: "page" }, h("header", null, h("h1", null, "Photography glossary"), h("p", null, "Plain-language and technical definitions, with a practical example and the camera settings each idea relates to.")), h("div", { class: "row", style: "margin-bottom:14px" }, q, count), list));
  draw();
}
