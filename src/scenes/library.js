// Scene library. Each scene is a stack of depth layers (sky, background, mid, subject, foreground).
// The renderer scales, defocuses and motion-blurs every layer independently from real optics,
// so changing aperture, focus distance, focal length or shutter speed affects each layer correctly.
// Artwork is procedural vector painting (no photographic assets ship with this build).

import { W, H, HZ, R, rgba, mix, shade, big, band, blob, glow, paintSky, hazeOver, trees, grass, light } from "./helpers.js";

/* ---------- people & animals ---------- */
function person(ctx, c, { backlit = false } = {}) {
  const L = c.light, sx = L.sunX ?? 0, hard = L.contrast;
  const skin = "#d9a47f", dark = shade(skin, 1 - 0.45 * hard), lit = mix(skin, "#ffe6cf", 0.25 * hard);
  const cx = 400, top = 165;
  // torso
  ctx.fillStyle = "#6b7a8f"; ctx.beginPath();
  ctx.moveTo(cx - 135, 470); ctx.quadraticCurveTo(cx - 140, 275, cx - 60, 262); ctx.lineTo(cx + 60, 262); ctx.quadraticCurveTo(cx + 140, 275, cx + 135, 470); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba("#000", 0.12 + 0.12 * hard); ctx.beginPath();
  ctx.moveTo(cx + (sx >= 0 ? -135 : 135), 470); ctx.quadraticCurveTo(cx + (sx >= 0 ? -140 : 140), 275, cx + (sx >= 0 ? -60 : 60), 262); ctx.lineTo(cx, 262); ctx.lineTo(cx, 470); ctx.fill();
  // neck
  ctx.fillStyle = dark; ctx.fillRect(cx - 24, 232, 48, 40);
  // hair back
  blob(ctx, cx, top + 52, 58, 66, "#3a281c");
  // head
  const g = ctx.createLinearGradient(cx - 50, 0, cx + 50, 0);
  const left = sx >= 0 ? dark : lit, right = sx >= 0 ? lit : dark;
  g.addColorStop(0, backlit ? dark : left); g.addColorStop(0.5, backlit ? shade(skin, 0.62) : skin); g.addColorStop(1, backlit ? dark : right);
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, top + 60, 44, 58, 0, 0, Math.PI * 2); ctx.fill();
  // hair front
  ctx.fillStyle = "#3a281c"; ctx.beginPath(); ctx.ellipse(cx, top + 22, 50, 30, 0, Math.PI, 0); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx - 50, top + 22); ctx.quadraticCurveTo(cx - 62, top + 90, cx - 44, top + 112); ctx.lineTo(cx - 40, top + 40); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx + 50, top + 22); ctx.quadraticCurveTo(cx + 62, top + 90, cx + 44, top + 112); ctx.lineTo(cx + 40, top + 40); ctx.fill();
  // face features
  const f = backlit ? 0.6 : 1;
  ctx.fillStyle = `rgba(255,255,255,${0.95 * f})`; blob(ctx, cx - 17, top + 62, 8, 4.5, ctx.fillStyle); blob(ctx, cx + 17, top + 62, 8, 4.5, ctx.fillStyle);
  const pup = c.redEye ? "#d4241a" : "#3b2a20", pr = c.redEye ? 4.3 : 3.6; blob(ctx, cx - 17, top + 62, pr, pr, pup); blob(ctx, cx + 17, top + 62, pr, pr, pup);
  ctx.strokeStyle = "#2c1d15"; ctx.lineWidth = 2.2; ctx.beginPath();
  ctx.moveTo(cx - 28, top + 50); ctx.quadraticCurveTo(cx - 17, top + 44, cx - 7, top + 49); ctx.moveTo(cx + 7, top + 49); ctx.quadraticCurveTo(cx + 17, top + 44, cx + 28, top + 50); ctx.stroke();
  ctx.strokeStyle = rgba("#7a4a38", 0.6); ctx.beginPath(); ctx.moveTo(cx, top + 62); ctx.quadraticCurveTo(cx - 5, top + 80, cx + 2, top + 84); ctx.stroke();
  ctx.strokeStyle = "#a4534b"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 14, top + 98); ctx.quadraticCurveTo(cx, top + 108, cx + 14, top + 98); ctx.stroke();
  if (backlit) { // rim light on the side facing the sun
    ctx.strokeStyle = rgba("#ffe6b8", 0.9); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(cx, top + 60, 46, 60, 0, -Math.PI * 0.85, -Math.PI * 0.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 135, 470); ctx.quadraticCurveTo(cx + 140, 275, cx + 60, 262); ctx.stroke();
  }
}

