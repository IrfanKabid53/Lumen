import assert from "node:assert/strict";
import { parseExif, formatExif } from "../src/engine/exif.js";

// Build a tiny JPEG with a little-endian EXIF block we fully control.
function build(entriesIfd0, entriesExif) {
  const enc = (s) => [...s].map((c) => c.charCodeAt(0)).concat(0);
  const parts = []; // [bytes]
  // layout: header(8) | IFD0 | ExifIFD | data area
  const ifd0Count = entriesIfd0.length + 1, exCount = entriesExif.length;
  const ifd0Off = 8, ifd0Size = 2 + ifd0Count * 12 + 4, exOff = ifd0Off + ifd0Size, exSize = 2 + exCount * 12 + 4;
  let dataOff = exOff + exSize; const data = [];
  const put = (bytes) => { const o = dataOff + data.length; data.push(...bytes); return o; };
  const u16 = (n) => [n & 255, n >> 8], u32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  const entry = ({ tag, type, vals }) => {
    let bytes;
    if (type === 2) bytes = enc(vals); else if (type === 3) bytes = vals.flatMap(u16); else if (type === 5) bytes = vals.flatMap(([a, b]) => [...u32(a), ...u32(b)]); else if (type === 4) bytes = vals.flatMap(u32);
    const count = type === 2 ? bytes.length : vals.length;
    const e = [...u16(tag), ...u16(type), ...u32(count)];
    if (bytes.length <= 4) e.push(...bytes, ...Array(4 - bytes.length).fill(0)); else e.push(...u32(put(bytes)));
    return e;
  };
  const ifd0 = [...u16(ifd0Count), ...entriesIfd0.flatMap(entry), ...entry({ tag: 0x8769, type: 4, vals: [exOff] }), ...u32(0)];
  const ex = [...u16(exCount), ...entriesExif.flatMap(entry), ...u32(0)];
  const tiff = [0x49, 0x49, 42, 0, ...u32(8), ...ifd0, ...ex, ...data];
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const len = app1.length + 2;
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, len >> 8, len & 255, ...app1, 0xff, 0xda, 0, 2, 0xff, 0xd9]).buffer;
}

let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok  -", name); };

t("reads aperture, shutter, ISO, focal length, model, bias, date", () => {
  const buf = build(
    [{ tag: 0x010f, type: 2, vals: "Canon" }, { tag: 0x0110, type: 2, vals: "Canon EOS 1100D" }],
    [{ tag: 0x829a, type: 5, vals: [[1, 250]] }, { tag: 0x829d, type: 5, vals: [[56, 10]] }, { tag: 0x8827, type: 3, vals: [400] }, { tag: 0x9003, type: 2, vals: "2024:05:01 10:20:30" }, { tag: 0x9204, type: 5, vals: [[1, 3]] }, { tag: 0x920a, type: 5, vals: [[35, 1]] }]);
  const r = parseExif(buf); assert.ok(r.exif);
  assert.equal(r.exif.model, "Canon EOS 1100D"); assert.equal(r.exif.iso, 400); assert.equal(r.exif.fNumber, 5.6);
  assert.ok(Math.abs(r.exif.exposureTime - 1 / 250) < 1e-9); assert.equal(r.exif.focalLength, 35);
  const f = formatExif(r.exif);
  assert.equal(f.exposureTime, "1/250 s"); assert.equal(f.fNumber, "f/5.6"); assert.equal(f.iso, "ISO 400"); assert.equal(f.exposureBias, "+0.33 EV"); assert.equal(f.dateTime, "2024:05:01 10:20:30");
});
t("JPEG without EXIF reports none and invents nothing", () => {
  const buf = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xda, 0, 2, 0xff, 0xd9]).buffer;
  const r = parseExif(buf); assert.ok(r.none); assert.equal(r.exif, undefined);
});
t("non-JPEG is rejected clearly", () => { const r = parseExif(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]).buffer); assert.ok(r.notJpeg); });
t("truncated data does not throw", () => { const b = build([{ tag: 0x0110, type: 2, vals: "X" }], [{ tag: 0x8827, type: 3, vals: [100] }]); parseExif(b.slice(0, 40)); });
console.log(`\n${n} exif tests passed`);
