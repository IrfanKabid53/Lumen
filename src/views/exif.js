import { h } from "../ui/dom.js";
import { parseExif, formatExif, EXPLAIN } from "../engine/exif.js";
import { markEvent } from "../ui/progress-store.js";

export function mount(root) {
  const slots = [{}, {}];
  const out = h("div", { class: "grid2" });
  const cmp = h("div");
  const inputs = [0, 1].map((i) => h("input", { type: "file", accept: "image/jpeg,.jpg,.jpeg", id: "f" + i, "aria-label": "Choose photograph " + (i + 1), onChange: (e) => load(i, e.target.files[0]) }));
  const drop = (i) => h("div", { class: "card", style: "border-style:dashed" }, h("strong", null, i ? "Photo B (optional, to compare)" : "Photo A"), h("p", { class: "hint" }, "Choose a JPEG. It is read inside your browser only — nothing is uploaded."), inputs[i]);

  async function load(i, file) {
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const res = parseExif(buf);
      const url = URL.createObjectURL(file);
      if (slots[i].url) URL.revokeObjectURL(slots[i].url);
      slots[i] = { name: file.name, url, res };
      if (res.exif) markEvent("exif");
    } catch (e) { slots[i] = { name: file.name, res: { error: "Could not read this file: " + e.message } }; }
    draw();
  }

  function card(s) {
    if (!s.name) return null;
    const r = s.res, body = [];
    if (r.error) body.push(h("p", { class: "tag warn" }, "Cannot read"), h("p", null, r.error));
    else if (r.none) body.push(h("p", null, h("strong", null, "No EXIF metadata found. "), "This image has no camera settings stored in it. Social networks, messaging apps and screenshots usually remove EXIF. LUMEN does not guess the missing values."));
    else {
      const f = formatExif(r.exif);
      body.push(h("table", null, Object.entries(f).map(([k, v]) => h("tr", null, h("td", null, EXPLAIN[k]?.[0] || k), h("td", null, h("strong", null, v)), h("td", { class: "hint" }, EXPLAIN[k]?.[1] || "")))));
      const miss = ["fNumber", "exposureTime", "iso", "focalLength", "model", "exposureBias", "dateTime"].filter((k) => !(k in f));
      if (miss.length) body.push(h("p", { class: "note" }, "Not recorded in this file: " + miss.map((k) => EXPLAIN[k][0]).join(", ") + "."));
    }
    return h("div", { class: "card" }, s.url ? h("img", { src: s.url, alt: "Selected photograph", style: "width:100%;max-height:260px;object-fit:contain;background:#000;border-radius:8px;margin-bottom:8px" }) : null, h("h3", null, s.name), body);
  }

  function draw() {
    out.replaceChildren(...slots.map(card).filter(Boolean));
    cmp.replaceChildren();
    const [a, b] = slots;
    if (a.res?.exif && b.res?.exif) {
      const fa = formatExif(a.res.exif), fb = formatExif(b.res.exif), keys = ["model", "lens", "fNumber", "exposureTime", "iso", "focalLength", "focalLength35", "exposureBias", "program", "metering", "flash", "whiteBalance", "dateTime"];
      const ev = (e) => (e.fNumber && e.exposureTime ? Math.log2((e.fNumber ** 2) / e.exposureTime) - (e.iso ? Math.log2(e.iso / 100) : 0) : null);
      const ea = ev(a.res.exif), eb = ev(b.res.exif);
      cmp.append(h("div", { class: "card" }, h("h3", null, "Side-by-side comparison"), h("table", null, h("tr", null, h("th", null, "Setting"), h("th", null, "A"), h("th", null, "B")), keys.filter((k) => fa[k] || fb[k]).map((k) => h("tr", null, h("td", null, EXPLAIN[k][0]), h("td", { style: fa[k] !== fb[k] ? "color:var(--amber)" : "" }, fa[k] ?? "—"), h("td", { style: fa[k] !== fb[k] ? "color:var(--amber)" : "" }, fb[k] ?? "—")))),
        ea !== null && eb !== null ? h("p", { class: "note", style: "margin-top:8px" }, `Scene light implied by the settings: A ≈ EV ${ea.toFixed(1)}, B ≈ EV ${eb.toFixed(1)} (at ISO 100). ${Math.abs(ea - eb) < 0.5 ? "The two photos were taken in similar light." : Math.abs(ea - eb).toFixed(1) + " stops difference in the settings used."}`) : null));
    }
  }
  root.append(h("div", { class: "page" }, h("header", null, h("h1", null, "EXIF explorer"), h("p", null, "EXIF is the camera-settings information many cameras store inside each photo. Load your own pictures to study the aperture, shutter speed and ISO you actually used. Files are processed locally in your browser and never uploaded. GPS location data is deliberately not read.")),
    h("div", { class: "grid2" }, drop(0), drop(1)), h("div", { style: "height:14px" }), out, cmp));
  draw();
}
