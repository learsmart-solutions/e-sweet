// Pricing the bag: POST /api/checkout/quote (backend: src/modules/checkout).
//
// The server is the only source of prices, packs, the delivery fee and the
// total; the app shows its numbers and never adds anything up itself. The
// request is public (no sign-in) but is a POST, so it goes through the API's
// same-origin check like every other write.

import { apiRequest, isApiError } from "./api";

// What the API takes for a bag: { fulfilmentType, items: [{ menuItemId,
// quantity }] }. Quantities are 1–50 per item and at most 30 different
// items (the API refuses more with VALIDATION_ERROR).
export const MAX_ITEM_QUANTITY = 50;
export const MAX_BAG_LINES = 30;

export const bagLines = (entries) =>
  entries.map((entry) => ({ menuItemId: entry.id, quantity: entry.quantity }));

/**
 * Resolves with the API's Quote (amounts in kobo):
 * { fulfilmentType, lines, subtotalKobo, packCount, packUnitFeeKobo,
 *   packFeeKobo, deliveryFeeKobo, discountKobo, totalKobo }.
 * Throws STORE_CLOSED, ITEM_UNAVAILABLE (field items.<i>.menuItemId) or
 * VALIDATION_ERROR (field items: the bag is too large for one order).
 */
export const fetchQuote = ({ fulfilmentType, items }, { signal } = {}) =>
  apiRequest("/checkout/quote", {
    method: "POST",
    body: { fulfilmentType, items },
    signal,
  });

/**
 * The menu item id an ITEM_UNAVAILABLE error points at. The API names the
 * line by its position (`items.2.menuItemId`), so it's looked up in the
 * lines that were sent.
 */
export const unavailableItemId = (error, items) => {
  if (!isApiError(error, "ITEM_UNAVAILABLE")) return null;
  const match = /^items\.(\d+)\.menuItemId$/.exec(error.field || "");
  return match ? (items[Number(match[1])]?.menuItemId ?? null) : null;
};
