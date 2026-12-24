// Orders and their payment, from the API (backend: src/modules/orders and
// src/modules/payments). Every call needs the customer's session.
//
//   POST /orders                 place an order (awaiting_payment)
//   POST /orders/{code}/pay      start paying on Paystack
//   GET  /orders/{code}/payment  where the payment stands (after Paystack)
//   GET  /orders/{code}          one order, in full
//   GET  /me/orders              the 50 most recent, as summaries
//
// Amounts arrive in kobo; toOrder turns an order into the naira-based shape
// the Order history components read.

import { apiRequest } from "./api";
import { CUSTOM_PLATE_ID, PORTION_LABEL } from "./customPlate";
import { nairaFromKobo } from "./money";
import { countedNames } from "./plates";

const orderPath = (code) => `/orders/${encodeURIComponent(code)}`;

// ---- Statuses ---------------------------------------------------------------

// The API's statuses, in the order an order moves through them:
// awaiting_payment → received → preparing → ready → (out_for_delivery) →
// completed, or it ends in cancelled, rejected or expired (never paid).
export const IN_KITCHEN_STATUSES = new Set([
  "received",
  "preparing",
  "ready",
  "out_for_delivery",
]);
export const ENDED_WITHOUT_FOOD = new Set(["cancelled", "rejected", "expired"]);

// ---- Requests ---------------------------------------------------------------

/**
 * A new Idempotency-Key: one per order the customer means to place, reused
 * when the same request is retried, so a retry after a dropped connection
 * returns the order already placed instead of placing a second one.
 */
export const newIdempotencyKey = () => {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Older browsers: a version-4 UUID from random bytes.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10).join(""),
  ].join("-");
};

/**
 * POST /orders. `body` is { fulfilmentType, items, address?, phone?,
 * kitchenNote? }; prices are never sent. Resolves with the API's Order.
 * Errors: UNAUTHENTICATED, PROFILE_INCOMPLETE, STORE_CLOSED,
 * ITEM_UNAVAILABLE (field items.<i>.menuItemId), INVALID_PHONE,
 * VALIDATION_ERROR (field address, phone, items, kitchenNote …) and
 * IDEMPOTENCY_KEY_REUSED (same key, different body).
 */
export const placeOrder = (body, idempotencyKey) =>
  apiRequest("/orders", {
    method: "POST",
    body,
    headers: { "Idempotency-Key": idempotencyKey },
  });

/**
 * POST /orders/{code}/pay: resolves with { authorizationUrl, reference }.
 * A second call for the same order returns the same checkout. Errors:
 * ORDER_NOT_PAYABLE (no longer awaiting payment), PAYMENT_IN_PROGRESS
 * (another tap is setting it up), DEPENDENCY_UNAVAILABLE (Paystack down),
 * NOT_FOUND, UNAUTHENTICATED.
 */
export const startPayment = (code) =>
  apiRequest(`${orderPath(code)}/pay`, { method: "POST" });

/**
 * GET /orders/{code}/payment: { orderStatus, paymentStatus }, where
 * paymentStatus is pending, succeeded, failed, abandoned or null (never
 * started). The server checks with Paystack first while the order still
 * awaits payment.
 */
export const fetchPaymentState = (code, { signal } = {}) =>
  apiRequest(`${orderPath(code)}/payment`, { signal });

export const fetchOrder = (code, { signal } = {}) =>
  apiRequest(orderPath(code), { signal });

export const fetchMyOrders = async ({ signal } = {}) =>
  (await apiRequest("/me/orders", { signal })).orders ?? [];

// Paystack's return to the order page adds ?trxref=…&reference=… (either
// one is enough to know the customer is back from paying). They're only
// that sign: whether the order is paid is GET /orders/{code}/payment's
// answer.
export const isPaystackReturn = (search) => {
  const params = new URLSearchParams(search);
  return params.has("reference") || params.has("trxref");
};

// ---- Delivery address -------------------------------------------------------

// TODO (API): saved addresses are still kept on this device (there is no
// /me/addresses yet) and have no state field, while POST /orders needs one.
// e'sweet only delivers around Sango Ota, so every saved address is sent as
// Ogun State until the address form (or a delivery-area check) asks for it.
export const DELIVERY_STATE = "Ogun";

