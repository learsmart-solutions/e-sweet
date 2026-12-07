// Live smoke for the end of the hero intro.
//
// The intro video (public/intro, rendered by tools/intro-video) stops at the
// moment the kitchen smoke covers the whole frame. From there this module draws
// the same smoke on a transparent canvas over the real page and lets it rise
// away, so the visitor lands on the live home page rather than on a picture of
// it. Seeds, particle maths and timings match tools/intro-video/scene.html
// exactly; change them in both places or the hand-over will jump.
import puff0 from "../../assets/intro/smoke-puff-0.webp";
import puff1 from "../../assets/intro/smoke-puff-1.webp";
import puff2 from "../../assets/intro/smoke-puff-2.webp";
import puff3 from "../../assets/intro/smoke-puff-3.webp";
import puff4 from "../../assets/intro/smoke-puff-4.webp";
import puff5 from "../../assets/intro/smoke-puff-5.webp";

export const PUFF_SOURCES = [puff0, puff1, puff2, puff3, puff4, puff5];

// Video time (seconds) where the canvas takes over, and where the intro ends.
export const HANDOVER = 2.84;
export const END = 4.0;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, x) => a + (b - a) * x;
const inOutCubic = (x) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The 4-second cut maps real time t onto the smoke's own clock tt.
const WARP = [[1.0, 0], [1.35, 1.0], [2.0, 2.35], [2.25, 2.8], [2.85, 4.1], [3.5, 6.0], [4.0, 7.2]];
const warp = (t) => {
  if (t <= WARP[0][0]) return 0;
  for (let i = 1; i < WARP.length; i += 1) {
    if (t <= WARP[i][0]) {
      const [a, x] = WARP[i - 1];
      const [b, y] = WARP[i];
      return x + ((y - x) * (t - a)) / (b - a);
    }
  }
  return WARP[WARP.length - 1][1];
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
      sprite: Math.floor(r() * 6),
      alpha: 0.38 + r() * 0.4,
      warm: r() < 0.3,
    });
  }
  return out;
}

// Warm copies of the puffs (kitchen light glowing through the steam).
export function tintSprites(images, color = "rgba(255,170,110,.55)") {
  return images.map((img) => {
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  });
}

function drawPuffs(ctx, tt, which, { particles, sprites, warm }) {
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

function drawFog(ctx, tt, W, H) {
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

// Draws the smoke at intro time t (seconds) in logical W x H units; the caller
// sets the canvas transform and clears it first.
export function drawSmoke(ctx, t, state) {
  const tt = warp(t);
  drawPuffs(ctx, tt, "back", state);
  drawFog(ctx, tt, state.W, state.H);
  drawPuffs(ctx, tt, "front", state);
}