function bird(ctx, c) {
  const a = Math.sin(2 * Math.PI * 5 * c.phase) * 0.95, cx = 400, cy = 150;
  const wing = (dir, alpha) => {
    ctx.save(); ctx.translate(cx - 4, cy - 4); ctx.rotate(-a * dir - 0.12);
    ctx.fillStyle = rgba("#3b2f2a", alpha);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-30, -dir * 66, -10, -dir * 108); ctx.quadraticCurveTo(24, -dir * 66, 30, -dir * 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba("#9c8b78", alpha * 0.6); ctx.beginPath(); ctx.moveTo(-6, -dir * 40); ctx.quadraticCurveTo(-12, -dir * 80, -10, -dir * 104); ctx.quadraticCurveTo(8, -dir * 70, 10, -dir * 36); ctx.fill();
    ctx.restore();
  };
  wing(-1, 0.85);
  ctx.fillStyle = "#4a3a30"; ctx.beginPath(); ctx.ellipse(cx, cy, 34, 12, -0.05, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#cdbfae"; ctx.beginPath(); ctx.ellipse(cx + 2, cy + 4, 28, 6, -0.05, 0, Math.PI); ctx.fill();
  ctx.fillStyle = "#4a3a30"; ctx.beginPath(); ctx.moveTo(cx - 32, cy - 2); ctx.lineTo(cx - 62, cy - 10); ctx.lineTo(cx - 60, cy + 8); ctx.closePath(); ctx.fill();
  blob(ctx, cx + 34, cy - 5, 9, 8, "#3a2c24"); ctx.fillStyle = "#d9a441"; ctx.beginPath(); ctx.moveTo(cx + 42, cy - 7); ctx.lineTo(cx + 56, cy - 3); ctx.lineTo(cx + 42, cy - 1); ctx.fill();
  blob(ctx, cx + 37, cy - 7, 1.8, 1.8, "#fff");
  wing(1, 1);
}

function runner(ctx, c) {
  const p = 2 * Math.PI * 2.6 * c.phase, cx = 400, hip = 290;
  const leg = (ph, col) => {
    const th = Math.sin(ph) * 0.85, kn = Math.max(0, Math.sin(ph - 1.2)) * 1.3 + 0.2;
    ctx.strokeStyle = col; ctx.lineWidth = 15; ctx.lineCap = "round";
    const kx = cx + Math.sin(th) * 46, ky = hip + Math.cos(th) * 46;
    const fx = kx + Math.sin(th - kn) * 48, fy = ky + Math.cos(th - kn) * 48;
    ctx.beginPath(); ctx.moveTo(cx, hip); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.fillStyle = "#e8e8ea"; ctx.beginPath(); ctx.ellipse(fx + 8, fy + 3, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  };
  const arm = (ph, col) => {
    const th = Math.sin(ph) * 0.9;
    ctx.strokeStyle = col; ctx.lineWidth = 11; ctx.lineCap = "round";
    const ex = cx + 4 + Math.sin(th) * 34, ey = 215 + Math.cos(th) * 34, hx = ex + Math.sin(th + 1.3) * 30, hy = ey + Math.cos(th + 1.3) * 30;
    ctx.beginPath(); ctx.moveTo(cx + 4, 215); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
  };
  arm(p, "#b9835f"); leg(p + Math.PI, "#b9835f");
  ctx.fillStyle = "#1f4d9c"; ctx.beginPath(); ctx.moveTo(cx - 26, 196); ctx.lineTo(cx + 30, 196); ctx.lineTo(cx + 22, hip + 4); ctx.lineTo(cx - 20, hip + 4); ctx.fill();
  ctx.fillStyle = "#14233f"; ctx.fillRect(cx - 22, hip - 6, 44, 24);
  blob(ctx, cx + 12, 176, 15, 17, "#c48c66"); ctx.fillStyle = "#2a1c14"; ctx.beginPath(); ctx.ellipse(cx + 10, 170, 16, 12, 0, Math.PI, 0); ctx.fill();
  leg(p, "#c48c66"); arm(p + Math.PI, "#c48c66");
}

function pedestrian(ctx, c, x, col) {
  const p = 2 * Math.PI * 1.8 * c.phase + x;
  const hip = 332;
  ctx.strokeStyle = "#2b2f3a"; ctx.lineWidth = 7; ctx.lineCap = "round";
  for (const s of [0, Math.PI]) { const a = Math.sin(p + s) * 0.5; ctx.beginPath(); ctx.moveTo(x, hip); ctx.lineTo(x + Math.sin(a) * 34, hip + Math.cos(a) * 34); ctx.stroke(); }
  ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x - 11, 282, 22, 52, 6); ctx.fill();
  blob(ctx, x, 272, 7.5, 8.5, "#c8946f");
}

/* ---------- scene painters ---------- */
const sky = (extra) => ({ id: "sky", role: "sky", kind: "refl", paint: (ctx, c) => paintSky(ctx, c, extra) });

function portraitScene(id, name, backlit) {
  return {
    id, name, group: "Portrait", ref: { subjD: 2.5, bgD: 25 },
    zones: backlit ? { subject: -2.2, surround: 1.4 } : { subject: 0.3, surround: 0.3 },
    suggestLight: backlit ? "golden" : "overcast",
    desc: backlit ? "Subject with the sun behind them. The meter sees a bright background and under-exposes the face." : "Person standing in a park. Background trees sit far behind the subject.",
    coach: {
      goal: "Separate the subject from the background and keep skin tones correct.",
      start: { mode: "Av", ap: "f/5.6", sh: "1/250", iso: 100, focal: 55, lens: "kit" },
      why: ["Aperture priority lets you choose how blurry the background is while the camera keeps exposure correct.", "A longer focal length and a wider aperture both make the background softer; so does more distance between subject and background.", "1/250 s is safely fast for a standing person and handheld shake."],
      mistakes: ["Focusing on the background instead of the eyes.", backlit ? "Trusting evaluative metering with a bright background — try partial metering on the face or +1 EV." : "Shooting at f/1.8 with the nose in focus and the eyes soft: DOF is only centimetres deep."],
    },
    layers: [
      sky({}),
      { id: "bg", role: "bg", kind: "refl", paint: (ctx, c) => {
        trees(ctx, c, { y: HZ + 8, seed: 4, count: 36, base: "#355230", light: "#9ac15a", size: 1.2 });
        const rr = R(21); for (let i = 0; i < 70; i++) blob(ctx, -W + rr() * W * 3, 150 + rr() * 120, 3 + rr() * 5, 3 + rr() * 5, rgba("#fff6c8", 0.9));
        grass(ctx, c, HZ + 4, H * 2, { a: "#6c9a42", b: "#4a7a30", seed: 12, blades: 260 }); hazeOver(ctx, c, 0.7);
      } },
      { id: "subject", role: "subject", kind: "refl", paint: (ctx, c) => {
        blob(ctx, 400, 450, 230, 42, rgba("#2c4a1e", 0.5));
        person(ctx, c, { backlit });
      } },
      { id: "fg", role: "fg", kind: "refl", paint: (ctx) => {
        const rr = R(31);
        for (const side of [-1, 1]) for (let i = 0; i < 18; i++) {
          const x = 400 + side * (230 + rr() * 330), y = 330 + rr() * 140, s = 14 + rr() * 22;
          for (let k = 0; k < 7; k++) { ctx.fillStyle = rgba(i % 2 ? "#f1b6d8" : "#ffe27a", 0.95); ctx.beginPath(); ctx.ellipse(x + Math.cos(k) * s * 0.6, y + Math.sin(k) * s * 0.6, s * 0.5, s * 0.3, k, 0, Math.PI * 2); ctx.fill(); }
          blob(ctx, x, y, s * 0.3, s * 0.3, "#8a5a1c");
          ctx.strokeStyle = "#3f6a2a"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8, y + 90); ctx.stroke();
        }
      } },
    ],
  };
}

