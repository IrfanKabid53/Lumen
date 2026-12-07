import { h } from "../ui/dom.js";
export function mount(root) { root.append(h("div", { class: "page" }, h("h1", null, "progress"), h("p", null, "Under construction"))); }
