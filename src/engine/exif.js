// Minimal local EXIF reader for JPEG (APP1/Exif). Pure functions on an ArrayBuffer: nothing is uploaded anywhere.
// Returns only values actually present in the file; missing values are left undefined (never guessed).

const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

export function parseExif(buf) {
  const v = new DataView(buf);
  if (v.byteLength < 4) return { error: "File too small." };
  if (v.getUint16(0) !== 0xffd8) return { error: "Not a JPEG file. This reader supports JPEG photographs (the format most cameras and phones save).", notJpeg: true };
  let off = 2;
  while (off + 4 < v.byteLength) {
    if (v.getUint8(off) !== 0xff) break;
    const marker = v.getUint8(off + 1), len = v.getUint16(off + 2);
    if (marker === 0xda) break; // start of scan: no more metadata
    if (marker === 0xe1 && v.getUint32(off + 4) === 0x45786966 && v.getUint16(off + 8) === 0) return readTiff(v, off + 10);
    off += 2 + len;
  }
  return { none: true };
}

function readTiff(v, base) {
  const le = v.getUint16(base) === 0x4949;
  const u16 = (o) => v.getUint16(o, le), u32 = (o) => v.getUint32(o, le);
  if (u16(base + 2) !== 42) return { error: "Corrupt EXIF header." };
  const tags = {};
  const readIfd = (rel, ns) => {
    let o = base + rel; if (o + 2 > v.byteLength) return;
    const n = u16(o); o += 2;
    for (let i = 0; i < n; i++, o += 12) {
      if (o + 12 > v.byteLength) return;
      const tag = u16(o), type = u16(o + 2), count = u32(o + 4), size = (TYPE_SIZE[type] || 1) * count;
      const vo = size <= 4 ? o + 8 : base + u32(o + 8);
      if (vo + size > v.byteLength) continue;
      const val = readVal(v, vo, type, count, le);
      if (tag === 0x8769 || tag === 0xa005) { readIfd(val, ns); continue; }
      tags[ns + tag.toString(16)] = val;
      if (tag === 0x8825) { /* GPS IFD intentionally not read: location is private */ }
    }
  };
  readIfd(u32(base + 4), "");
  const t = (k) => tags[k];
  const rat = (x) => (Array.isArray(x) ? (x[1] ? x[0] / x[1] : undefined) : x);
  const exif = {
    make: str(t("10f")), model: str(t("110")), lens: str(t("a434")),
    exposureTime: rat(t("829a")), fNumber: rat(t("829d")), iso: first(t("8827")) ?? first(t("8833")),
    focalLength: rat(t("920a")), focalLength35: first(t("a405")), exposureBias: rat(t("9204")),
    dateTime: str(t("9003")) || str(t("132")), program: first(t("8822")), metering: first(t("9207")), flash: first(t("9209")),
    whiteBalance: first(t("a403")), orientation: first(t("112")), software: str(t("131")),
    width: first(t("a002")), height: first(t("a003")),
  };
  const any = Object.values(exif).some((x) => x !== undefined && x !== "");
  return any ? { exif } : { none: true };
}

const first = (x) => (Array.isArray(x) && !Array.isArray(x[0]) && x.length ? (typeof x[0] === "number" && x.length === 1 ? x[0] : x[0]) : x);
const str = (x) => (typeof x === "string" ? x.replace(/\0+$/, "").trim() || undefined : undefined);

function readVal(v, o, type, count, le) {
  const out = [];
  for (let i = 0; i < count; i++) {
    switch (type) {
      case 1: case 7: out.push(v.getUint8(o + i)); break;
      case 2: { let s = ""; for (let k = 0; k < count; k++) s += String.fromCharCode(v.getUint8(o + k)); return s; }
      case 3: out.push(v.getUint16(o + i * 2, le)); break;
      case 4: out.push(v.getUint32(o + i * 4, le)); break;
      case 9: out.push(v.getInt32(o + i * 4, le)); break;
      case 5: out.push([v.getUint32(o + i * 8, le), v.getUint32(o + i * 8 + 4, le)]); break;
      case 10: out.push([v.getInt32(o + i * 8, le), v.getInt32(o + i * 8 + 4, le)]); break;
      default: return undefined;
    }
  }
  if (type === 5 || type === 10) return count === 1 ? out[0] : out;
  return count === 1 ? out[0] : out;
}

