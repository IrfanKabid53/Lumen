import assert from "node:assert/strict";
import * as X from "../src/engine/exposure.js";
import * as O from "../src/engine/optics.js";
import * as W from "../src/engine/whitebalance.js";
import * as N from "../src/engine/noise.js";
import * as C from "../src/engine/camera.js";
import { resolveLighting, lightFromHour } from "../src/engine/lighting.js";

let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log("ok  -", name); };
const near = (a, b, eps = 0.02) => assert.ok(Math.abs(a - b) <= eps, `${a} !~ ${b}`);

t("label tables have expected length", () => {
  assert.equal(X.APERTURE_LABELS.length, 31);
  assert.equal(X.SHUTTER_LABELS.length, 52);
  assert.equal(X.SHUTTER_LABELS[0], '30"');
  assert.equal(X.SHUTTER_LABELS[51], "1/4000");
});
t("f/4 -> f/2.8 is one stop more light", () => {
  const a = X.apertureIndexOf(4), b = X.apertureIndexOf(2.8);
  assert.equal(a - b, 3);
  near(X.lightStops(12, X.apertureN(b), 1 / 250) - X.lightStops(12, X.apertureN(a), 1 / 250), 1, 0.01);
});
t("1/250 -> 1/125 is one stop more light", () => {
  const i250 = X.shutterIndexFromLabel("1/250"), i125 = X.shutterIndexFromLabel("1/125");
  assert.equal(i250 - i125, 3);
  near(X.lightStops(12, 5.6, X.shutterT(i125)) - X.lightStops(12, 5.6, X.shutterT(i250)), 1, 0.01);
});
t("ISO 100 -> 200 is one stop of amplification", () => near(X.isoStops(200) - X.isoStops(100), 1, 1e-9));
t("equivalent exposures give equal brightness", () => {
  const a = X.brightnessOffset(13, X.apertureN(X.apertureIndexOf(5.6)), 1 / 250, 100);
  const b = X.brightnessOffset(13, X.apertureN(X.apertureIndexOf(8)), 1 / 125, 100);
  near(a, b, 0.05);
  const c = X.brightnessOffset(13, X.apertureN(X.apertureIndexOf(5.6)), 1 / 500, 200);
  near(a, c, 0.05);
});
t("sunny 16: f/16 1/100 ISO100 is ~correct in midday sun (EV 15)", () => {
  near(X.brightnessOffset(15, 16, 1 / 100, 100), 0, 0.5);
});
t("depth of field matches reference calculator (50mm f/8 @3m, c=0.019)", () => {
  const d = O.depthOfField(50, 8, 3000, 0.019);
  near(d.H / 1000, 16.5, 0.1); near(d.near / 1000, 2.544, 0.01); near(d.far / 1000, 3.655, 0.01);
});
t("DOF grows with smaller aperture, shrinks with longer focal length", () => {
  const a = O.depthOfField(50, 2, 3000, 0.019).total, b = O.depthOfField(50, 8, 3000, 0.019).total;
  assert.ok(b > a);
  const c = O.depthOfField(100, 8, 3000, 0.019).total;
  assert.ok(c < b);
});
t("beyond the hyperfocal distance the far limit is infinity", () => assert.equal(O.depthOfField(18, 11, 5000, 0.019).far, Infinity));
t("blur disc is zero at the focus plane and grows with distance", () => {
  assert.equal(O.blurDiscMM(50, 2, 3000, 3000), 0);
  assert.ok(O.blurDiscMM(50, 2, 3000, 20000) > O.blurDiscMM(50, 2, 3000, 6000));
  assert.ok(O.blurDiscMM(50, 1.4, 3000, 20000) > O.blurDiscMM(50, 5.6, 3000, 20000));
});
t("field of view, crop factor", () => {
  near(O.cropFactor(O.SENSORS.apsc), 1.62, 0.03);
  near(O.fieldOfView(50, O.SENSORS.ff).h, 39.6, 0.1);
  near(O.equivalentFocal(18, O.SENSORS.apsc), 29, 0.6);
});
t("motion blur scales linearly with shutter time", () => {
  const a = O.imageSpeedMM(35, 12, 15) * (1 / 250), b = O.imageSpeedMM(35, 12, 15) * (1 / 125);
  near(b / a, 2, 1e-9);
});
t("white balance neutral when matched, warm when tungsten is under daylight WB", () => {
  const st = { wb: "tungsten", wbK: 5200 };
  const neutral = W.colourCast(st, { k: 3200, mixed: false });
  near(neutral[0] / neutral[2], 1, 0.12);
  const warm = W.colourCast({ wb: "daylight" }, { k: 3000 });
  assert.ok(warm[0] / warm[2] > 1.8);
  const cool = W.colourCast({ wb: "daylight" }, { k: 9500 });
  assert.ok(cool[0] / cool[2] < 0.8);
});
t("noise: SNR rises with captured light, read noise falls with ISO", () => {
  assert.ok(N.midtoneSNR(0, 100) > N.midtoneSNR(-4, 100));
  assert.ok(N.readNoise(6400) < N.readNoise(100));
  assert.ok(N.midtoneSNR(-4, 6400) < N.midtoneSNR(-4, 100) * 1.2);
  // Same final brightness: ISO 1600 w/ 4 fewer stops of light is much noisier than ISO 100 with full light
  assert.ok(N.midtoneSNR(-4, 1600) < N.midtoneSNR(0, 100) / 3);
});