// A saved address ({ label, street, area, landmark }) as POST /orders takes
// it: { street, area, state, directions? }. The landmark is the rider's
// directions.
export const toDeliveryAddress = (saved) => {
  const directions = saved.landmark?.trim();
  return {
    street: saved.street.trim(),
    area: saved.area.trim(),
    state: DELIVERY_STATE,
    ...(directions ? { directions } : {}),
  };
};

const formatAddress = (address) =>
  address
    ? [address.street, address.area, address.state].filter(Boolean).join(", ") +
      (address.directions ? ` (${address.directions})` : "")
    : "";

// ---- Shape for the UI -------------------------------------------------------

// "Turkey · Dodo, Moi-moi": the picks grouped as the menu lists them (the
// API sends them in the menu's order, each with its group's label).
export const optionsSummary = (options = []) => {
  const groups = new Map();
  options.forEach((option) => {
    const names = groups.get(option.groupLabel) ?? [];
    groups.set(option.groupLabel, [...names, option.name]);
  });
  return [...groups.values()].map(countedNames).join(" · ");
};

const localTime = (iso) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/**
 * An API order (the full Order, or an OrderSummary from GET /me/orders) in
 * the shape components/settings/orders reads. Summaries carry no items:
 * `items` is null and `detailLoaded` false until the full order is fetched.
 */
export const toOrder = (order) => {
  const full = Array.isArray(order.items);
  const paid = order.status !== "awaiting_payment" && order.status !== "expired";
  return {
    id: order.code,
    code: order.code,
    status: order.status,
    callNumber: order.callNumber ?? null,
    placedAt: order.placedAt,
    date: order.placedAt,
    time: order.placedAt ? localTime(order.placedAt) : "",
    type: order.fulfilmentType === "pickup" ? "Pickup" : "Delivery",
    fulfilmentType: order.fulfilmentType,
    itemCount: full
      ? order.items.reduce((total, item) => total + item.quantity, 0)
      : order.itemCount,
    total: nairaFromKobo(order.totalKobo),
    detailLoaded: full,
    // What the customer is told when a paid order was rejected or
    // cancelled (a fixed text from the API); null otherwise.
    message: order.message ?? null,
    payment: paid
      ? "Paid online"
      : order.status === "expired"
        ? "Not paid"
        : "Waiting for payment",
    ...(full
      ? {
          items: order.items.map((item) => {
            const options = item.options ?? [];
            const note = item.note?.trim() || "";
            // A custom plate is filed under the first dish on it, but isn't
            // that dish: Reorder puts a custom plate back.
            const custom = options.some((option) => option.groupLabel === PORTION_LABEL);
            return {
              menuItemId: custom ? CUSTOM_PLATE_ID : item.menuItemId,
              name: item.name,
              qty: item.quantity,
              // One plate: the dish plus its picks, as placed.
              unitPrice: nairaFromKobo(item.unitPriceKobo),
              // The picks as they were ordered ("Turkey · Dodo, Moi-moi"),
              // and the plate's own note; empty for plain dishes.
              options,
              note,
              customisation: optionsSummary(options),
              // What Reorder needs to put the same plate back in the bag.
              plate:
                options.length || note
                  ? { optionIds: options.map((option) => option.id), note }
                  : null,
            };
          }),
          subtotal: nairaFromKobo(order.subtotalKobo),
          packCount: order.packCount,
          packUnitFee: nairaFromKobo(order.packUnitFeeKobo),
          packFee: nairaFromKobo(order.packFeeKobo),
          deliveryFee: nairaFromKobo(order.deliveryFeeKobo),
          discount: nairaFromKobo(order.discountKobo),
          address:
            order.fulfilmentType === "pickup"
              ? "Pickup at the window"
              : formatAddress(order.address),
          phone: order.phone,
          kitchenNote: order.kitchenNote ?? "",
          history: order.history ?? [],
          scheduledFor: order.scheduledFor ?? null,
        }
      : { items: null }),
  };
};