export const EXPLAIN = {
  make: ["Camera make", "The manufacturer written by the camera."],
  model: ["Camera model", "Tells you the sensor size and capabilities the photo was shot with."],
  lens: ["Lens", "The lens attached, if the camera recorded it."],
  fNumber: ["Aperture", "The f-number used. Small numbers (f/1.8) = wide opening, shallow depth of field, more light."],
  exposureTime: ["Shutter speed", "How long the sensor collected light. Fast (1/1000 s) freezes motion; slow (1 s) blurs it."],
  iso: ["ISO", "Sensitivity setting. Higher ISO brightens the image but increases noise."],
  focalLength: ["Focal length", "Lens focal length in mm. Larger = narrower view (zoomed in)."],
  focalLength35: ["35 mm equivalent", "Focal length scaled to a full-frame equivalent so different cameras can be compared."],
  exposureBias: ["Exposure compensation", "How many stops the photographer asked the camera to go brighter (+) or darker (−) than its meter suggested."],
  dateTime: ["Date taken", "When the shutter was pressed (camera clock)."],
  program: ["Exposure program", "The shooting mode the camera reported."],
  metering: ["Metering mode", "How the camera measured light for exposure."],
  flash: ["Flash", "Whether the flash fired."],
  whiteBalance: ["White balance", "Whether white balance was automatic or manual."],
  width: ["Width (px)", "Image width in pixels."], height: ["Height (px)", "Image height in pixels."], software: ["Software", "Editing software that last saved the file, if any."],
};

export const PROGRAMS = { 0: "Not defined", 1: "Manual", 2: "Program AE", 3: "Aperture priority (Av)", 4: "Shutter priority (Tv)", 5: "Creative (slow speed)", 6: "Action (high speed)", 7: "Portrait", 8: "Landscape" };
export const METERING = { 0: "Unknown", 1: "Average", 2: "Centre-weighted average", 3: "Spot", 4: "Multi-spot", 5: "Evaluative / pattern", 6: "Partial" };

export function formatExif(e) {
  const out = {};
  if (e.make) out.make = e.make; if (e.model) out.model = e.model; if (e.lens) out.lens = e.lens;
  if (e.fNumber) out.fNumber = "f/" + (Math.round(e.fNumber * 10) / 10);
  if (e.exposureTime) out.exposureTime = e.exposureTime >= 1 ? e.exposureTime + " s" : "1/" + Math.round(1 / e.exposureTime) + " s";
  if (e.iso) out.iso = "ISO " + e.iso;
  if (e.focalLength) out.focalLength = Math.round(e.focalLength * 10) / 10 + " mm";
  if (e.focalLength35) out.focalLength35 = e.focalLength35 + " mm";
  if (e.exposureBias !== undefined) out.exposureBias = (e.exposureBias > 0 ? "+" : "") + (Math.round(e.exposureBias * 100) / 100) + " EV";
  if (e.dateTime) out.dateTime = e.dateTime;
  if (e.program !== undefined) out.program = PROGRAMS[e.program] || "Code " + e.program;
  if (e.metering !== undefined) out.metering = METERING[e.metering] || "Code " + e.metering;
  if (e.flash !== undefined) out.flash = e.flash & 1 ? "Fired" : "Did not fire";
  if (e.whiteBalance !== undefined) out.whiteBalance = e.whiteBalance === 0 ? "Auto" : "Manual";
  if (e.width) out.width = String(e.width); if (e.height) out.height = String(e.height); if (e.software) out.software = e.software;
  return out;
}