const base = {
  lens: "kit", focal: 35, sensor: "apsc", mode: "M", apIdx: X.apertureIndexOf(5.6), shIdx: X.shutterIndexFromLabel("1/250"),
  iso: 100, isoAuto: false, comp: 0, metering: "evaluative", tripod: false,
};
const scene = { zones: { subject: 0, surround: 0 } };
const light = resolveLighting({ lightPreset: "cloudy", weather: "sunny" });

t("manual mode: offset follows the three settings independently", () => {
  const p = { ...base, lens: "prime", focal: 50 };
  const a = C.solve(p, scene, light);
  const b = C.solve({ ...p, apIdx: p.apIdx - 3 }, scene, light);
  near(b.offset - a.offset, 1, 0.01);
  const c = C.solve({ ...p, iso: 200 }, scene, light);
  near(c.offset - a.offset, 1, 0.01);
  const d = C.solve({ ...p, shIdx: p.shIdx - 3 }, scene, light);
  near(d.offset - a.offset, 1, 0.01);
  // kit lens at 35mm cannot open beyond ~f/4.5: the request is clamped, never exceeding the lens
  const k = C.solve({ ...base, apIdx: 3 }, scene, light);
  assert.ok(k.N >= 4.4);
});
t("Av: changing aperture keeps exposure ~correct by moving the shutter", () => {
  const a = C.solve({ ...base, mode: "Av" }, scene, light);
  const b = C.solve({ ...base, mode: "Av", apIdx: base.apIdx + 6 }, scene, light);
  assert.ok(Math.abs(a.offset) < 0.35 && Math.abs(b.offset) < 0.35);
  assert.ok(b.t > a.t * 3);
});
t("Tv: changing shutter keeps exposure ~correct by moving the aperture", () => {
  const a = C.solve({ ...base, mode: "Tv", shIdx: X.shutterIndexFromLabel("1/500") }, scene, light);
  assert.ok(Math.abs(a.offset) < 0.35);
});
t("exposure compensation +1 brightens Av image by ~1 stop; ignored in manual (no Auto ISO)", () => {
  const a = C.solve({ ...base, mode: "Av" }, scene, light);
  const b = C.solve({ ...base, mode: "Av", comp: 3 }, scene, light);
  near(b.offset - a.offset, 1, 0.35);
  const m0 = C.solve(base, scene, light), m1 = C.solve({ ...base, comp: 3 }, scene, light);
  near(m1.offset, m0.offset, 1e-9);
  const m2 = C.solve({ ...base, comp: 3, isoAuto: true, iso: 100 }, scene, light);
  assert.ok(m2.iso !== undefined);
});
t("lens limits: kit lens cannot open past f/3.5 at 18mm or f/5.6 at 55mm", () => {
  const r18 = C.apertureRange(C.LENSES.kit, 18), r55 = C.apertureRange(C.LENSES.kit, 55);
  assert.equal(X.apertureLabel(r18.open), "f/3.5");
  assert.equal(X.apertureLabel(r55.open), "f/5.6");
});
t("Auto ISO rises in dim light and respects the 1100D range", () => {
  const dim = resolveLighting({ lightPreset: "lowroom", weather: "sunny" });
  const r = C.solve({ ...base, mode: "P", isoAuto: true }, scene, dim);
  assert.ok(r.iso >= 800 && r.iso <= 6400);
  const a = C.solve({ ...base, mode: "auto" }, scene, resolveLighting({ lightPreset: "dark", weather: "sunny" }));
  assert.ok(a.iso <= 3200);
});
t("metering modes disagree for a backlit subject", () => {
  const back = { zones: { subject: -2.5, surround: 1.5 } };
  const L = 13;
  const ev = C.meterReading(L, back.zones, "evaluative"), part = C.meterReading(L, back.zones, "partial"), cwa = C.meterReading(L, back.zones, "cwa");
  assert.ok(part < cwa && cwa < 13 + 1.5 && ev > part);
});
t("sun model: hour slider moves from dark to bright and back", () => {
  assert.ok(lightFromHour(12).ev > lightFromHour(7).ev && lightFromHour(7).ev > lightFromHour(19).ev && lightFromHour(19).ev > lightFromHour(23).ev);
});
console.log(`\n${passed} tests passed`);
