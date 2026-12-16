// The order the bag sent to Paystack, kept until the server says how it
// ended. The bag is only emptied once that order is paid: a customer who
// backs out of Paystack, or whose payment fails, still has their bag.
//
// Settled from two places: the order's page when Paystack brings the
// customer back (PaymentReturn), and the next visit for a customer who paid
// and never came back (StoreContext).

// The bag's checkout attempt, its Idempotency-Key (see BagDrawer). Kept with
// the paying order, so tapping Proceed again with the same bag reopens that
// order's checkout instead of placing a second order.
export const CHECKOUT_ATTEMPT_KEY = "esweet-checkout-attempt";

// In localStorage, like the bag, so it outlives a closed tab.
const PAYING_KEY = "esweet-paying-order";

export const rememberPayingOrder = (code) => {
  try {
    window.localStorage.setItem(PAYING_KEY, code);
  } catch {
    // Without storage the bag stays until the customer empties it.
  }
};

export const payingOrderCode = () => {
  try {
    return window.localStorage.getItem(PAYING_KEY);
  } catch {
    return null;
  }
};

export const forgetPayingOrder = () => {
  try {
    window.localStorage.removeItem(PAYING_KEY);
    window.sessionStorage.removeItem(CHECKOUT_ATTEMPT_KEY);
  } catch {
    // Nothing to forget if storage is unavailable.
  }
};

// What GET /orders/{code}/payment means for the bag: "paid" (empty it),
// "unpaid" (the order closed without a payment: keep the bag for a new
// order) or null (still waiting for the payment). Cancelled and rejected
// orders were paid first, as PaymentReturn reads them.
const bagOutcome = ({ orderStatus }) => {
  if (orderStatus === "awaiting_payment") return null;
  if (orderStatus === "expired") return "unpaid";
  return "paid";
};

// Call with the payment state of order `code`. Does nothing unless it's the
// order this bag sent to Paystack.
export const settlePayingOrder = (code, state, clearCart) => {
  if (!code || code !== payingOrderCode()) return;
  const outcome = bagOutcome(state);
  if (!outcome) return;
  if (outcome === "paid") clearCart();
  forgetPayingOrder();
};