export const SCENES = [
  portraitScene("portrait", "Outdoor portrait", false),
  portraitScene("portrait-back", "Backlit portrait", true),
  {
    id: "bird", name: "Bird in flight", group: "Wildlife", ref: { subjD: 15, bgD: 150 }, zones: { subject: -1.6, surround: 0.5 }, suggestLight: "cloudy",
    desc: "A bird crosses the frame at about 12 m/s. Wings beat five times a second.",
    coach: {
      goal: "Freeze both the bird's travel and its wingbeat.",
      start: { mode: "Tv", ap: "f/5.6", sh: "1/2000", iso: 800, focal: 250, lens: "tele" },
      why: ["Wings move far faster than the body, so you need roughly 1/1000–1/2000 s to freeze them.", "In Tv the camera adjusts aperture automatically; raise ISO until the shutter speed you want is reachable.", "AI Servo AF keeps refocusing on the moving bird instead of locking on the first distance (One-Shot).", "A moderately closed aperture (f/5.6–f/8) gives some depth-of-field margin if focus is slightly off."],
      mistakes: ["Shutter slower than 1/1000 s: wings turn into a smear.", "Using One-Shot AF: focus locks once and the bird moves out of the focus plane.", "Dropping ISO to 100 and accepting 1/125 s — a clean but blurry photo."],
    },
    layers: [
      sky({ clouds: 0.8 }),
      { id: "bg", role: "bg", kind: "refl", paint: (ctx, c) => { trees(ctx, c, { y: HZ + 20, seed: 9, count: 44, base: "#2f4b36", light: "#6e9a58", size: 0.9 }); hazeOver(ctx, c, 1.4); } },
      { id: "bird", role: "subject", kind: "refl", motion: { type: "lateral", v: 12 }, rate: 5, paint: bird },
    ],
  },
  {
    id: "street", name: "Street: car & pedestrians", group: "Street", ref: { subjD: 15, bgD: 70 }, zones: { subject: 0, surround: 0.4 }, suggestLight: "afternoon",
    desc: "A car passes at 40 km/h while pedestrians walk slowly in the background.",
    coach: {
      goal: "Freeze the car without freezing the sense of motion in the wheels — or pan with it.",
      start: { mode: "Tv", ap: "f/5.6", sh: "1/500", iso: 200, focal: 35, lens: "kit" },
      why: ["1/500 s freezes the car body; wheel spokes still show slight blur, which looks natural.", "Panning at 1/60 s keeps the car sharp and streaks the background — try the Pan toggle.", "Pedestrians move at ~1.4 m/s, so they freeze at much slower shutter speeds than the car."],
      mistakes: ["Panning with too fast a shutter: no background streak, no feeling of speed.", "Slow shutter on a static camera: car becomes a smear."],
    },
    layers: [
      sky({ clouds: 0.5 }),
      { id: "bg", role: "bg", kind: "refl", paint: (ctx, c) => {
        const rr = R(5);
        for (let i = 0; i < 14; i++) {
          const x = -W + i * 190, w = 150 + rr() * 60, h = 120 + rr() * 150, col = shade(["#8d8478", "#a39a8c", "#7b8590", "#9a8a80"][i % 4], 0.9 + rr() * 0.2);
          ctx.fillStyle = col; ctx.fillRect(x, HZ - h, w, h + 5);
          ctx.fillStyle = rgba("#2a3340", 0.75); for (let yy = HZ - h + 12; yy < HZ - 16; yy += 24) for (let xx = x + 10; xx < x + w - 14; xx += 24) ctx.fillRect(xx, yy, 14, 14);
        }
        band(ctx, HZ, H * 3, "#6e6f72", "#4a4b4e"); ctx.fillStyle = rgba("#e8e4d4", 0.7); for (let x = -W; x < W * 3; x += 120) ctx.fillRect(x, 392, 60, 5);
        ctx.fillStyle = "#9a9a96"; ctx.fillRect(-W * 2, HZ + 4, W * 5, 22); hazeOver(ctx, c, 0.6);
      } },
      { id: "peds", role: "fixed", dist: 9, ref: 9, kind: "refl", motion: { type: "lateral", v: 1.4 }, rate: 1.8, paint: (ctx, c) => { pedestrian(ctx, c, 250, "#a23b3b"); pedestrian(ctx, c, 330, "#3b6aa2"); pedestrian(ctx, c, 600, "#4f8a4a"); } },
      { id: "car", role: "subject", kind: "refl", motion: { type: "lateral", v: 11 }, rate: 5.3, paint: (ctx, c) => {
        const ph = 2 * Math.PI * 5.3 * c.phase;
        ctx.fillStyle = rgba("#000", 0.35); ctx.beginPath(); ctx.ellipse(400, 352, 210, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#b5322a"; ctx.beginPath(); ctx.roundRect(205, 285, 390, 66, 18); ctx.fill();
        ctx.beginPath(); ctx.moveTo(280, 288); ctx.lineTo(320, 238); ctx.lineTo(480, 238); ctx.lineTo(535, 288); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#c8dcea"; ctx.beginPath(); ctx.moveTo(300, 285); ctx.lineTo(332, 246); ctx.lineTo(395, 246); ctx.lineTo(395, 285); ctx.fill(); ctx.beginPath(); ctx.moveTo(410, 285); ctx.lineTo(410, 246); ctx.lineTo(474, 246); ctx.lineTo(512, 285); ctx.fill();
        ctx.fillStyle = "#f4e7b0"; ctx.fillRect(578, 300, 14, 12); ctx.fillStyle = "#e23b2a"; ctx.fillRect(208, 300, 10, 12);
        for (const wx of [290, 510]) {
          blob(ctx, wx, 346, 33, 33, "#16161a"); blob(ctx, wx, 346, 20, 20, "#b9bcc2");
          ctx.strokeStyle = "#555"; ctx.lineWidth = 3; for (let k = 0; k < 5; k++) { const a = ph + (k * 2 * Math.PI) / 5; ctx.beginPath(); ctx.moveTo(wx, 346); ctx.lineTo(wx + Math.cos(a) * 19, 346 + Math.sin(a) * 19); ctx.stroke(); }
        }
      } },
    ],
  },
  {
    id: "waterfall", name: "Waterfall", group: "Special", ref: { subjD: 20, bgD: 40 }, zones: { subject: 0.9, surround: -0.6 }, suggestLight: "overcast",
    desc: "Water falls at about 3 m/s over dark rocks. Slow shutter speeds turn it silky.",
    coach: {
      goal: "Make the water look smooth and silky while keeping the rocks sharp.",
      start: { mode: "M", ap: "f/11", sh: '1"', iso: 100, focal: 24, lens: "kit" },
      why: ["Around 0.5–2 s is long enough to blend the water into streaks while the rocks (not moving) stay sharp.", "Use ISO 100 and a closed aperture so the long exposure doesn't overexpose — that's why overcast light is ideal.", "A tripod is essential: any shake blurs the rocks as well. Toggle 'Tripod'.", "In bright light you would need an ND filter (not simulated)."],
      mistakes: ["Shooting handheld at 1 s: everything is blurred, not just the water.", "Overexposing the white water — check the histogram's right edge."],
    },
    layers: [
      { id: "bg", role: "bg", kind: "refl", paint: (ctx, c) => {
        paintSky(ctx, c, { clouds: 1 }); trees(ctx, c, { y: 120, seed: 15, count: 24, base: "#27412c", light: "#5f8a48", size: 1.6 });
        ctx.fillStyle = "#3b3836"; ctx.beginPath(); ctx.moveTo(-W, 90); for (let x = -W; x < W * 2; x += 40) ctx.lineTo(x, 90 + ((x * 37) % 23) - 6); ctx.lineTo(W * 2, H * 3); ctx.lineTo(-W, H * 3); ctx.fill(); hazeOver(ctx, c, 1);
      } },
      { id: "water", role: "subject", kind: "refl", motion: { type: "internal", v: 3 }, paint: (ctx, c) => {
        const rr = R(77), loop = 360;
        ctx.fillStyle = "#363230"; ctx.fillRect(280, 60, 240, 300);
        ctx.fillStyle = rgba("#dfeaf2", 0.35); ctx.fillRect(300, 60, 200, 300);
        for (let i = 0; i < 260; i++) {
          const x = 300 + rr() * 200, y0 = rr() * loop, len = 10 + rr() * 34, y = ((y0 + c.vDesign * c.phase) % loop + loop) % loop + 40;
          ctx.strokeStyle = rgba(rr() > 0.4 ? "#ffffff" : "#bcd4e4", 0.55 + rr() * 0.4); ctx.lineWidth = 2 + rr() * 3;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rr() - 0.5) * 2, y + len); ctx.stroke();
        }
        glow(ctx, 400, 388, 170, "#ffffff", 0.45);
        band(ctx, 372, 470, "#3d4a52", "#232b30");
        for (let i = 0; i < 70; i++) { blob(ctx, 270 + rr() * 260, 372 + rr() * 24, 4 + rr() * 8, 2 + rr() * 3, rgba("#fff", 0.6)); }
      } },
      { id: "rocks", role: "fg", kind: "refl", paint: (ctx) => {
        const rr = R(51);
        for (let i = 0; i < 14; i++) { const x = -60 + rr() * 920, y = 400 + rr() * 80, s = 40 + rr() * 80; ctx.fillStyle = shade("#4a4642", 0.7 + rr() * 0.6); ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = rgba("#5f8a3c", 0.6); ctx.beginPath(); ctx.ellipse(x - s * 0.2, y - s * 0.35, s * 0.5, s * 0.14, 0, 0, Math.PI * 2); ctx.fill(); }
      } },
    ],
  },
  {
    id: "nightcity", name: "City night & light trails", group: "Special", ref: { subjD: 25, bgD: 1500 }, zones: { subject: -1.5, surround: -0.3 }, suggestLight: "street", emisBoost: 4.2,
    desc: "A road with traffic, street lamps and a distant skyline. Lamps become bokeh discs when out of focus; cars become light trails on long exposures.",
    coach: {
      goal: "Capture glowing light trails with sharp surroundings.",
      start: { mode: "M", ap: "f/8", sh: '15"', iso: 100, focal: 24, lens: "kit" },
      why: ["Static buildings stay sharp only if the camera is perfectly still: use the tripod toggle.", "Cars keep moving during the exposure and draw lines of light across the sensor.", "ISO 100 keeps noise low because the tripod removes the need for a fast shutter.", "A closed aperture (f/8) gives sharp stars-bursts-free lamps and deep focus."],
      mistakes: ["Handheld long exposures: every light turns into a squiggle.", "High ISO with 15 s: unnecessary noise and clipped lights."],
    },
    layers: [
      sky({ clouds: 0.2 }),
      { id: "skyline", role: "bg", kind: "refl", paint: (ctx, c) => {
        const rr = R(61); for (let i = 0; i < 24; i++) { const x = -W + i * 110, w = 80 + rr() * 60, h = 90 + rr() * 170; ctx.fillStyle = shade("#2a2d3a", 0.7 + rr() * 0.6); ctx.fillRect(x, HZ - h, w, h + 8); }
        band(ctx, HZ, H * 3, "#202228", "#14151a");
      } },
      { id: "windows", role: "bg", kind: "emis", paint: (ctx, c) => {
        const rr = R(61); for (let i = 0; i < 24; i++) { const x = -W + i * 110, w = 80 + rr() * 60, h = 90 + rr() * 170; for (let yy = HZ - h + 8; yy < HZ - 8; yy += 14) for (let xx = x + 6; xx < x + w - 8; xx += 14) if (rr() > 0.55) light(ctx, c, xx + 3, yy + 3, 2.4, rr() > 0.5 ? "#ffd78a" : "#fff0c8", 0.65); }
      } },
      { id: "lamps", role: "mid", kind: "emis", paint: (ctx, c) => { for (let i = -6; i < 14; i++) { light(ctx, c, 40 + i * 140, 255 + (i % 2) * 12, 5, "#ffcf7a", 1); light(ctx, c, 70 + i * 140, 330, 3, "#ffe3a8", 0.7); } } },
      { id: "carbody", role: "subject", kind: "refl", motion: { type: "lateral", v: 14, periodic: 260 }, paint: (ctx) => { for (let k = -12; k < 20; k++) { const x = k * 260; ctx.fillStyle = "#1a1b22"; ctx.beginPath(); ctx.roundRect(x, 318, 150, 36, 12); ctx.fill(); ctx.fillRect(x + 30, 296, 85, 26); } } },
      { id: "carlights", role: "subject", kind: "emis", motion: { type: "lateral", v: 14, periodic: 260 }, paint: (ctx, c) => { for (let k = -12; k < 20; k++) { const x = k * 260; light(ctx, c, x + 144, 336, 6, "#fff4d0", 1); light(ctx, c, x + 144, 346, 5, "#fff4d0", 0.9); light(ctx, c, x + 6, 332, 5, "#ff2a1c", 1); light(ctx, c, x + 6, 342, 4, "#ff2a1c", 0.9); } } },
    ],
  },
  {
    id: "runner", name: "Sprinting athlete", group: "Sports", ref: { subjD: 12, bgD: 90 }, zones: { subject: 0, surround: 0.5 }, suggestLight: "afternoon",
    desc: "A runner moves at 7 m/s. Arms and legs move even faster than the body.",
    coach: {
      goal: "Freeze the athlete — or pan to keep them sharp against a streaked background.",
      start: { mode: "Tv", ap: "f/5.6", sh: "1/1000", iso: 400, focal: 100, lens: "tele" },
      why: ["Limbs swing at several times the torso speed; 1/1000 s freezes them, 1/500 s leaves slight blur on hands and feet.", "AI Servo AF keeps tracking as the distance changes.", "Panning at 1/60–1/125 s keeps the body sharp while the stadium streaks."],
      mistakes: ["Panning too slowly or too quickly — the subject smears too.", "Using One-Shot AF on a moving athlete."],
    },
    layers: [
      sky({ clouds: 0.4 }),
      { id: "stadium", role: "bg", kind: "refl", paint: (ctx, c) => {
        const rr = R(88); band(ctx, 140, HZ, "#6d717a", "#4e5058");
        for (let i = 0; i < 1600; i++) blob(ctx, -W + rr() * W * 3, 150 + rr() * 110, 2.4, 3, ["#c94b4b", "#e8d048", "#4b78c9", "#f0f0f0", "#3c3c44"][Math.floor(rr() * 5)]);
        ctx.fillStyle = "#e1d9c8"; ctx.fillRect(-W * 2, HZ - 10, W * 5, 14);
        band(ctx, HZ + 4, H * 3, "#b4492f", "#8a2f1f"); ctx.fillStyle = rgba("#fff", 0.85); for (const y of [330, 392]) ctx.fillRect(-W * 2, y, W * 5, 4);
        hazeOver(ctx, c, 0.5);
      } },
      { id: "runner", role: "subject", kind: "refl", motion: { type: "lateral", v: 7 }, rate: 2.6, paint: runner },
    ],
  },
  {
    id: "macro", name: "Macro flower & bee", group: "Macro", ref: { subjD: 0.3, bgD: 3 }, zones: { subject: 0.2, surround: 0, }, suggestLight: "partial",
    desc: "A flower 30 cm from the lens with a bee on a petal. Depth of field is only millimetres deep.",
    coach: {
      goal: "Keep the eye of the flower and the bee sharp with a soft garden behind.",
      start: { mode: "Av", ap: "f/8", sh: "1/250", iso: 400, focal: 55, lens: "kit" },
      why: ["At macro distances depth of field is tiny, so f/8 or more is needed even for a small subject.", "Longer shutter speeds blur the bee's wings; 1/250 s still shows a blur, 1/1000 s crisper wings.", "Focus is critical: even a 1 cm error drops the subject out of the thin sharp slice."],
      mistakes: ["Opening to f/2.8 and being surprised that only the stamens are sharp.", "Forgetting the lens's minimum focus distance (see the lens note)."],
    },
    layers: [
      { id: "garden", role: "bg", kind: "refl", paint: (ctx, c) => {
        band(ctx, -H * 2, H * 3, "#6a9640", "#2f5a2a"); const rr = R(9);
        for (let i = 0; i < 90; i++) blob(ctx, -W + rr() * W * 3, -150 + rr() * 720, 14 + rr() * 38, 12 + rr() * 30, rgba(["#f4d96b", "#f7b5d6", "#ffffff", "#9fd070", "#d9ee9a"][i % 5], 0.5 + rr() * 0.4));
        for (let i = 0; i < 30; i++) blob(ctx, -W + rr() * W * 3, rr() * 450, 6, 6, rgba("#fffbe0", 0.9)); hazeOver(ctx, c, 0.5);
      } },
      { id: "flower", role: "subject", kind: "refl", paint: (ctx, c) => {
        ctx.strokeStyle = "#3e7a2e"; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(420, 520); ctx.quadraticCurveTo(380, 400, 400, 300); ctx.stroke();
        for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; ctx.save(); ctx.translate(400, 250); ctx.rotate(a); const g = ctx.createLinearGradient(0, 0, 0, -118); g.addColorStop(0, "#9a2f78"); g.addColorStop(1, "#f08ac4"); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -76, 24, 52, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = rgba("#6a1850", 0.4); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, -118); ctx.stroke(); ctx.restore(); }
        blob(ctx, 400, 250, 30, 30, "#e5b82a"); const rr = R(2); for (let i = 0; i < 80; i++) blob(ctx, 400 + (rr() - 0.5) * 54, 250 + (rr() - 0.5) * 54, 2, 2, rgba(i % 2 ? "#8a5a10" : "#fbe58a", 0.9));
        // bee
        ctx.save(); ctx.translate(455, 195); ctx.rotate(-0.4);
        blob(ctx, 0, 0, 26, 14, "#f2c02a"); ctx.fillStyle = "#1c1a14"; for (const x of [-10, 2, 14]) ctx.fillRect(x, -13, 6, 26);
        blob(ctx, 28, -2, 11, 10, "#1c1a14"); blob(ctx, 32, -4, 2.5, 2.5, "#fff");
        const flapBlur = c.T > 1 / 500;
        for (const d of [-1, 1]) { ctx.fillStyle = rgba("#e8f2ff", flapBlur ? 0.28 : 0.55); ctx.beginPath(); ctx.ellipse(-2, d * 20, 20, 8, d * (flapBlur ? 0 : 0.5), 0, Math.PI * 2); ctx.fill(); if (flapBlur) { ctx.beginPath(); ctx.ellipse(-2, d * 22, 22, 18, 0, 0, Math.PI * 2); ctx.fill(); } }
        ctx.restore();
      } },
      { id: "leaf", role: "fg", kind: "refl", paint: (ctx) => { ctx.fillStyle = "#2b6a24"; ctx.beginPath(); ctx.moveTo(-60, 470); ctx.quadraticCurveTo(80, 220, 260, 470); ctx.fill(); ctx.beginPath(); ctx.moveTo(900, 470); ctx.quadraticCurveTo(760, 300, 640, 470); ctx.fill(); } },
    ],
  },
  {
    id: "landscape", name: "Mountain lake", group: "Landscape", ref: { subjD: 3, bgD: 6000 }, zones: { subject: -0.4, surround: 0.7 }, suggestLight: "golden",
    desc: "Rocks a few metres away, a lake, and mountains kilometres away. A classic depth-of-field problem.",
    coach: {
      goal: "Keep everything sharp from the foreground rocks to the mountains.",
      start: { mode: "Av", ap: "f/11", sh: "1/60", iso: 100, focal: 18, lens: "kit" },
      why: ["Wide angle and f/8–f/11 give huge depth of field.", "Focus about one-third into the scene (or at the hyperfocal distance) so the foreground and infinity both fall within the sharp zone.", "Below f/16 diffraction starts to soften the whole image — check the DOF Lab numbers.", "ISO 100 and a tripod give the cleanest result."],
      mistakes: ["Focusing on the mountains and leaving foreground rocks blurred.", "Using f/22 'for maximum sharpness': diffraction makes it softer than f/11."],
    },
    layers: [
      sky({ clouds: 0.5 }),
      { id: "mountains", role: "bg", kind: "refl", paint: (ctx, c) => {
        for (const [i, col, amp, yb] of [[0, "#7f8aa3", 120, 210], [1, "#5b6a84", 90, 238]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-W * 2, HZ + 10); const rr = R(30 + i); for (let x = -W * 2; x <= W * 3; x += 35) ctx.lineTo(x, yb - Math.abs(Math.sin(x * 0.0045 + i) * amp) - rr() * 22); ctx.lineTo(W * 3, HZ + 10); ctx.fill(); }
        ctx.fillStyle = rgba("#fff", 0.85); for (const x of [90, 470, 700]) { ctx.beginPath(); ctx.moveTo(x - 38, 122); ctx.lineTo(x, 70); ctx.lineTo(x + 36, 124); ctx.fill(); } hazeOver(ctx, c, 1.3);
      } },
      { id: "lake", role: "fixed", dist: 600, ref: 600, kind: "refl", paint: (ctx, c) => {
        band(ctx, HZ, H * 3, mix(c.light.sky[1], "#4b6a82", 0.4), mix(c.light.sky[0], "#2a4054", 0.5)); const rr = R(14); ctx.strokeStyle = rgba("#fff", 0.35); for (let i = 0; i < 120; i++) { const y = HZ + 6 + rr() * 170, x = -W + rr() * W * 3; ctx.lineWidth = 1 + (y - HZ) * 0.012; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 20 + rr() * 80, y); ctx.stroke(); }
        trees(ctx, c, { y: HZ + 6, seed: 19, count: 40, base: "#2d4a30", light: "#5b8a4c", size: 0.55 });
      } },
      { id: "rocks", role: "subject", kind: "refl", paint: (ctx, c) => {
        const rr = R(70); grass(ctx, c, 380, 560, { a: "#5a7a3a", b: "#3a5a28", seed: 5, blades: 200 });
        for (let i = 0; i < 9; i++) { const x = rr() * 900 - 50, y = 395 + rr() * 70, s = 38 + rr() * 90; ctx.fillStyle = shade("#6c675f", 0.7 + rr() * 0.5); ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.52, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = rgba("#fff", 0.18); ctx.beginPath(); ctx.ellipse(x - s * 0.2, y - s * 0.25, s * 0.55, s * 0.14, 0, 0, Math.PI * 2); ctx.fill(); }
      } },
    ],
  },
  {
    id: "moon", name: "Moon & stars", group: "Special", ref: { subjD: 80, bgD: 80 }, zones: { subject: 17.5, surround: -0.5, ws: { evaluative: 0.04, cwa: 0.02, partial: 1 } }, suggestLight: "moon", emisBoost: 17.5,
    desc: "The Moon is lit by direct sunlight, so exposure follows 'Sunny 16' even though the sky is black. Use the 55–250mm lens to make it large.",
    coach: {
      goal: "Expose the Moon's surface detail — not the dark sky.",
      start: { mode: "M", ap: "f/8", sh: "1/250", iso: 200, focal: 250, lens: "tele" },
      why: ["The Moon is a sunlit object: roughly f/11 at 1/ISO seconds (sunny 16) gives a correct exposure.", "Metering the dark sky tells the camera to expose for darkness and blows the Moon out — use manual exposure or partial metering.", "At 250mm the Moon is still small on an APS-C frame; longer shutter speeds also blur it slightly due to Earth's rotation."],
      mistakes: ["Evaluative auto exposure: the white blob.", "Slow shutter speeds without tracking: the Moon smears."],
    },
    layers: [
      { id: "sky", role: "sky", kind: "refl", paint: (ctx, c) => { big(ctx, "#02030a"); band(ctx, HZ - 60, HZ + 10, "#02030a", "#0c1226"); } },
      { id: "stars", role: "sky", kind: "emis", motion: { type: "lateral", omega: 7.29e-5 }, paint: (ctx, c) => { const rr = R(404); for (let i = 0; i < 380; i++) { const mag = rr(); light(ctx, c, -W + rr() * W * 3, -H + rr() * (HZ + H) , 0.7 + mag * mag * 1.8, mag > 0.9 ? "#ffe9c8" : "#d6e2ff", 0.4 + mag * 0.6); } } },
      { id: "moon", role: "sky", kind: "emis", motion: { type: "lateral", omega: 7.29e-5 }, paint: (ctx) => {
        const x = 560, y = 120, r = 5.8; glow(ctx, x, y, r * 3.5, "#aab7d8", 0.12);
        const g = ctx.createRadialGradient(x - 1, y - 1, 0, x, y, r); g.addColorStop(0, "#f0eee6"); g.addColorStop(1, "#d6d2c6"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        const rr = R(12); ctx.fillStyle = rgba("#7a7a74", 0.55); for (let i = 0; i < 14; i++) { const a = rr() * 6.28, d = rr() * r * 0.7; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.6 + rr() * 1.3, 0, Math.PI * 2); ctx.fill(); }
      } },
      { id: "treeline", role: "bg", kind: "refl", paint: (ctx, c) => { trees(ctx, c, { y: HZ + 20, seed: 33, count: 38, base: "#07090c", light: "#0d1218", size: 1.3 }); } },
    ],
  },
];

export const SCENE_BY_ID = Object.fromEntries(SCENES.map((s) => [s.id, s]));
export const SCENE_GROUPS = [...new Set(SCENES.map((s) => s.group))];
