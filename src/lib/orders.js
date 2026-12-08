// Orders: where they're stored, how they're requested, and how an order's
// stage is read. There is no backend yet, so this file stands in for it,
// the same way lib/referrals does: orders are kept in localStorage per
// account, `fetchOrders` acts like `GET /me/orders` and `saveOrder` like
// `POST /orders`. Swapping in the API later only changes this file.

import { simulateRequest } from "./request";

const STORE_KEY = "esweet-orders";
const REQUEST_DELAY_MS = 700;

const toTime = (iso) => {
  const time = iso ? new Date(iso).getTime() : NaN;
  return Number.isNaN(time) ? null : time;
};

// ---- Stages ---------------------------------------------------------------

// The customer-side stages, in order: Order received → Preparing order →
// Order on its way → Order collected. The stored values predate the
// wording ("cooking" is Preparing order); labels live in
// components/settings/orders/orderUtils.
export const ORDER_STAGES = ["received", "cooking", "on-the-way", "collected"];

const IN_PROGRESS = new Set(["received", "cooking", "on-the-way"]);

// Orders saved before the stage names existed used status "active" with
// an activeStatus; read those as the matching stage. "delivered" was the
// old name for the last stage.
const LEGACY_ACTIVE = {
  preparing: "received",
  ready: "on-the-way",
  "on-the-way": "on-the-way",
};

// Nothing on the kitchen side moves an order on yet, so until the orders
// API reports the stage, it is worked out from the clock: received when
// placed, preparing a few minutes later, and on its way (or ready for
// pickup) at the ready time checkout promises, 20 minutes after the order
// or 20 minutes before a scheduled slot. Only the customer moves it to
// collected (markOrderCollected).
const PREPARING_AFTER_MS = 5 * 60 * 1000;
const READY_AFTER_MS = 20 * 60 * 1000;

// When the kitchen starts on the order: when it's placed, or 20 minutes
// before a scheduled slot.
const getKitchenStart = (order) => {
  const placed = toTime(order?.placedAt);
  if (placed === null) return null;
  const slot = toTime(order?.scheduledAt);
  return slot === null ? placed : Math.max(placed, slot - READY_AFTER_MS);
};

// When the order should leave the kitchen (as a time), or null.
export const getReadyAt = (order) => {
  const start = getKitchenStart(order);
  return start === null ? null : start + READY_AFTER_MS;
};

const stageFromClock = (order, now) => {
  const start = getKitchenStart(order);
  if (start === null) return "received";
  if (now >= start + READY_AFTER_MS) return "on-the-way";
  if (now >= start + PREPARING_AFTER_MS) return "cooking";
  return "received";
};

const getStoredStage = (order) => {
  if (order?.status === "active") {
    return LEGACY_ACTIVE[order.activeStatus] ?? "received";
  }
  if (order?.status === "delivered") return "collected";
  return order?.status || "received";
};

// `now` defaults to the current time; pass the same `now` used for
// isOrderActive so both agree. An in-progress order never goes back a
// stage: the later of the stored stage and the clock wins.
export const getOrderStage = (order, now = Date.now()) => {
  const stored = getStoredStage(order);
  if (!IN_PROGRESS.has(stored)) return stored;
  const timed = stageFromClock(order, now);
  return ORDER_STAGES.indexOf(timed) > ORDER_STAGES.indexOf(stored)
    ? timed
    : stored;
};

// An in-progress order only counts as active for a while after it's due:
// from when it's placed (or its scheduled slot) until this much later.
// After that it shows as a past order labelled "Placed", never
// "Collected", because the customer hasn't confirmed it.
export const ACTIVE_WINDOW_MS = 2 * 60 * 60 * 1000;

export const getActiveUntil = (order) => {
  const due = toTime(order?.scheduledAt) ?? toTime(order?.placedAt);
  return due === null ? null : due + ACTIVE_WINDOW_MS;
};

export const isOrderActive = (order, now) => {
  if (!IN_PROGRESS.has(getOrderStage(order, now))) return false;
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

// True when the stage shown comes from the clock rather than from what
// the kitchen reported, so the tracker words it as an estimate.
export const isOrderStageEstimated = (order, now = Date.now()) =>
  getOrderStage(order, now) !== getStoredStage(order);

// Stand-in for `POST /orders/:id/collected`: the customer confirms they
// have their order, which moves it to the last stage. Only an order that
// is on its way (or ready for pickup) can be collected. Returns the
// updated order, or null if nothing changed.
export const markOrderCollected = (user, id, now = Date.now()) => {
  const account = normalizeEmail(user?.email);
  if (!account || !id) return null;
  const orders = readAll();
  const index = orders.findIndex(
    (order) => order?.id === id && order?.userEmail === account,
  );
  if (index === -1 || getOrderStage(orders[index], now) !== "on-the-way") {
    return null;
  }
  const updated = {
    ...orders[index],
    status: "collected",
    collectedAt: new Date(now).toISOString(),
    // Kept so an Undo can put the stored stage back.
    statusBeforeCollected: orders[index].status ?? "received",
  };
  orders[index] = updated;
  writeAll(orders);
  return updated;
};

// Undo for markOrderCollected (the toast's Undo after a mistaken tap):
// puts back the stage the order had before. Returns the order, or null.
export const undoOrderCollected = (user, id) => {
  const account = normalizeEmail(user?.email);
  if (!account || !id) return null;
  const orders = readAll();
  const index = orders.findIndex(
    (order) => order?.id === id && order?.userEmail === account,
  );
  if (index === -1 || orders[index].status !== "collected") return null;
  const restored = {
    ...orders[index],
    status: orders[index].statusBeforeCollected || "received",
  };
  delete restored.collectedAt;
  delete restored.statusBeforeCollected;
  orders[index] = restored;
  writeAll(orders);
  return restored;
};

// Stand-in for the server deleting an account's orders (delete account).
export const clearOrders = (email) => {
  const account = normalizeEmail(email);
  if (!account) return;
  writeAll(readAll().filter((order) => order?.userEmail !== account));
};
