// The menu and the store's state, from the API: GET /api/menu and
// GET /api/store (backend: src/modules/catalog and src/modules/settings).
//
// Both are public and never cached by the API, because sold-out flags and
// "paused" change during the day. One copy is shared by every screen that
// needs it (menu, bag, checkout, reorder) through useMenu(), so opening the
// bag doesn't ask again; the menu page refreshes it when it opens, when the
// connection comes back and when checkout says an item or the store changed.

import { useEffect, useSyncExternalStore } from "react";
import { apiRequest } from "./api";
import { OfflineError } from "./request";
import { localMenuImage } from "../data/menu";
import { customPlateDish } from "./customPlate";
import { nairaFromKobo } from "./money";

// Badges the kitchen uses to shout about heat or popularity are red; any
// other badge (New, Chef's pick, …) is ink, as in the prototype.
const RED_BADGES = new Set(["bestseller", "spicy", "hot"]);

// An API menu item in the shape MenuCard and the bag read. `id` is the API's
// menu item id: the bag, quotes and orders are all keyed by it.
const toMenuItem = (item) => {
  // The API's image is an https link set by staff, often null for now: fall
  // back to the local picture for the slug (data/menu.js).
  const local = item.image ? null : localMenuImage(item.slug);
  return {
    id: item.id,
    slug: item.slug,
    name: item.name,
    description: item.description,
    priceKobo: item.priceKobo,
    price: nairaFromKobo(item.priceKobo),
    category: item.category,
    badge: item.badge,
    badgeTone: item.badge && RED_BADGES.has(item.badge.toLowerCase()) ? "red" : "ink",
    image: item.image || local?.image || null,
    imageBlend: local?.imageBlend ?? null,
    // A staff photo fills the frame; the local cut-outs sit inside it.
    imageFit: item.image ? "cover" : "contain",
    soldOut: Boolean(item.soldOutToday),
    // Whether it can be a portion on a custom plate, and what one costs.
    customPlate: item.customPlate === true,
    portionPriceKobo: item.extraPortionPriceKobo ?? null,
    // Protein, Sides, …: what the plate options offer (lib/plates). Prices
    // stay in kobo; `min`/`max` are the owner's rules, never hard-coded.
    optionGroups: (item.optionGroups ?? []).map((group) => ({
      id: group.id,
      slug: group.slug,
      label: group.label,
      min: Number(group.min) || 0,
      max: group.max ?? null,
      options: (group.options ?? []).map((option) => ({
        id: option.id,
        name: option.name,
        priceKobo: option.priceKobo,
        available: option.available !== false,
      })),
    })),
  };
};

// "Build your own plate" goes first in the category its portions come from.
const withCustomPlate = (categories, image) => {
  const custom = customPlateDish(
    categories.flatMap((category) => category.items),
    image,
  );
  if (!custom) return categories;
  return categories.map((category) =>
    category.name === custom.category
      ? { ...category, items: [custom, ...category.items] }
      : category,
  );
};

// ---- Shared state -----------------------------------------------------------

// status: "idle" | "loading" | "ready" | "offline" | "unavailable".
// "ready" keeps the last good menu even when a later refresh fails, so a
// dropped connection doesn't blank the page; `error` says why it's stale.
let state = {
  status: "idle",
  categories: [],
  items: [],
  store: null,
  loadedAt: 0,
  error: null,
};
const listeners = new Set();

const setState = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getSnapshot = () => state;

// The menu as last loaded, for code outside React (order thumbnails,
// reorder). Components that show it should call useMenu() so they update.
export const currentMenu = getSnapshot;

// Offline, or anything else that kept the menu from loading (the API
// unreachable, or an error answer): both get "try again".
const errorKind = (error) =>
  error instanceof OfflineError ? "offline" : "unavailable";

let inFlight = null;

/**
 * Loads the menu and the store state together. Resolves with the state
 * either way (never throws), so callers can `await` a fresh copy.
 */
