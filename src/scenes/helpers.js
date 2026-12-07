// Drawing helpers shared by the procedural scenes. Design canvas is 800x450 at
// 35mm on APS-C; the renderer scales every layer from that reference.

export const W = 800, H = 450, HZ = 262; // horizon line (eye level)

export function R(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const rgba = (h, a = 1) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };
export function mix(a, b, t) {
  const A = hex(a), B = hex(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
export const shade = (h, k) => "#" + hex(h).map((v) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, "0")).join("");

export function big(ctx, color) {
  ctx.fillStyle = color;
  ctx.fillRect(-W * 2, -H * 2, W * 5, H * 5);
}

/** Vertical gradient filling an extended band. */
export function band(ctx, y0, y1, top, bottom) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(-W * 2, y0, W * 5, y1 - y0);
}

export function blob(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

export function glow(ctx, x, y, r, color, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

/** Sky: gradient from the lighting preset, clouds depending on weather/preset, optional sun. */
export function paintSky(ctx, c, { clouds } = {}) {
  const L = c.light;
  band(ctx, -H * 2, HZ, L.sky[0], L.sky[1]);
  band(ctx, HZ, H * 3, L.sky[1], L.sky[1]);
  const heavy = ["overcast", "cloudy"].includes(L.id) || ["cloudy", "foggy", "rainy", "snowy"].includes(L.weather);
  const amount = clouds ?? (heavy ? 1 : 0.35);
  const rr = R(7);
  if (heavy) {
    ctx.fillStyle = rgba(mix(L.sky[0], "#d8dce0", 0.55), 0.75);
    ctx.fillRect(-W * 2, -H * 2, W * 5, HZ + H * 2);
  }
  for (let i = 0; i < 26 * amount + 3; i++) {
    const x = -W + rr() * W * 3, y = -60 + rr() * (HZ - 30), s = 30 + rr() * 80;
    for (let k = 0; k < 6; k++) blob(ctx, x + (k - 2.5) * s * 0.35, y + (rr() - 0.5) * s * 0.18, s * (0.35 + rr() * 0.3), s * 0.17, rgba("#ffffff", heavy ? 0.28 : 0.5));
  }
  if (L.sunX !== null && L.ev > 8 && !heavy) {
    const sx = W / 2 + L.sunX * W * 0.5, sy = 70 + Math.abs(L.sunX) * 130;
    glow(ctx, sx, sy, 150, "#fff4d6", 0.65);
    blob(ctx, sx, sy, 20, 20, "#ffffff");
  }
  if (L.haze > 0) { ctx.fillStyle = rgba(L.sky[1], L.haze * 0.6); ctx.fillRect(-W * 2, -H * 2, W * 5, H * 5); }
}

export function hazeOver(ctx, c, strength = 1) {
  const L = c.light;
  if (L.haze > 0) { ctx.fillStyle = rgba(L.sky[1], Math.min(0.85, L.haze * 0.9 * strength)); ctx.fillRect(-W * 2, -H * 2, W * 5, H * 5); }
}

export function trees(ctx, c, { y = HZ, seed = 3, count = 40, base = "#2f4a2a", light = "#5a7e3c", spread = 3, size = 1 } = {}) {
  const rr = R(seed);
  for (let i = 0; i < count; i++) {
    const x = -W + (i / count) * W * spread + rr() * 40, s = (34 + rr() * 38) * size;
    blob(ctx, x, y - s * 0.55, s * 0.62, s * 0.8, shade(base, 0.85 + rr() * 0.3));
    for (let k = 0; k < 5; k++) blob(ctx, x - s * 0.2 + rr() * s * 0.4, y - s * (0.6 + rr() * 0.6), s * 0.26, s * 0.2, rgba(light, 0.55));
  }
  band(ctx, y - 6, y + H, base, shade(base, 0.7));
}

export function grass(ctx, c, y0, y1, { a = "#5c8a3a", b = "#3c6a28", seed = 11, blades = 500 } = {}) {
  band(ctx, y0, y1, a, b);
  const rr = R(seed);
  for (let i = 0; i < blades; i++) {
    const x = -W + rr() * W * 3, y = y0 + rr() * (y1 - y0), l = 6 + (y - y0) * 0.06 + rr() * 6;
    ctx.strokeStyle = rgba(rr() > 0.5 ? shade(a, 1.15) : shade(b, 0.85), 0.8);
    ctx.lineWidth = 1 + (y - y0) * 0.004;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rr() - 0.5) * 5, y - l); ctx.stroke();
  }
}

/** A bright light that renders as a bokeh disc when defocused (energy preserved). Used in emissive layers. */
export function light(ctx, c, x, y, r, color, a = 1) {
  const R2 = Math.max(r, c.blurR || 0);
  const k = Math.min(1, (r / R2) ** 2);
  const g = ctx.createRadialGradient(x, y, R2 * 0.55, x, y, R2);
  g.addColorStop(0, rgba(color, a * k)); g.addColorStop(0.85, rgba(color, a * k * 0.95)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R2, 0, Math.PI * 2); ctx.fill();
}

export const lerp = (a, b, t) => a + (b - a) * t;
