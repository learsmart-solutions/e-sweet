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

// Plays once per browser session. Never with reduced motion or on data
// saver / 2G, and not when the visitor followed a link to a section of the
// page ("/#home", "/#story", ...), so they land where the link points.
export const shouldPlayIntro = () => {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  if (onSlowOrMeteredConnection()) return false;
  if (window.location.hash) return false;
  try {
    if (window.sessionStorage.getItem(INTRO_SEEN_KEY)) return false;
  } catch {
    // Storage blocked: just play it.
  }
  return true;
};
