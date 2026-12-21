// Adding e'sweet to the home screen, as an app (a PWA). The site is already
// installable: vite/seo-plugin.js writes /site.webmanifest (name, icons,
// standalone display). This decides whether to suggest it and how, for
// components/InstallPrompt.jsx.
//
// Chromium browsers (Chrome, Edge, Samsung Internet, Opera) fire
// `beforeinstallprompt` when the site can be installed and isn't yet; its
// prompt() opens the browser's own install window, so they get one button.
// They don't fire it once the app is installed, so without the event they
// aren't asked at all. Safari (iPhone, iPad) and Firefox have no such
// event: they get the steps from the browser's own menu instead.

const KEY = "esweet-install-prompt";
const SNOOZE_DAYS = 14;
const DAY_MS = 86400000;

// ── The browser's install event ─────────────────────────────────────────
// It can fire before React has mounted, so it's caught as soon as this
// module loads and kept until the prompt asks for it.

let deferred = null;
const listeners = new Set();
const tell = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    // Keep the browser's own mini-bar from showing; ours explains it.
    event.preventDefault();
    deferred = event;
    tell();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    remember({ installed: true });
    tell();
  });
}

export const canPromptInstall = () => Boolean(deferred);

export const onInstallChange = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Opens the browser's install window. Answers true if it was accepted. */
export const promptInstall = async () => {
  const event = deferred;
  if (!event) return false;
  deferred = null; // A prompt can be used once.
  tell();
  event.prompt();
  const { outcome } = await event.userChoice;
  if (outcome === "accepted") remember({ installed: true });
  return outcome === "accepted";
};

// ── Where we are ────────────────────────────────────────────────────────

// Opened from the home screen already.
export const isInstalledApp = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true);

const chromium = () => typeof window !== "undefined" && "onbeforeinstallprompt" in window;

/**
 * "ios" | "android" | "in-app" | "desktop".
 * in-app: the browser inside Instagram, Facebook, TikTok and the like,
 * which can't add to the home screen.
 */
export const installPlatform = (navigatorLike = window.navigator) => {
  const ua = navigatorLike.userAgent ?? "";
  if (/FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Snapchat|Twitter|Line\//i.test(ua)) {
    return "in-app";
  }
  // iPadOS reports itself as a Mac; a Mac has no touch screen.
  const iPad = navigatorLike.platform === "MacIntel" && navigatorLike.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/i.test(ua) || iPad) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
};

/**
 * How to suggest it here, or null not to: "button" (the browser's own
 * install window), "ios" or "android" (steps from the browser's menu),
 * "in-app" (open it in the browser first).
 */
export const installMethod = () => {
  if (isInstalledApp()) return null;
  if (canPromptInstall()) return "button";
  const platform = installPlatform();
  if (platform === "ios" || platform === "in-app") return platform;
  // Chromium on Android without the event: installed already, or can't be.
  if (platform === "android" && !chromium()) return "android";
  return null;
};

// ── Not now, and installed ──────────────────────────────────────────────

const read = () => {
  try {
    return JSON.parse(window.localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
};

const remember = (patch) => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch }));
  } catch {
    // Storage blocked: it's asked again next visit, which is fine.
  }
};

/** "Not now": not suggested again for two weeks. */
export const snoozeInstall = () => remember({ snoozedUntil: Date.now() + SNOOZE_DAYS * DAY_MS });

export const installSuggestionDue = () => {
  const { installed, snoozedUntil } = read();
  return !installed && !(snoozedUntil > Date.now());
};
