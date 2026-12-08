// The intro's kitchen smoke: seeds, particle maths, timings and drawing.
//
// One copy, used by both:
//   - the site (introSmoke.js → IntroOverlay), which draws the end of the
//     smoke live over the real page after the video stops, and
//   - the video renderer (tools/intro-video/scene.html, which loads this file
//     from /core/smokeCore.js), which draws it into the videos.
// Because both draw from the same code, the hand-over from video to live
// smoke can't drift. This file must stay plain JavaScript with no imports,
// so the renderer can load it straight into the browser without a build.

// Video time (seconds) where the site's canvas takes over, and where the
// intro ends.
export const HANDOVER = 2.84;
export const END = 4.0;

// Seeds for the six smoke-puff textures (the renderer makes them; the site
// loads them as webp files exported from it).
export const PUFF_SEEDS = [11, 23, 37, 41, 53, 67];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, x) => a + (b - a) * x;
const inOutCubic = (x) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The 4-second cut maps real time t onto the beats' own clock tt (the zoom,
// smoke and reveal were timed on a longer cut first): knots are [t, tt].
const WARP = [[1.0, 0], [1.35, 1.0], [2.0, 2.35], [2.25, 2.8], [2.85, 4.1], [3.5, 6.0], [4.0, 7.2]];
export const warp = (t) => {
  if (t <= WARP[0][0]) return 0;
  for (let i = 1; i < WARP.length; i += 1) {
    if (t <= WARP[i][0]) {
      const [a, x] = WARP[i - 1];
      const [b, y] = WARP[i];
      return x + ((y - x) * (t - a)) / (b - a);
    }
  }
  const [a, x] = WARP[WARP.length - 2];
  const [b, y] = WARP[WARP.length - 1];
  return y + ((t - b) * (y - x)) / (b - a);
};

// Logical frame: 1280x720 for the landscape video, 720x1280 for portrait.
export const frameSize = (portrait) =>
  portrait ? { W: 720, H: 1280 } : { W: 1280, H: 720 };

export function makeParticles(W, H) {
  const r = rng(7);
  const out = [];
  for (let i = 0; i < 260; i += 1) {
    const birth = 2.3 + Math.pow(r(), 0.9) * 2.3;
    const fromCentre = r() < 0.45;
    out.push({
      birth,
      life: 2.6 + r() * 1.6,
      x0: fromCentre ? W * (0.3 + r() * 0.4) : -120 + r() * (W + 240),
      y0: H + 120 + r() * 160,
      vy: 260 + r() * 260,
      acc: 60 + r() * 80,
      drift: (r() - 0.5) * 90,
      wob: 18 + r() * 40,
      wf: 0.7 + r() * 1.3,
      ph: r() * 6.28,
      s0: 220 + r() * 260,
      grow: 0.55 + r() * 0.6,
      rot: r() * 6.28,
      spin: (r() - 0.5) * 0.6,
      sprite: Math.floor(r() * PUFF_SEEDS.length),
      alpha: 0.38 + r() * 0.4,
      warm: r() < 0.3,
    });
  }
  return out;
}

// Copies of the puffs tinted `color` (warm kitchen light through the steam,
// or dust). Takes images or canvases.
export function tintSprites(images, color = "rgba(255,170,110,.55)") {
  return images.map((img) => {
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  });
}

// One layer of puffs at smoke time tt. `which` is "back" (behind the fog
// body, every third puff) or "front".
export function drawPuffs(ctx, tt, which, { particles, sprites, warm }) {
  for (let i = 0; i < particles.length; i += 1) {
    const p = particles[i];
    if ((i % 3 === 0) !== (which === "back")) continue;
    const age = tt - p.birth;
    if (age < 0 || age > p.life) continue;
    const y = p.y0 - p.vy * age - 0.5 * p.acc * age * age;
    const x = p.x0 + p.drift * age + p.wob * Math.sin(p.wf * age * 3 + p.ph);
    const size = p.s0 * (1 + p.grow * age);
    const fade = smooth(clamp(age / 0.5)) * smooth(clamp((p.life - age) / 1.1));
    const a = p.alpha * fade * (1 - smooth(ramp(tt, 5.2, 6.6))) * (which === "back" ? 0.8 : 1);
    if (a <= 0.01) continue;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.rotate(p.rot + p.spin * age);
    const img = p.warm && tt < 4.8 ? warm[p.sprite] : sprites[p.sprite];
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// The solid body of the smoke: rises from the bottom, then its tail rises
// off the top.
export function drawFog(ctx, tt, W, H) {
  const top = lerp(H + 120, -420, inOutCubic(ramp(tt, 2.8, 4.0)));
  const bottom = lerp(H + 420, -380, inOutCubic(ramp(tt, 4.3, 6.0)));
  if (bottom <= top || top > H + 100 || bottom < -300) return;
  const edge = 260;
  const span = bottom - top + 2 * edge;
  const e = edge / span;
  const col = (a) => `rgba(226,220,212,${a})`;
  const g = ctx.createLinearGradient(0, top - edge, 0, bottom + edge);
  g.addColorStop(0, col(0));
  g.addColorStop(e, col(0.9));
  g.addColorStop(1 - e, col(0.9));
  g.addColorStop(1, col(0));
  ctx.fillStyle = g;
  ctx.fillRect(0, top - edge, W, span);
}

// All the smoke at smoke time tt, in logical W x H units. The caller sets
// the transform (and clears the canvas if it needs to).
export function drawSmokeAt(ctx, tt, state) {
  drawPuffs(ctx, tt, "back", state);
  drawFog(ctx, tt, state.W, state.H);
  drawPuffs(ctx, tt, "front", state);
}

// Same, at intro time t (seconds).
export const drawSmoke = (ctx, t, state) => drawSmokeAt(ctx, warp(t), state);
