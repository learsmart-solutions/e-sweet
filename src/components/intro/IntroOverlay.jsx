import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  END,
  HANDOVER,
  PUFF_SOURCES,
  drawSmoke,
  frameSize,
  makeParticles,
  tintSprites,
} from "./introSmoke";

// Time of day by the visitor's clock: day 6am–5pm, evening 5pm–7pm, night otherwise.
const timeOfDay = (date = new Date()) => {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 6 && h < 17) return "day";
  if (h >= 17 && h < 19) return "evening";
  return "night";
};

// Where the videos are fetched from. On Cloudflare, /intro-stream/ goes
// through the Worker, which answers Range requests with 206 slices: Safari
// and every iOS browser need those to play a <video>, and the static-asset
// handler only ever sends the whole file (worker/index.js, range.js). The
// Vite dev server has no Worker, so dev reads /intro/ directly.
// VITE_INTRO_VIDEO_BASE overrides both, e.g. to serve the videos from an
// R2 bucket later ("https://media.example.com/intro/").
const VIDEO_BASE =
  import.meta.env.VITE_INTRO_VIDEO_BASE ||
  (import.meta.env.DEV ? "/intro/" : "/intro-stream/");

// Portrait screens get the portrait cut; big landscape screens (2400+ device
// pixels wide) get 4K. (Hero skips the intro altogether on data saver and
// slow connections.)
const pickVideo = () => {
  const tod = timeOfDay();
  const w = window.innerWidth;
  const h = window.innerHeight;
  const portrait = h > w;
  const dpr = window.devicePixelRatio || 1;
  const size = portrait ? "portrait" : w * dpr >= 2400 ? "2160" : "1080";
  return {
    portrait,
    src: `${VIDEO_BASE}intro-${tod}-${size}.mp4`,
    poster: `/intro/intro-${tod}-${portrait ? "portrait-" : ""}poster.jpg`,
  };
};

// The video frame (16:9 or 9:16) scaled to cover the viewport, like object-fit: cover.
const coverBox = (portrait) => {
  const aspect = portrait ? 9 / 16 : 16 / 9;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.max(vw, vh * aspect);
  const height = width / aspect;
  return { width, height, left: (vw - width) / 2, top: (vh - height) / 2 };
};

