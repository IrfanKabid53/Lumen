// Canvas renderer. For every depth layer it applies:
//   1. perspective scale from focal length, sensor size and subject/background distance,
//   2. defocus blur from the thin-lens circle-of-confusion formula (+ diffraction + ISO softening),
//   3. motion blur by integrating the layer over the exposure time (multi-sample accumulation),
//   4. camera shake along a random direction when handheld.
// Then a per-pixel pipeline applies exposure (stops), lighting colour, white balance, noise and a tone curve.

import { W, H, HZ } from "../scenes/helpers.js";
import { blurDiscMM, airyDiscMM, mmToPx, shakeBlurMM } from "../engine/optics.js";
import { isoStops } from "../engine/exposure.js";
import { colourCast } from "../engine/whitebalance.js";
import { MIDGREY_ELECTRONS_ISO100, readNoise, rng, gauss } from "../engine/noise.js";
import { computeHistogram } from "../engine/histogram.js";
import { flashAtSubject, litFraction, falloff } from "../engine/flash.js";

const FL_MAX = 25, PAD = 96, MAX_SIGMA = 30, REF_F = 35, REF_W = 22.2;
const lin = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }

function mk(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas; canvas.width = W; canvas.height = H;
    this.ctx = canvas.getContext("2d", { willReadFrequently: true });
    this.R = mk(W, H); this.E = mk(W, H); this.F = mk(W, H); this.L = mk(W, H);
    this.fc = this.F.getContext("2d", { willReadFrequently: true }); this.lc = this.L.getContext("2d");
    this.tmp = mk(W + PAD * 2, H + PAD * 2); this.acc = mk(W + PAD * 2, H + PAD * 2);
    this.rc = this.R.getContext("2d", { willReadFrequently: true });
    this.ec = this.E.getContext("2d", { willReadFrequently: true });
    this.tc = this.tmp.getContext("2d"); this.ac = this.acc.getContext("2d");
  }

  layerGeometry(layer, scene, state) {
    const { subjD, bgD } = state, ref = scene.ref;
    switch (layer.role) {
      case "sky": return { d: 1e6, ref: 1e6 };
      case "bg": return { d: bgD, ref: ref.bgD };
      case "subject": return { d: subjD, ref: ref.subjD };
      case "fg": return { d: Math.max(0.1, subjD * 0.45), ref: ref.subjD * 0.45 };
      case "mid": return { d: Math.sqrt(subjD * bgD), ref: Math.sqrt(ref.subjD * ref.bgD) };
      default: return { d: layer.dist, ref: layer.ref ?? layer.dist };
    }
  }

  /** Render and return analysis info. p = { scene, state, sol, light, clock, seed } */
  render(p) {
    const { scene, state, sol, light, clock = 0, seed = 1 } = p;
    const f = sol.focal, sensor = sol.sensor, N = sol.N, T = sol.t;
    const sf = state.focusD * 1000;
    const zoom = (f * REF_W) / (REF_F * sensor.w);
    const subjLayer = scene.layers.find((l) => l.role === "subject" && l.motion?.v);
    const omegaPan = state.pan && subjLayer ? 0.95 * (subjLayer.motion.v / state.subjD) : 0;
    const shakePx = state.tripod ? 0 : mmToPx(shakeBlurMM(f, T), sensor, W);
    const shakeAng = rng(seed * 7 + 3)() * Math.PI;
    const isoSoft = 0.3 * isoStops(sol.iso);
    const airyPx = mmToPx(airyDiscMM(N), sensor, W);

    const rc = this.rc, ec = this.ec;
    rc.setTransform(1, 0, 0, 1, 0, 0); ec.setTransform(1, 0, 0, 1, 0, 0);
    rc.globalCompositeOperation = "source-over"; rc.fillStyle = "#000"; rc.fillRect(0, 0, W, H);
    ec.globalCompositeOperation = "source-over"; ec.fillStyle = "#000"; ec.fillRect(0, 0, W, H);
    const info = { layers: [], shakePx, airyPx };
    const fl = !!state.flash;
    const fc = this.fc, lc = this.lc;
    fc.globalCompositeOperation = "source-over"; fc.filter = "none"; fc.fillStyle = "#000"; fc.fillRect(0, 0, W, H);
    let flashInfo = null;
    if (fl) {
      const amb = 2 ** (sol.offset + (scene.zones?.subject || 0));
      flashInfo = flashAtSubject({ N, iso: sol.iso, d: state.subjD, ambientSubject: amb, fec: (state.fec || 0) / 3 });
      flashInfo.lit = litFraction(T); flashInfo.ambientSubject = amb;
    }

    for (const layer of scene.layers) {
      const g = this.layerGeometry(layer, scene, state);
      const s = zoom * (g.ref / g.d);
      const bMM = blurDiscMM(f, N, sf, g.d * 1000);
      const bPx = mmToPx(bMM, sensor, W);
      const defocusPx = Math.sqrt(bPx * bPx + airyPx * airyPx + 0.5 + isoSoft * isoSoft);
      const emis = layer.kind === "emis";
      // Motion
      const m = layer.motion || {};
      const vObj = m.v || 0, om = m.omega || 0;
      const vImg0 = mmToPx(f * (vObj / g.d + om), sensor, W);
      const vImg = mmToPx(f * (vObj / g.d + om - omegaPan), sensor, W);
      const vDesign = mmToPx(f * (vObj / g.d), sensor, W) / s;
      const lateral = m.type === "lateral" || (om && !m.type) || (omegaPan > 0 && layer.role !== "sky" && !m.type);
      const rate = layer.rate || 0;
      let Tspan = T, alphaScale = 1;
      const blurLen = lateral ? Math.abs(vImg) * T : 0;
      if (lateral && Math.abs(vImg) > 1e-6) {
        if (m.periodic) Tspan = Math.min(T, (m.periodic * s) / Math.abs(vImg));
        else { const cross = (1.3 * W) / Math.abs(vImg); if (T > cross) { Tspan = cross; alphaScale = cross / T; } }
      }
      if (m.type === "internal" && vDesign > 1e-6) Tspan = Math.min(T, 360 / (vDesign * 1));
      if (rate && rate * Tspan > 2) Tspan = 2 / rate;
      const spanLateral = lateral ? Math.abs(vImg) * Tspan : 0;
      const spanInternal = m.type === "internal" ? mmToPx(f * (vObj / g.d), sensor, W) * Tspan : 0;
      const spanRate = rate && rate * Tspan > 0.01 ? rate * Tspan * 12 : 0;
      const spanShake = shakePx;
      const need = Math.max(spanLateral, spanInternal, spanRate, spanShake);
      const n = need < 0.6 ? 1 : Math.min(56, Math.ceil(need / 1.4) + 1);

      const sigma = Math.min(MAX_SIGMA, emis ? Math.sqrt(airyPx * airyPx + 0.5 + isoSoft * isoSoft) / 4 : defocusPx / 4);
      const blurR = emis ? Math.min(MAX_SIGMA * 3, bPx / 2) / s : 0;

      // Accumulate
      const ac = this.ac, tc = this.tc;
      ac.setTransform(1, 0, 0, 1, 0, 0); ac.globalCompositeOperation = "source-over"; ac.globalAlpha = 1; ac.clearRect(0, 0, W + PAD * 2, H + PAD * 2);
      let dxClock = 0;
      if (lateral && vObj && !state.pan && !m.periodic && Math.abs(vImg0) > 1e-6) { const P = (1.3 * W) / Math.abs(vImg0); dxClock = vImg0 * ((((clock + P / 2) % P) + P) % P - P / 2); }
      for (let i = 0; i < n; i++) {
        const u = n > 1 ? i / (n - 1) : 0.5, tau = (u - 0.5) * Tspan;
        const dx = dxClock + (lateral ? vImg * tau : 0) + Math.cos(shakeAng) * spanShake * (u - 0.5);
        const dy = Math.sin(shakeAng) * spanShake * (u - 0.5);
        tc.setTransform(1, 0, 0, 1, 0, 0); tc.clearRect(0, 0, W + PAD * 2, H + PAD * 2);
        tc.save(); tc.translate(PAD + dx, PAD + dy); tc.translate(W / 2, HZ); tc.scale(s, s); tc.translate(-W / 2, -HZ);
        layer.paint(tc, { w: W, h: H, light, redEye: !!state.flash && !state.redEyeLamp && state.subjD < 6, flash: !!state.flash, phase: clock + tau + (m.type === "internal" ? Tspan / 2 : 0), T, vDesign, blurR, scale: s });
        tc.restore();
        ac.globalCompositeOperation = "lighter"; ac.globalAlpha = alphaScale / n; ac.drawImage(this.tmp, 0, 0);
      }
      ac.globalAlpha = 1;
      const target = emis ? ec : rc;
      target.globalCompositeOperation = emis ? "lighter" : "source-over";
      target.filter = sigma > 0.2 ? `blur(${sigma.toFixed(2)}px)` : "none";
      target.drawImage(this.acc, -PAD, -PAD);
      target.filter = "none";
      if (fl && !emis && layer.role !== "sky") {
        const gl = falloff(state.subjD, g.d);
        lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = "source-over"; lc.clearRect(0, 0, W, H);
        lc.filter = sigma > 0.2 ? `blur(${sigma.toFixed(2)}px)` : "none"; lc.drawImage(this.acc, -PAD, -PAD); lc.filter = "none";
        if (layer.role === "subject" && state.flashShadow !== false) {
          // hard on-axis flash: a shadow falls on whatever is behind the subject
          const sh = document.createElement("canvas"); sh.width = W; sh.height = H; const sc = sh.getContext("2d");
          sc.drawImage(this.L, 0, 0); sc.globalCompositeOperation = "source-in"; sc.fillStyle = "#000"; sc.fillRect(0, 0, W, H);
          fc.save(); fc.globalAlpha = 0.85; fc.filter = "blur(5px)"; fc.drawImage(sh, 24 * zoom, 10 * zoom); fc.restore();
        }
        lc.globalCompositeOperation = "source-atop"; lc.fillStyle = `rgba(0,0,0,${1 - Math.min(1, gl / FL_MAX) ** (1 / 2.2)})`; lc.fillRect(0, 0, W, H);
        fc.globalCompositeOperation = "source-over"; fc.drawImage(this.L, 0, 0);
        info.flashGmax = FL_MAX;
      }
      info.layers.push({ id: layer.id, role: layer.role, distance: g.d, defocusPx: bPx, sigma, blurLen: Math.max(spanLateral, spanInternal), samples: n, scale: s });
    }

    if (fl) {
      const lit = flashInfo.lit;
      if (lit < 1) { fc.fillStyle = "#000"; fc.fillRect(0, H * lit, W, H); }
      info.flash = flashInfo;
    }
    this.tone(scene, state, sol, light, seed, info);
    return info;
  }

  tone(scene, state, sol, light, seed, info) {
    const R = this.rc.getImageData(0, 0, W, H), E = this.ec.getImageData(0, 0, W, H);
    const cast = colourCast(state, light);
    const fl = state.flash && info.flash;
    const Fd = fl ? this.fc.getImageData(0, 0, W, H).data : null;
    const fcast = fl ? colourCast(state, { k: 5600, mixed: false }) : null;
    const fscale = fl ? info.flash.rel * FL_MAX : 0;
    const expo = 2 ** sol.offset, boost = 2 ** (sol.offset + (scene.emisBoost || 0));
    const ls = sol.lightStops, rn = readNoise(sol.iso);
    const K = MIDGREY_ELECTRONS_ISO100 * 2 ** ls / 0.18;
    const nrf = state.noiseReduction ? { off: 1, low: 0.8, std: 0.65, strong: 0.5 }[state.noiseReduction] ?? 1 : 1;
    const midSigma = Math.sqrt(MIDGREY_ELECTRONS_ISO100 * 2 ** ls + rn * rn) / (MIDGREY_ELECTRONS_ISO100 * 2 ** ls);
    const doNoise = midSigma * nrf > 0.004;
    const rand = rng(seed * 2654435761);
    const out = this.ctx.createImageData(W, H), d = out.data, r = R.data, e = E.data;
    const clipWarn = state.clipWarn;
    const STY = { auto: [1.05, 1.0], standard: [1.1, 1.08], portrait: [0.92, 0.96], landscape: [1.28, 1.1], neutral: [0.85, 0.9], faithful: [1.0, 1.0], mono: [0, 1.1] };
    const [sat, con] = STY[state.style || "standard"] || STY.standard;
    const alo = { off: 0, low: 0.5, std: 1, strong: 1.6 }[state.alo || "off"] || 0;
    const sh0 = state.htp ? 0.5 : 0.8;
    const toDisp = (v) => {
      if (v <= 0) return 0;
      if (alo) v += alo * 0.22 * Math.max(0, 0.18 - v) * (1 - v / 0.18 * 0.5);
      let x = v > sh0 ? sh0 + (1 - sh0) * (1 - Math.exp(-(v - sh0) / (1 - sh0))) : v;
      x = x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055;
      return x > 1 ? 255 : x * 255;
    };
    for (let i = 0; i < r.length; i += 4) {
      const lr = lin[r[i]], lg = lin[r[i + 1]], lb = lin[r[i + 2]];
      let R_ = lr * cast[0] * expo + lin[e[i]] * cast[0] * boost;
      let G_ = lg * cast[1] * expo + lin[e[i + 1]] * cast[1] * boost;
      let B_ = lb * cast[2] * expo + lin[e[i + 2]] * cast[2] * boost;
      if (fl) {
        R_ += lin[Fd[i]] * fcast[0] * fscale; G_ += lin[Fd[i + 1]] * fcast[1] * fscale; B_ += lin[Fd[i + 2]] * fcast[2] * fscale;
      }
      if (doNoise) {
        const base = Math.max(0.0008, 0.2126 * lr + 0.7152 * lg + 0.0722 * lb);
        const n = K * base; // electrons in this pixel
        const sg = (Math.sqrt(n + rn * rn) / n) * nrf;
        const gl = gauss(rand) * 0.85;
        R_ *= 1 + sg * (gl + gauss(rand) * 0.5);
        G_ *= 1 + sg * (gl + gauss(rand) * 0.3);
        B_ *= 1 + sg * (gl + gauss(rand) * 0.5);
      }
      let dr = toDisp(R_), dg = toDisp(G_), db = toDisp(B_);
      if (sat !== 1 || con !== 1) {
        const y = 0.2126 * dr + 0.7152 * dg + 0.0722 * db;
        dr = y + (dr - y) * sat; dg = y + (dg - y) * sat; db = y + (db - y) * sat;
        dr = 128 + (dr - 128) * con; dg = 128 + (dg - 128) * con; db = 128 + (db - 128) * con;
      }
      d[i] = dr; d[i + 1] = dg; d[i + 2] = db; d[i + 3] = 255;
    }
    info.hist = computeHistogram(d);
    if (clipWarn) {
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] >= 253 || d[i + 1] >= 253 || d[i + 2] >= 253) { d[i] = 255; d[i + 1] = 30; d[i + 2] = 60; }
        else if (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2] <= 3) { d[i] = 30; d[i + 1] = 90; d[i + 2] = 255; }
      }
    }
    this.ctx.putImageData(out, 0, 0);
    info.cast = cast; info.midNoise = midSigma * nrf;
  }
}
