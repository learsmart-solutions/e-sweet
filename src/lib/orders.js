// Orders: where they're stored, how they're requested, and how an order's
// stage is read. There is no backend yet, so this file stands in for it,
// the same way lib/referrals does: orders are kept in localStorage per
// account, `fetchOrders` acts like `GET /me/orders` and `saveOrder` like
// `POST /orders`. Swapping in the API later only changes this file.

import { simulateRequest } from "./request";

const STORE_KEY = "esweet-orders";
const REQUEST_DELAY_MS = 700;

// ---- Stages ---------------------------------------------------------------

// The customer-side stages from the design (Figma open question 3):
// Received → Cooking → On the way → Delivered.
export const ORDER_STAGES = ["received", "cooking", "on-the-way", "delivered"];

const IN_PROGRESS = new Set(["received", "cooking", "on-the-way"]);

// Orders saved before the stage names existed used status "active" with
// an activeStatus; read those as the matching stage.
const LEGACY_ACTIVE = {
  preparing: "received",
  ready: "on-the-way",
  "on-the-way": "on-the-way",
};

export const getOrderStage = (order) => {
  if (order?.status === "active") {
    return LEGACY_ACTIVE[order.activeStatus] ?? "received";
  }
  return order?.status || "received";
};

// Nothing moves an order through its stages until the kitchen side exists,
// so an in-progress order only counts as active for a while after it's due:
// from when it's placed (or its scheduled slot) until this much later.
// After that it shows as a past order labelled "Placed", never "Delivered",
// because nothing has confirmed delivery.
export const ACTIVE_WINDOW_MS = 2 * 60 * 60 * 1000;

const toTime = (iso) => {
  const time = iso ? new Date(iso).getTime() : NaN;
  return Number.isNaN(time) ? null : time;
};

export const getActiveUntil = (order) => {
  const due = toTime(order?.scheduledAt) ?? toTime(order?.placedAt);
  return due === null ? null : due + ACTIVE_WINDOW_MS;
};

export const isOrderActive = (order, now) => {
  if (!IN_PROGRESS.has(getOrderStage(order))) return false;
  const until = getActiveUntil(order);
  return until !== null && now < until;
};

// ---- Storage --------------------------------------------------------------

const normalizeEmail = (email = "") => email.trim().toLowerCase();

const readAll = () => {
  if (typeof window === "undefined") return [];
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORE_KEY) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
};

const writeAll = (orders) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(orders));
  } catch {
    // Storage can be unavailable in private browsing.
  }
};

// Only the account's own orders. An order with no account on it belongs to
// nobody, so it is never shown.
const readAccountOrders = (email) => {
  const account = normalizeEmail(email);
  if (!account) return [];
  return readAll()
    .filter((order) => order?.userEmail === account)
    .sort(
      (a, b) => (toTime(b.placedAt) ?? 0) - (toTime(a.placedAt) ?? 0),
    );
};

// ---- Requests -------------------------------------------------------------

// Stand-in for `GET /me/orders`: that account's orders, newest first.
// Fails with OfflineError while the device is offline (see lib/request).
export const fetchOrders = (user) =>
  simulateRequest(() => readAccountOrders(user?.email), REQUEST_DELAY_MS);

// Stand-in for `POST /orders`, called by checkout. New orders start at the
// first stage, "received". Returns the saved order.
export const saveOrder = (user, order) => {
  const account = normalizeEmail(user?.email);
  if (!account || !order) return null;
  const saved = { ...order, status: "received", userEmail: account };
  writeAll([saved, ...readAll().filter((existing) => existing.id !== saved.id)]);
  return saved;
};

// Stand-in for the server deleting an account's orders (delete account).
export const clearOrders = (email) => {
  const account = normalizeEmail(email);
  if (!account) return;
  writeAll(readAll().filter((order) => order?.userEmail !== account));
};
