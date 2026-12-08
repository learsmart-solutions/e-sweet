// Whether the home page plays the hero intro on this visit.

export const INTRO_SEEN_KEY = "esweet-intro-seen";

// Data saver on, or a 2G-class connection (browsers that report it): skip
// the video rather than make the visitor wait for it. "3g" is deliberately
// not on the list: browsers report it from measured speed, and ordinary
// Nigerian mobile data usually measures as "3g", so skipping it meant phones
// never saw the intro. The phone cut is small (~0.6 MB), and the overlay
// gives up and shows the page if it can't download in time.
const onSlowOrMeteredConnection = () => {
  const connection = navigator.connection;
  if (!connection) return false;
  if (connection.saveData) return true;
  return ["slow-2g", "2g"].includes(connection.effectiveType);
};

// Why the intro is skipped on this visit, or null if it plays. Plays once per
// browser session. Never with reduced motion or on data saver / 2G, and not
// when the visitor followed a link to a section of the page ("/#home",
// "/#story", ...), so they land where the link points.
export const introSkipReason = () => {
  if (typeof window === "undefined") return "no window";
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return "reduced motion is on";
  if (onSlowOrMeteredConnection()) return "data saver or a 2G connection";
  if (window.location.hash) return "link to a section";
  try {
    if (window.sessionStorage.getItem(INTRO_SEEN_KEY)) return "already seen this session";
  } catch {
    // Storage blocked: just play it.
  }
  return null;
};

// ?intro-debug always plays it (and the overlay logs what the rules above
// would have decided), so it can be retried on a phone by reloading.
export const shouldPlayIntro = () =>
  (typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("intro-debug")) ||
  introSkipReason() === null;
