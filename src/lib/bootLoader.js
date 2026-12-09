// The brand loader drawn by index.html (#boot-loader). It's plain HTML and
// CSS so it shows on the first paint, while the app's code downloads. App
// calls hideBootLoader() once the first page has mounted.

const LOADER_ID = "boot-loader";
// index.html reads the same key: on later loads in a browser session the
// loader only appears if the page takes more than a moment.
const SEEN_KEY = "esweet-boot-seen";
// The first load of a session waits for the opening to play: the container
// pops up and its shutter rolls open on the chef (about 1.2 s).
const FIRST_LOAD_MIN_MS = 1500;
// Wait this long at most for the web fonts, so the page doesn't show in a
// fallback font and then jump.
const FONT_WAIT_MS = 1200;
// Matches the fade in index.html.
const EXIT_MS = 450;

let leaving = false;
let gone = false;
const waiting = new Set();

const loaderElement = () =>
  typeof document === "undefined" ? null : document.getElementById(LOADER_ID);

export const isBootLoaderGone = () => gone || !loaderElement();

// Calls `callback` once the loader has gone (at once if it already has).
// Returns a function that cancels the wait.
export const onBootLoaderGone = (callback) => {
  if (isBootLoaderGone()) {
    callback();
    return () => {};
  }
  waiting.add(callback);
  return () => waiting.delete(callback);
};

const markGone = () => {
  gone = true;
  const callbacks = [...waiting];
  waiting.clear();
  callbacks.forEach((callback) => callback());
};

const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

export const hideBootLoader = () => {
  if (leaving) return;
  leaving = true;
  const loader = loaderElement();
  if (!loader) {
    markGone();
    return;
  }

  const quick =
    document.documentElement.classList.contains("boot-quick") ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  try {
    window.sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Storage blocked: the full opening plays on every load, which is fine.
  }

  // performance.now() counts from the start of the page load.
  const minWait = quick ? 0 : Math.max(0, FIRST_LOAD_MIN_MS - performance.now());
  const fonts = document.fonts?.ready ?? Promise.resolve();

  Promise.all([wait(minWait), Promise.race([fonts, wait(FONT_WAIT_MS)])]).then(() => {
    loader.classList.add("is-leaving");
    // A timer rather than transitionend: that never fires in a background tab
    // or with transitions turned off.
    window.setTimeout(() => {
      loader.remove();
      markGone();
    }, EXIT_MS);
  });
};