export const loadMenu = () => {
  if (inFlight) return inFlight;
  if (state.status !== "ready") setState({ status: "loading", error: null });
  inFlight = Promise.all([apiRequest("/menu"), apiRequest("/store")])
    .then(([menu, store]) => {
      const categories = withCustomPlate(
        (menu?.categories ?? []).map((category) => ({
          id: category.id,
          slug: category.slug,
          name: category.name,
          items: category.items.map(toMenuItem),
        })),
        store?.customPlateImage,
      );
      setState({
        status: "ready",
        categories,
        items: categories.flatMap((category) => category.items),
        store,
        loadedAt: Date.now(),
        error: null,
      });
      return state;
    })
    .catch((error) => {
      const kind = errorKind(error);
      setState(
        state.status === "ready" ? { error: kind } : { status: kind, error: kind },
      );
      return state;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
};

// A copy younger than this is good enough when a screen opens; the menu
// page asks again after that so sold-out items and "closed" show up.
const FRESH_FOR_MS = 60 * 1000;

/**
 * The shared menu. `refresh: true` asks again whenever the calling screen
 * mounts (if the copy is older than a minute) and when the connection comes
 * back; otherwise it loads only if nothing has loaded yet.
 */
export const useMenu = ({ refresh = false } = {}) => {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    const stale = Date.now() - state.loadedAt > FRESH_FOR_MS;
    if (state.status === "idle" || (refresh && stale) || state.status === "offline") {
      loadMenu();
    }
    if (!refresh) return undefined;
    const onOnline = () => loadMenu();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [refresh]);

  return { ...snapshot, retry: loadMenu };
};

export const findMenuItem = (items, id) => items.find((item) => item.id === id) ?? null;

// Sides (fried plantain, moin moin, coleslaw…) go on a plate: customers pick
// them from a dish's "Add sides" (lib/plates), not from the menu on their
// own. So the menu page and the landing rail leave the Sides category out,
// once some dish offers plate options. Until then (no options set up in the
// admin yet) Sides stay listed, so they can still be ordered. The bag,
// checkout and reorder still know them: an old bag or order keeps working.
const SIDES_CATEGORY = /^sides?$/i;
export const isSidesCategory = (name) => SIDES_CATEGORY.test((name ?? "").trim());

export const sidesOnPlatesOnly = (items) =>
  items.some((item) => item.optionGroups?.length > 0);

/** The dishes the menu lists, without the Sides category once plates offer them. */
export const browsableItems = (items) =>
  sidesOnPlatesOnly(items) ? items.filter((item) => !isSidesCategory(item.category)) : items;

// ---- Store state ------------------------------------------------------------

// "21:00" → "9pm", "10:30" → "10:30am". 24:00 is midnight.
export const formatStoreTime = (time) => {
  if (!time) return "";
  const [hours, minutes] = time.split(":").map(Number);
  if (hours === 24 || (hours === 0 && minutes === 0)) return "midnight";
  const suffix = hours >= 12 ? "pm" : "am";
  const hour12 = hours % 12 || 12;
  return minutes ? `${hour12}:${String(minutes).padStart(2, "0")}${suffix}` : `${hour12}${suffix}`;
};

// Minutes since midnight in Lagos right now (the store's hours are Lagos
// time, whatever the customer's device is set to).
const lagosMinutesNow = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return get("hour") * 60 + get("minute");
};

const toMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

/**
 * What the menu page says about the store, from GET /store:
 * { open, tone: "open" | "paused" | "closed", label, detail }.
 * `open` is the API's own answer (inside today's hours and not paused);
 * the hours only shape the wording.
 */
export const describeStore = (store) => {
  if (!store) return null;
  const hours = store.todayHours;
  if (store.paused) {
    return {
      open: false,
      tone: "paused",
      label: "Orders paused",
      detail: "We've paused new orders for a little while. Check back soon.",
    };
  }
  if (store.open) {
    return {
      open: true,
      tone: "open",
      label: hours ? `Open now · until ${formatStoreTime(hours.close)}` : "Open now",
      detail: null,
    };
  }
  if (!hours) {
    return {
      open: false,
      tone: "closed",
      label: "Closed today",
      detail: "We're closed all day today. You can still look through the menu.",
    };
  }
  const beforeOpening = lagosMinutesNow() < toMinutes(hours.open);
  return {
    open: false,
    tone: "closed",
    label: beforeOpening
      ? `Closed · opens at ${formatStoreTime(hours.open)}`
      : "Closed for today",
    detail: beforeOpening
      ? `We open at ${formatStoreTime(hours.open)} today (Lagos time).`
      : `We closed at ${formatStoreTime(hours.close)} today. See you tomorrow.`,
  };
};
