// Pricing the bag: POST /api/checkout/quote (backend: src/modules/checkout).
//
// The server is the only source of prices, packs, the delivery fee and the
// total; the app shows its numbers and never adds anything up itself. The
// request is public (no sign-in) but is a POST, so it goes through the API's
// same-origin check like every other write.

import { apiRequest, isApiError } from "./api";

// What the API takes for a bag: { fulfilmentType, items: [{ menuItemId,
// quantity, optionIds?, portionIds?, note? }] }. Quantities are 1–50 per item and at most
// 30 lines (the API refuses more with VALIDATION_ERROR). Plates (lib/plates)
// are lines of their own, after the plain dishes.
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
 * The bag line a quote or order error points at, by its position in the
 * lines sent: ITEM_UNAVAILABLE on `items.<i>.menuItemId` (the dish is sold
 * out), `items.<i>.optionIds` (a pick is) or `items.<i>.portionIds` (a dish
 * on a custom plate is), and OPTIONS_INVALID on
 * `items.<i>.optionIds` (picks that break a group's rules). Null otherwise.
 */
export const problemLineIndex = (error) => {
  if (!isApiError(error, "ITEM_UNAVAILABLE", "OPTIONS_INVALID")) return null;
  const match = /^items\.(\d+)\.(menuItemId|optionIds|portionIds)$/.exec(error.field || "");
  return match ? Number(match[1]) : null;
};