const useCoverBox = (portrait) => {
  // Measured on the first render so the video element exists when the intro starts.
  const [box, setBox] = useState(() => coverBox(portrait));
  useLayoutEffect(() => {
    const measure = () => setBox(coverBox(portrait));
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [portrait]);
  return box;
};

const smoothstep = (x) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

// Full-screen intro: the container lands, the camera pushes into the e'sweet
// sign and kitchen smoke rises over everything (video), then the smoke lifts
// off the real page (canvas). `onReveal` fires when the page starts showing
// through, `onDone` when the overlay can be removed.
const IntroOverlay = ({ onReveal, onDone }) => {
  const [video] = useState(pickVideo);
  const box = useCoverBox(video.portrait);
  const rootRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const headlineRef = useRef(null);
  const callbacks = useRef({ onReveal, onDone });
  useLayoutEffect(() => {
    callbacks.current = { onReveal, onDone };
  }, [onReveal, onDone]);
  // Set by the effect below; lets the Skip button end the intro.
  const skipRef = useRef(() => {});

  // Keep the page still while the intro plays, and out of reach of the
  // keyboard and screen readers: the overlay is portalled outside #root, so
  // making #root inert leaves only the intro (and its Skip button) usable.
  // Focus moves to the intro so Tab lands on Skip.
  useEffect(() => {
    const { style } = document.documentElement;
    const previous = style.overflow;
    style.overflow = "hidden";
    const app = document.getElementById("root");
    if (app) app.inert = true;
    rootRef.current?.focus({ preventScroll: true });
    return () => {
      style.overflow = previous;
      if (app) app.inert = false;
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const videoEl = videoRef.current;
    const canvas = canvasRef.current;
    if (!root || !videoEl || !canvas) return undefined;

    const { W, H } = frameSize(video.portrait);
    const particles = makeParticles(W, H);
    let smoke = null;
    let phase = "video"; // video -> smoke -> done
    let frame = 0;
    let smokeStart = 0;
    let smokeFrom = HANDOVER;
    let lastTime = -1;
    let lastProgressAt = performance.now();
    let revealed = false;
    let finished = false;
    let fadeTimer = 0;

    Promise.all(PUFF_SOURCES.map(loadImage))
      .then((sprites) => {
        smoke = { W, H, particles, sprites, warm: tintSprites(sprites) };
      })
      .catch(() => {});

    const reveal = () => {
      if (revealed) return;
      revealed = true;
      callbacks.current.onReveal?.();
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      phase = "done";
      cancelAnimationFrame(frame);
      reveal();
      callbacks.current.onDone?.();
    };

    // No video (slow network, autoplay refused) or Skip: fade the overlay out.
    const fadeOut = () => {
      if (phase === "done" || finished) return;
      phase = "done";
      reveal();
      root.style.transition = "opacity 450ms ease";
      root.style.opacity = "0";
      root.style.pointerEvents = "none";
      fadeTimer = window.setTimeout(finish, 460);
    };
    skipRef.current = fadeOut;

    const sizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
    };

    const paintSmoke = (t) => {
      const ctx = canvas.getContext("2d");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      drawSmoke(ctx, t, smoke);
    };

    // The headline is page text, not part of the video, so cropping the video to
    // fill the screen never cuts it off. It follows the video's clock: in after
    // the container lands, out as the camera pushes in.
    const paintHeadline = (t) => {
      const headline = headlineRef.current;
      if (!headline) return;
      const inT = smoothstep((t - 0.63) / 0.3);
      const outT = smoothstep((t - 1.3) / 0.25);
      const rise = (1 - easeOutCubic(Math.min(1, Math.max(0, (t - 0.63) / 0.52)))) * 18;
      headline.style.opacity = String(inT * (1 - outT));
      headline.style.transform = `translateY(${rise}px)`;
    };

    const startSmoke = (at) => {
      if (!smoke) {
        fadeOut();
        return;
      }
      phase = "smoke";
      smokeFrom = Math.max(at, HANDOVER);
      smokeStart = performance.now();
      sizeCanvas();
      // Paint the first smoke frame before hiding the video so nothing flashes.
      paintSmoke(smokeFrom);
      videoEl.style.visibility = "hidden";
      root.style.background = "transparent";
      root.style.pointerEvents = "none";
      reveal();
    };

    const tick = () => {
      if (phase === "video" && document.hidden) {
        // Background tab: browsers pause video there, so don't count it as a stall.
        lastProgressAt = performance.now();
      } else if (phase === "video") {
        const t = videoEl.currentTime;
        if (t >= HANDOVER || videoEl.ended) {
          startSmoke(t);
        } else if (t !== lastTime) {
          lastTime = t;
          lastProgressAt = performance.now();
          paintHeadline(t);
        } else if (performance.now() - lastProgressAt > (t > 0 ? 1500 : 4000)) {
          // Stuck loading or stalled mid-play: don't hold the visitor up.
          fadeOut();
        }
      } else if (phase === "smoke") {
        const t = smokeFrom + (performance.now() - smokeStart) / 1000;
        if (t >= END) {
          finish();
          return;
        }
        paintSmoke(t);
      }
      if (phase !== "done") frame = requestAnimationFrame(tick);
    };

    // React doesn't reliably set the `muted` attribute, and autoplay needs it.
    videoEl.muted = true;
    videoEl.defaultMuted = true;

    // A page opened in a background tab starts the intro when it's first shown;
    // browsers refuse to play video in hidden tabs.
    const play = () => {
      if (phase !== "video") return;
      if (document.hidden) return;
      lastProgressAt = performance.now();
      const playing = videoEl.play();
      if (playing?.catch) {
        playing.catch(() => {
          if (!document.hidden) fadeOut();
        });
      }
    };
    const onVisible = () => {
      if (!document.hidden) play();
    };
    document.addEventListener("visibilitychange", onVisible);
    play();
    frame = requestAnimationFrame(tick);

    const onKey = (event) => {
      if (event.key === "Escape") fadeOut();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", sizeCanvas);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(fadeTimer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", sizeCanvas);
    };
  }, [video.portrait]);

  return createPortal(
    <div
      ref={rootRef}
      className="fixed inset-0 z-[60] overflow-hidden bg-[#120b18] outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="e'sweet intro"
      tabIndex={-1}
    >
      <div
        className="absolute"
        style={{ width: box.width, height: box.height, left: box.left, top: box.top }}
        aria-hidden="true"
      >
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full"
          src={video.src}
          poster={video.poster}
          muted
          autoPlay
          playsInline
          preload="auto"
          disablePictureInPicture
          disableRemotePlayback
        />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      </div>

      {/* BrandHero owns the page's only <h1>. */}
      <div
        ref={headlineRef}
        className="pointer-events-none absolute bottom-[14svh] left-5 max-w-[min(560px,86vw)] opacity-0 sm:left-8 md:bottom-[9svh] md:left-12"
        aria-hidden="true"
      >
        <p className="mb-2.5 font-display text-[clamp(10px,0.85vw,12px)] font-bold uppercase tracking-[0.24em] text-[#eeb05a] [text-shadow:0_2px_10px_rgba(0,0,0,0.55)]">
          Container kitchen · Ota
        </p>
        <p className="font-display text-[clamp(2.3rem,4.4vw,3.6rem)] font-extrabold leading-[1] tracking-[-0.035em] text-cream [text-shadow:0_6px_24px_rgba(0,0,0,0.45)]">
          Good food lives
          <br />
          in this box.
        </p>
      </div>

      <button
        type="button"
        onClick={() => skipRef.current()}
        className="absolute bottom-5 right-5 z-10 rounded-full border border-white/25 bg-black/30 px-4 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.22em] text-cream/90 backdrop-blur-sm transition-colors hover:bg-black/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:bottom-7 sm:right-8"
      >
        Skip intro
      </button>
    </div>,
    document.body,
  );
};

export default IntroOverlay;
