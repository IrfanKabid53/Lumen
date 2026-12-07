// App shell: sidebar navigation, hash router, lazy-loaded views, service-worker registration.
import { h, clear, toast } from "./ui/dom.js";
import { data, getState } from "./ui/store.js";

const ICON = (d) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.innerHTML = d; return s; };
const I = {
  home: '<path d="M3 11l9-8 9 8v10H3z"/>', cam: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8 7l1.5-3h5L16 7"/>',
  tri: '<path d="M12 3l10 18H2z"/>', layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>', thermo: '<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', lens: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 3v4M21 12h-4"/>', cog: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14 3h-4l-.6 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2L10 21h4l.6-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>',
  split: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>', book: '<path d="M4 4h7a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6v15h6z"/>', chat: '<path d="M4 4h16v12H9l-5 4z"/>',
  bug: '<circle cx="12" cy="13" r="5"/><path d="M12 8V4M7 10L4 8M17 10l3-2M7 16l-3 2M17 16l3 2"/>', flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', chart: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/>', dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="12" cy="12" r="1"/>',
  ref: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>',
};

export const ROUTES = [
  { id: "home", group: "", name: "Studio home", icon: "home", load: () => import("./views/home.js") },
  { id: "simulator", group: "Simulator", name: "Camera simulator", icon: "cam", load: () => import("./views/simulator.js") },
  { id: "triangle", group: "Simulator", name: "Exposure triangle", icon: "tri", load: () => import("./views/triangle.js") },
  { id: "experiments", group: "Simulator", name: "Experiments & compare", icon: "split", load: () => import("./views/experiments.js") },
  { id: "random", group: "Simulator", name: "Random scenario", icon: "dice", load: () => import("./views/random.js") },
  { id: "dof", group: "Laboratories", name: "Depth of field lab", icon: "layers", load: () => import("./views/dof.js") },
  { id: "lighting", group: "Laboratories", name: "Lighting lab", icon: "sun", load: () => import("./views/lighting.js") },
  { id: "focus", group: "Laboratories", name: "Focus lab", icon: "target", load: () => import("./views/focus.js") },
  { id: "wb", group: "Laboratories", name: "White balance lab", icon: "thermo", load: () => import("./views/wb.js") },
  { id: "flash", group: "Laboratories", name: "Flash lab", icon: "bolt", load: () => import("./views/flash.js") },
  { id: "lens", group: "Laboratories", name: "Lens & composition", icon: "lens", load: () => import("./views/lens.js") },
  { id: "camera", group: "Laboratories", name: "Camera settings & reference", icon: "cog", load: () => import("./views/camera.js") },
  { id: "academy", group: "Learn", name: "Photography academy", icon: "book", load: () => import("./views/academy.js") },
  { id: "coach", group: "Learn", name: "Camera coach", icon: "chat", load: () => import("./views/coach.js") },
  { id: "diagnose", group: "Learn", name: "What went wrong?", icon: "bug", load: () => import("./views/diagnose.js") },
  { id: "challenges", group: "Learn", name: "Challenges", icon: "flag", load: () => import("./views/challenges.js") },
  { id: "exif", group: "Tools", name: "EXIF explorer", icon: "info", load: () => import("./views/exif.js") },
  { id: "glossary", group: "Tools", name: "Glossary", icon: "search", load: () => import("./views/glossary.js") },
  { id: "progress", group: "Tools", name: "My progress", icon: "chart", load: () => import("./views/progress.js") },
];

const app = document.getElementById("app");
let current = null, destroy = null, token = 0;

function shell() {
  const side = h("aside", { class: "side", id: "side", "aria-label": "Main navigation" },
    h("div", { class: "brand" }, ICON('<circle cx="12" cy="12" r="10" fill="none" stroke="#e8a33d" stroke-width="1.6"/><circle cx="12" cy="12" r="4" fill="#e8a33d"/><path d="M12 2v6M20.7 7l-5.2 3M20.7 17l-5.2-3M12 22v-6M3.3 17l5.2-3M3.3 7l5.2 3" stroke="#e8a33d" stroke-width="1.2"/>'), h("div", null, h("b", null, "LUMEN"), h("small", null, "PHOTOGRAPHY STUDIO"))),
    h("nav", { class: "nav" }, (() => {
      const out = []; let g = null;
      for (const r of ROUTES) {
        if (r.group !== g) { g = r.group; if (g) out.push(h("div", { class: "grp" }, g)); }
        const a = h("a", { href: "#/" + r.id, "data-r": r.id, onClick: () => document.getElementById("side").classList.remove("open") }, ICON(I[r.icon]), r.name);
        out.push(a);
      }
      return out;
    })()));
  const top = h("div", { class: "topbar" }, h("button", { class: "hamb", "aria-label": "Open navigation", onClick: () => document.getElementById("side").classList.toggle("open") }, "☰"), h("b", { id: "toptitle" }, "LUMEN"));
  const main = h("main", { class: "main", id: "main", tabindex: "-1" }, top, h("div", { id: "view" }));
  clear(app).append(side, main);
}

async function go() {
  const id = (location.hash.replace(/^#\//, "") || "home").split("?")[0];
  const route = ROUTES.find((r) => r.id === id) || ROUTES[0];
  const my = ++token;
  document.querySelectorAll(".nav a").forEach((a) => (a.getAttribute("data-r") === route.id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  document.getElementById("toptitle").textContent = route.name;
  document.title = route.name + " · LUMEN";
  const view = document.getElementById("view");
  if (destroy) { try { destroy(); } catch (e) { console.warn(e); } destroy = null; }
  clear(view).append(h("div", { class: "page" }, h("div", { class: "empty" }, h("div", { class: "spin", style: "margin:0 auto 10px" }), "Loading…")));
  try {
    const mod = await route.load();
    if (my !== token) return;
    clear(view);
    const res = mod.mount(view, { route, navigate: (r) => (location.hash = "#/" + r) });
    destroy = res?.destroy || null;
    document.getElementById("main").scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    clear(view).append(h("div", { class: "page" }, h("div", { class: "card" }, h("h2", null, "Something went wrong"), h("p", null, "This section could not be loaded. " + (e?.message || "")), h("button", { class: "btn", onClick: go }, "Try again"))));
  }
}

shell();
window.addEventListener("hashchange", go);
go();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Offline cache unavailable:", e));
}
window.addEventListener("keydown", async (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey && e.key.toLowerCase() !== "z") return;
  const s = await import("./ui/store.js");
  if (e.key.toLowerCase() === "z" && !e.shiftKey && document.activeElement?.tagName !== "INPUT") { s.undo(); e.preventDefault(); }
  if ((e.key.toLowerCase() === "y") || (e.shiftKey && e.key.toLowerCase() === "z")) { s.redo(); e.preventDefault(); }
});
document.getElementById("boot")?.remove();
