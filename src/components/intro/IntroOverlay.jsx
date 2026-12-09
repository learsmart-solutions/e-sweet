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
import { introSkipReason } from "./introPolicy";
import { isBootLoaderGone, onBootLoaderGone } from "../../lib/bootLoader";

// Time of day by the visitor's clock: day 6am–5pm, evening 5pm–7pm, night otherwise.
const timeOfDay = (date = new Date()) => {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 6 && h < 17) return "day";
  if (h >= 17 && h < 19) return "evening";
  return "night";
};

// Where the videos are fetched from. The overlay downloads the whole file
// and plays it from a blob: URL (see the effect below), so it doesn't make
// Range requests itself. /intro-stream/ (the Worker, with 206 Range
// answers: worker/index.js, range.js) is kept so the files also play when
// opened directly in a <video> or by URL on Safari/iOS, which need those
// answers; plain GETs still get the whole file with a 200. The Vite dev
// server has no Worker, so dev reads /intro/ directly.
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

// How long (seconds the page is actually visible) the intro waits for its
// video to download before giving up and showing the page. The phone cut is
// ~0.6 MB: about 3 s on a 1.6 Mbps mobile connection, plus the page
// loading alongside it.
const LOAD_BUDGET_MS = 8000;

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
// Diagnostics for real phones: open the page with ?intro-debug and the intro
// writes what happens (device, download, playback, why it stopped) into a
// box on screen that stays after the intro, so it can be screenshotted.
const DEBUG =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).has("intro-debug");
const debugLog = (() => {
  if (!DEBUG) return () => {};
  const t0 = performance.now();
  let box = null;
  return (message) => {
    if (!box) {
      box = document.createElement("pre");
      box.setAttribute("aria-hidden", "true");
      box.style.cssText =
        "position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;max-height:45vh;overflow:auto;" +
        "margin:0;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.82);color:#9cf59c;" +
        "font:11px/1.45 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;word-break:break-all";
      document.body.append(box);
    }
    box.textContent += `${((performance.now() - t0) / 1000).toFixed(2)}s  ${message}\n`;
    box.scrollTop = box.scrollHeight;
  };
})();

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
    // The video is downloaded in full before it plays (see below).
    let ready = false;
    let loadingSince = null;
    let blobUrl = null;
    const download = new AbortController();

    // The smoke images are only needed at the hand-over (2.84 s in), so they
    // load once the video is in rather than competing with it.
    const loadSmoke = () =>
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
      debugLog("intro finished, page shown");
      finished = true;
      phase = "done";
      cancelAnimationFrame(frame);
      reveal();
      callbacks.current.onDone?.();
    };

    // No video (slow network, autoplay refused) or Skip: fade the overlay out.
    const fadeOut = (reason = "skip") => {
      if (phase === "done" || finished) return;
      debugLog(`FADE OUT: ${reason}`);
      phase = "done";
      download.abort();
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
        fadeOut("smoke images not loaded at the hand-over");
        return;
      }
      debugLog(`hand-over to live smoke at ${at.toFixed(2)}s of video`);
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
        // Background tab: browsers pause video there, so don't count it as a
        // stall, and the download budget starts again when it's shown.
        lastProgressAt = performance.now();
        loadingSince = null;
      } else if (phase === "video" && ready && !isBootLoaderGone()) {
        // Downloaded while the brand loader is still up: it plays once that
        // has gone, so this isn't a stall.
        lastProgressAt = performance.now();
      } else if (phase === "video" && !ready) {
        // Still downloading: the poster (first frame) shows meanwhile.
        loadingSince ??= performance.now();
        if (performance.now() - loadingSince > LOAD_BUDGET_MS) {
          fadeOut(`download not finished within ${LOAD_BUDGET_MS / 1000}s`);
        }
      } else if (phase === "video") {
        const t = videoEl.currentTime;
        if (t >= HANDOVER || videoEl.ended) {
          startSmoke(t);
        } else if (t !== lastTime) {
          if (lastTime < 0) debugLog(`video is moving (t=${t.toFixed(2)}s)`);
          lastTime = t;
          lastProgressAt = performance.now();
          paintHeadline(t);
        } else if (performance.now() - lastProgressAt > (t > 0 ? 1500 : 2500)) {
          // Playback refused or stuck: don't hold the visitor up.
          fadeOut(
            `video stuck at t=${t.toFixed(2)}s (paused=${videoEl.paused}, readyState=${videoEl.readyState}, error=${videoEl.error ? videoEl.error.code : "none"})`,
          );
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

    // React sets `muted` / `playsInline` as properties only, and some iOS
    // versions check the attributes before letting a video autoplay inline,
    // so set both forms.
    videoEl.muted = true;
    videoEl.defaultMuted = true;
    videoEl.setAttribute("muted", "");
    videoEl.setAttribute("playsinline", "");
    videoEl.setAttribute("webkit-playsinline", "");

    if (DEBUG) {
      const c = navigator.connection;
      debugLog(navigator.userAgent);
      debugLog(
        `screen ${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio}x · net ${c ? `${c.effectiveType}${c.saveData ? " saveData" : ""}` : "n/a"} · mp4 ${document.createElement("video").canPlayType('video/mp4; codecs="avc1.640028"') || "no"}`,
      );
      debugLog(`video ${video.src}`);
      debugLog(`normal rules: ${introSkipReason() ? `would SKIP (${introSkipReason()})` : "would play"}`);
      ["loadedmetadata", "canplay", "playing", "waiting", "stalled", "pause", "error"].forEach((name) =>
        videoEl.addEventListener(name, () =>
          debugLog(`<video> ${name}${name === "error" && videoEl.error ? ` code ${videoEl.error.code} ${videoEl.error.message || ""}` : ""}`),
        ),
      );
    }
    const fetchStart = performance.now();
    debugLog("download started");

    // Download the whole video, then play it from memory. Streaming it
    // stuttered on mobile data (a ~1.6 Mbps link can't keep up with even a
    // 2.5 Mbps video, so it kept stalling into the fallback); played from
    // memory it's smooth on any connection that can fetch it within
    // LOAD_BUDGET_MS. iOS plays blob: URLs too, so this also sidesteps
    // Range requests there. Too slow, or failed: fade to the page instead.
    fetch(video.src, { signal: download.signal, priority: "high" })
      .then((response) => {
        debugLog(`response ${response.status} ${response.headers.get("Content-Type")}`);
        if (!response.ok) throw new Error(`video ${response.status}`);
        return response.blob();
      })
      .then((blob) => {
        debugLog(
          `downloaded ${Math.round(blob.size / 1024)} KB in ${((performance.now() - fetchStart) / 1000).toFixed(1)}s (type "${blob.type}")`,
        );
        if (phase !== "video") return;
        blobUrl = URL.createObjectURL(blob);
        videoEl.src = blobUrl;
        ready = true;
        loadSmoke();
        play();
      })
      .catch((error) => {
        if (!download.signal.aborted) fadeOut(`download failed: ${error?.message || error}`);
      });

    // A page opened in a background tab starts the intro when it's first shown;
    // browsers refuse to play video in hidden tabs. It also waits for the
    // brand loader (src/lib/bootLoader.js) to go, so the opening isn't
    // playing underneath it; the download runs meanwhile.
    function play() {
      if (phase !== "video" || !ready) return;
      if (document.hidden || !isBootLoaderGone()) return;
      lastProgressAt = performance.now();
      debugLog("play() called");
      const playing = videoEl.play();
      if (playing?.then) {
        playing.then(
          () => debugLog("play() accepted"),
          (error) => {
            debugLog(`play() refused: ${error?.name} ${error?.message || ""}`);
            if (!document.hidden) fadeOut(`play() refused (${error?.name})`);
          },
        );
      }
    }
    const onVisible = () => {
      if (!document.hidden) play();
    };
    document.addEventListener("visibilitychange", onVisible);
    // Runs play() now if the loader has already gone.
    const stopWaitingForLoader = onBootLoaderGone(play);
    frame = requestAnimationFrame(tick);

    const onKey = (event) => {
      if (event.key === "Escape") fadeOut("Escape key");
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", sizeCanvas);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(fadeTimer);
      download.abort();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      document.removeEventListener("visibilitychange", onVisible);
      stopWaitingForLoader();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", sizeCanvas);
    };
  }, [video.portrait, video.src]);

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
        {/* No src here: the effect downloads the file and sets a blob: URL,
            so the browser doesn't start a second, streaming download. */}
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full"
          poster={video.poster}
          muted
          playsInline
          preload="none"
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
        onClick={() => skipRef.current("Skip button")}
        className="absolute bottom-5 right-5 z-10 rounded-full border border-white/25 bg-black/30 px-4 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.22em] text-cream/90 backdrop-blur-sm transition-colors hover:bg-black/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:bottom-7 sm:right-8"
      >
        Skip intro
      </button>
    </div>,
    document.body,
  );
};

export default IntroOverlay;
